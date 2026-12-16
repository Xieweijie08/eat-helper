import { DatabaseSync } from 'node:sqlite'
import { createServer } from 'node:http'
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tagDish } from '../src/data/dishTags.js'
import { dishes, stalls } from '../src/data/canteen.js'
import { normalizeContribution, parseContribution } from '../src/data/contribution.js'
import { canonicalName, locationKey, portionsKey, prepareImport, suggestTarget } from './import-data.mjs'
import { fetchVisionModels, parseVisionConfig, parseVisionConnection, recognizeMenu, testVisionConnection, visionConfig } from './vision.mjs'
import { fetchAiModels, parseAiConfig, parseAiConnection, testAiConnection } from './ai.mjs'
import { assessContent, moderationConfig } from './moderation.mjs'
import { detectImageMime, validateImageBytes } from './admin/image-validation.mjs'
import { setupReviews } from './reviews.mjs'

const directory = fileURLToPath(new URL('.', import.meta.url))
const localConfig = resolve(directory, '../.env.backend.local')
if (existsSync(localConfig)) process.loadEnvFile(localConfig)
const h5Root = resolve(directory, '../dist/build/h5')
const adminRoot = resolve(directory, 'admin')
const storageRoot = resolve(process.env.CANTEEN_DATA_DIR || resolve(directory, 'data'))
const host = process.env.CANTEEN_HOST || '127.0.0.1'
const port = Number(process.env.CANTEEN_PORT || 5181)
const secureCookies = process.env.CANTEEN_SECURE_COOKIE === '1'
const imageLimit = 5 * 1024 * 1024
const jsonLimit = 60 * 1024
const sessionTime = 8 * 60 * 60 * 1000
const sourceLifetime = 24 * 60 * 60 * 1000

mkdirSync(storageRoot, { recursive: true })
const apiFiles = { vision: resolve(storageRoot, 'vision-api.json'), moderation: resolve(storageRoot, 'moderation-api.json') }
let vision = visionConfig()
let visionSource = vision ? 'environment' : 'none'
let reviewer = moderationConfig()
let reviewerSource = reviewer ? 'environment' : 'none'

function loadStoredApi(kind) {
  const current = kind === 'vision' ? vision : reviewer
  if (current || !existsSync(apiFiles[kind])) return
  try {
    const input = JSON.parse(readFileSync(apiFiles[kind], 'utf8'))
    const config = kind === 'vision' ? parseVisionConfig(input) : parseAiConfig(input)
    if (kind === 'vision') { vision = config; visionSource = 'local' }
    else { reviewer = config; reviewerSource = 'local' }
  } catch (error) { console.error('无法读取已保存的 API 配置：' + error.message) }
}

function apiStatus(kind) {
  const config = kind === 'vision' ? vision : reviewer
  const source = kind === 'vision' ? visionSource : reviewerSource
  return {
    configured: Boolean(config), recognitionEnabled: Boolean(config), source,
    protocol: config?.protocol || 'openai', baseUrl: config?.baseUrl || '', model: config?.model || '',
    endpoint: config?.url.toString() || '', hasKey: Boolean(config?.key)
  }
}

function visionStatus() { return apiStatus('vision') }
loadStoredApi('vision')
loadStoredApi('moderation')
const configuredSecretFile = process.env.CANTEEN_ADMIN_SECRET_FILE
  ? resolve(process.env.CANTEEN_ADMIN_SECRET_FILE)
  : null
const adminSecret = process.env.CANTEEN_ADMIN_SECRET
  ?? (configuredSecretFile && existsSync(configuredSecretFile) ? readFileSync(configuredSecretFile, 'utf8').trim() : '')
const adminKey = digest(adminSecret)
const database = new DatabaseSync(resolve(storageRoot, 'canteen.sqlite'))
database.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS windows (id TEXT PRIMARY KEY, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS canteens (id TEXT PRIMARY KEY, name TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS canteen_floors (
    id TEXT PRIMARY KEY, canteen_id TEXT NOT NULL REFERENCES canteens(id), name TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS dishes (id TEXT PRIMARY KEY, window_id TEXT NOT NULL REFERENCES windows(id), body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, target_id TEXT, target_type TEXT,
    payload TEXT NOT NULL, image BLOB, mime TEXT, status TEXT NOT NULL,
    created_at TEXT NOT NULL, reviewed_at TEXT, reason TEXT
  );
  CREATE TABLE IF NOT EXISTS app_config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS import_sources (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, image BLOB NOT NULL, mime TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS submission_import_sources (
    submission_id TEXT NOT NULL REFERENCES submissions(id), source_id TEXT NOT NULL REFERENCES import_sources(id),
    PRIMARY KEY (submission_id, source_id)
  );
  CREATE TABLE IF NOT EXISTS submission_assets (
    id TEXT PRIMARY KEY, submission_id TEXT NOT NULL REFERENCES submissions(id),
    path TEXT NOT NULL, image BLOB NOT NULL, mime TEXT NOT NULL,
    UNIQUE (submission_id, path)
  );
  CREATE INDEX IF NOT EXISTS submission_assets_by_submission ON submission_assets(submission_id);
  CREATE INDEX IF NOT EXISTS import_sources_by_photo ON submission_import_sources(source_id);
  CREATE TABLE IF NOT EXISTS import_batches (
    id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, result TEXT NOT NULL
  );
`)
for (const column of ['ai_status', 'ai_result']) {
  if (!database.prepare('PRAGMA table_info(submissions)').all().some(item => item.name === column)) {
    database.exec("ALTER TABLE submissions ADD COLUMN " + column + " TEXT NOT NULL DEFAULT ''")
  }
}
const defaultPolicy = { aiAssist: true, manualReview: true, autoApprove: false }
let reviewPolicy = { ...defaultPolicy }
try {
  const saved = database.prepare("SELECT value FROM app_config WHERE key = 'review-policy'").get()
  if (saved) reviewPolicy = normalizePolicy(JSON.parse(saved.value))
} catch { console.error('审核策略配置无效，已使用安全默认值') }

function normalizePolicy(input) {
  const next = {
    aiAssist: input?.aiAssist !== false,
    manualReview: input?.manualReview !== false,
    autoApprove: input?.autoApprove === true
  }
  if (!next.manualReview && (!next.aiAssist || !next.autoApprove)) throw problem(400, '关闭人工复审前，请同时开启 AI 辅助和低风险自动发布')
  return next
}

const addWindow = database.prepare('INSERT INTO windows (id, body) VALUES (?, ?)')
const addDish = database.prepare('INSERT INTO dishes (id, window_id, body) VALUES (?, ?, ?)')
const findWindow = database.prepare('SELECT body FROM windows WHERE id = ?')
const findDish = database.prepare('SELECT body FROM dishes WHERE id = ?')

if (!database.prepare("SELECT key FROM settings WHERE key = 'initialized'").get()) {
  transaction(() => {
    if (process.env.CANTEEN_EMPTY !== '1') {
      for (const stall of stalls) addWindow.run(stall.id, JSON.stringify(stall))
      for (const dish of dishes) addDish.run(dish.id, dish.stallId, JSON.stringify(dish))
      database.exec("INSERT INTO settings VALUES ('eat-helper-v1')")
    }
    database.exec("INSERT INTO settings VALUES ('initialized')")
  })
}

function managedLocations() {
  const canteens = database.prepare('SELECT id, name FROM canteens ORDER BY position, rowid').all()
  const floors = database.prepare('SELECT id, canteen_id AS canteenId, name FROM canteen_floors ORDER BY position, rowid').all()
  return canteens.map(canteen => ({ ...canteen, floors: floors.filter(floor => floor.canteenId === canteen.id) }))
}

function seedManagedLocations() {
  if (database.prepare("SELECT key FROM settings WHERE key = 'managed-locations-v1'").get()) return
  transaction(() => {
    for (const stall of storedWindows()) {
      const canteenName = text(stall.canteen, 32)
      if (!canteenName) continue
      let canteen = database.prepare('SELECT id FROM canteens WHERE lower(name) = lower(?)').get(canteenName)
      if (!canteen) {
        const id = randomUUID()
        database.prepare('INSERT INTO canteens (id, name, position) VALUES (?, ?, ?)').run(id, canteenName, 0)
        canteen = { id }
      }
      const floorName = text(stall.floor, 16)
      if (floorName && !database.prepare('SELECT id FROM canteen_floors WHERE canteen_id = ? AND lower(name) = lower(?)').get(canteen.id, floorName)) {
        database.prepare('INSERT INTO canteen_floors (id, canteen_id, name, position) VALUES (?, ?, ?, 0)').run(randomUUID(), canteen.id, floorName)
      }
    }
    database.exec("INSERT INTO settings VALUES ('managed-locations-v1')")
  })
}

function normalizeManagedLocations(input) {
  if (!Array.isArray(input) || input.length > 50) throw problem(400, '食堂须为数组，最多 50 个')
  const canteenNames = new Set()
  const canteenIds = new Set()
  const floorIds = new Set()
  return input.map(raw => {
    const name = text(raw?.name, 32)
    if (!name) throw problem(400, '请填写食堂名称')
    const key = canonicalName(name)
    if (canteenNames.has(key)) throw problem(400, '食堂名称不能重复')
    canteenNames.add(key)
    const id = text(raw?.id, 64)
    if (!/^[0-9a-f-]{36}$/.test(id) || canteenIds.has(id)) throw problem(400, '食堂标识无效或重复，请刷新后重试')
    canteenIds.add(id)
    if (!Array.isArray(raw.floors) || raw.floors.length > 30) throw problem(400, '每个食堂最多 30 个楼层')
    const floorNames = new Set()
    const floors = raw.floors.map(floor => {
      const floorName = text(floor?.name, 16)
      if (!floorName) throw problem(400, '请填写楼层名称')
      const floorKey = canonicalName(floorName)
      if (floorNames.has(floorKey)) throw problem(400, '同一食堂的楼层名称不能重复')
      floorNames.add(floorKey)
      const floorId = text(floor?.id, 64)
      if (!/^[0-9a-f-]{36}$/.test(floorId) || floorIds.has(floorId)) throw problem(400, '楼层标识无效或重复，请刷新后重试')
      floorIds.add(floorId)
      return { id: floorId, name: floorName }
    })
    return { id, name, floors }
  })
}

function saveManagedLocations(input) {
  return transaction(() => {
    const before = managedLocations()
    const after = normalizeManagedLocations(input)
    const windows = storedWindows()
    for (const oldCanteen of before) {
      const nextCanteen = after.find(canteen => canteen.id === oldCanteen.id)
      if (!nextCanteen && windows.some(stall => canonicalName(stall.canteen || '') === canonicalName(oldCanteen.name))) {
        throw problem(409, '「' + oldCanteen.name + '」仍有已发布窗口，不能删除')
      }
      for (const oldFloor of oldCanteen.floors) {
        const kept = nextCanteen?.floors.some(floor => floor.id === oldFloor.id)
        if (!kept && windows.some(stall => canonicalName(stall.canteen || '') === canonicalName(oldCanteen.name)
          && canonicalName(stall.floor || '') === canonicalName(oldFloor.name))) {
          throw problem(409, '「' + oldCanteen.name + ' ' + oldFloor.name + '」仍有已发布窗口，不能删除')
        }
      }
    }
    database.exec('DELETE FROM canteen_floors; DELETE FROM canteens;')
    const addCanteen = database.prepare('INSERT INTO canteens (id, name, position) VALUES (?, ?, ?)')
    const addFloor = database.prepare('INSERT INTO canteen_floors (id, canteen_id, name, position) VALUES (?, ?, ?, ?)')
    for (const [canteenIndex, canteen] of after.entries()) {
      addCanteen.run(canteen.id, canteen.name, canteenIndex)
      for (const [floorIndex, floor] of canteen.floors.entries()) addFloor.run(floor.id, canteen.id, floor.name, floorIndex)
    }
    for (const stall of windows) {
      const oldCanteen = before.find(canteen => canonicalName(canteen.name) === canonicalName(stall.canteen || ''))
      const nextCanteen = oldCanteen && after.find(canteen => canteen.id === oldCanteen.id)
      const oldFloor = oldCanteen?.floors.find(floor => canonicalName(floor.name) === canonicalName(stall.floor || ''))
      const nextFloor = oldFloor && nextCanteen?.floors.find(floor => floor.id === oldFloor.id)
      const canteen = nextCanteen?.name || stall.canteen
      const floor = nextFloor?.name || stall.floor
      if (canteen !== stall.canteen || floor !== stall.floor) {
        database.prepare('UPDATE windows SET body = ? WHERE id = ?').run(JSON.stringify({ ...stall, canteen, floor }), stall.id)
      }
    }
    return managedLocations()
  })
}

function requireManagedLocation(stall) {
  const canteen = managedLocations().find(item => canonicalName(item.name) === canonicalName(stall.canteen || ''))
  if (!canteen) throw problem(400, '请先在“食堂与楼层”中添加「' + (stall.canteen || '未命名食堂') + '」')
  if (!canteen.floors.some(floor => canonicalName(floor.name) === canonicalName(stall.floor || ''))) {
    throw problem(400, '请先在「' + canteen.name + '」中添加楼层「' + (stall.floor || '未命名楼层') + '」')
  }
}

seedManagedLocations()

function readWindow(id) {
  const row = findWindow.get(id)
  return row ? JSON.parse(row.body) : null
}

const community = setupReviews(database, readWindow, transaction, scheduleAi)
const sessions = new Map()
const quotas = new Map()
let recognizing = 0
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.gif': 'image/gif', '.bmp': 'image/bmp', '.avif': 'image/avif',
  '.mjs': 'text/javascript; charset=utf-8',
  '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
}

function digest(value) {
  return createHash('sha256').update(value).digest()
}

function problem(status, message) {
  return Object.assign(new Error(message), { status })
}

function transaction(action) {
  database.exec('BEGIN IMMEDIATE')
  try {
    const result = action()
    database.exec('COMMIT')
    return result
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }
}

function storedWindows() {
  return database.prepare('SELECT body FROM windows ORDER BY rowid').all().map(row => JSON.parse(row.body))
}

function catalog() {
  return {
    stalls: storedWindows().map(stall => ({ ...stall, reviews: community.publicReviews(stall) })),
    dishes: database.prepare('SELECT body FROM dishes ORDER BY rowid').all().map(row => tagDish(JSON.parse(row.body)))
  }
}

function json(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(data))
}

function sendImage(response, row, approved) {
  if (!row?.image) throw problem(404, '照片不存在')
  response.writeHead(200, {
    'Content-Type': row.mime,
    'Cache-Control': approved ? 'public, max-age=31536000, immutable' : 'private, no-store'
  })
  response.end(row.image)
}

function file(response, root, relative, head = false) {
  const candidate = resolve(root, relative)
  if (!candidate.startsWith(root + sep) || !existsSync(candidate) || !statSync(candidate).isFile()) {
    throw problem(404, '页面或文件不存在')
  }
  response.writeHead(200, {
    'Content-Type': types[extname(candidate)] || 'application/octet-stream',
    'Cache-Control': 'no-cache'
  })
  if (head) response.end()
  else createReadStream(candidate).pipe(response)
}

function authenticated(request) {
  const cookie = request.headers.cookie?.split(/;\s*/).find(item => item.startsWith('canteen_admin='))
  const token = cookie?.slice('canteen_admin='.length)
  const expires = sessions.get(token)
  if (!expires || expires <= Date.now()) {
    if (token) sessions.delete(token)
    throw problem(401, '请先登录审核后台')
  }
  return token
}

function setSessionCookie(response, value, maxAge) {
  response.setHeader('Set-Cookie', 'canteen_admin=' + value + '; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age='
    + maxAge + (secureCookies ? '; Secure' : ''))
}

function limitRequests(request, category, limit) {
  const now = Date.now()
  const key = category + ':' + request.socket.remoteAddress
  for (const [id, state] of quotas) if (state.expires <= now) quotas.delete(id)
  const previous = quotas.get(key) || { count: 0, expires: now + 60000 }
  if (previous.count >= limit) throw problem(429, '提交太频繁，请稍后再试')
  previous.count++
  quotas.set(key, previous)
}

async function readBody(request, limit) {
  const declared = Number(request.headers['content-length'])
  if (declared > limit) throw problem(413, '上传内容超过大小限制')
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > limit) throw problem(413, '上传内容超过大小限制')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function readJson(request, limit = jsonLimit) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw problem(415, '请使用 JSON 提交')
  const bytes = await readBody(request, limit)
  try {
    const data = JSON.parse(bytes.toString('utf8'))
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error()
    return data
  } catch {
    throw problem(400, '提交的 JSON 格式不正确')
  }
}

async function readMultipart(request, limit = imageLimit + jsonLimit) {
  const contentType = request.headers['content-type']
  if (!contentType?.startsWith('multipart/form-data;')) throw problem(415, '请选择照片上传')
  const bytes = await readBody(request, limit)
  try {
    return await new Request('http://localhost/', { method: 'POST', headers: { 'Content-Type': contentType }, body: bytes }).formData()
  } catch {
    throw problem(400, '上传格式不正确，请重新选择文件')
  }
}

async function decodePhoto(item) {
  if (!item || typeof item.arrayBuffer !== 'function' || item.size <= 0) throw problem(400, '请选择照片')
  if (item.size > imageLimit) throw problem(413, '照片最大支持 5 MB')
  const bytes = Buffer.from(await item.arrayBuffer())
  const mime = detectImageMime(bytes)
  if (!mime) throw problem(415, '照片支持 JPG、JPEG、PNG、WebP、GIF、BMP 或 AVIF')
  try { validateImageBytes(bytes, mime) } catch { throw problem(415, '照片无法完整解码或尺寸无效，请重新导出图片') }
  return { bytes, mime, name: text(item.name, 100) || '菜单原图' }
}

async function photo(form) {
  return decodePhoto(form.get('file'))
}

function text(value, limit) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : ''
}

function findTarget(type, id) {
  if (type === 'stall') return findWindow.get(id)
  if (type === 'dish') return findDish.get(id)
}

function checkAgainstCatalog(data, targetId) {
  if (targetId) {
    if (!findWindow.get(targetId)) throw problem(404, '所选窗口不存在')
    const current = database.prepare('SELECT body FROM dishes WHERE window_id = ?').all(targetId)
    const names = new Set(current.map(row => canonicalName(JSON.parse(row.body).name)))
    const duplicate = data.dishes.find(dish => names.has(canonicalName(dish.name)))
    if (duplicate) throw problem(409, '该窗口已有「' + duplicate.name + '」')
  } else {
    const location = locationKey(data.stall)
    if (storedWindows().some(stall => locationKey(stall) === location)) {
      throw problem(409, '此位置已有窗口，请选择补充现有窗口')
    }
  }
}

function saveSubmission(kind, targetId, targetType, payload, image, assist = false, assets = []) {
  const id = randomUUID()
  database.prepare(`INSERT INTO submissions (id, kind, target_id, target_type, payload, image, mime, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`)
    .run(id, kind, targetId || null, targetType || null, JSON.stringify(payload), image?.bytes ?? null,
      image?.mime ?? null, new Date().toISOString())
  const addAsset = database.prepare('INSERT INTO submission_assets (id, submission_id, path, image, mime) VALUES (?, ?, ?, ?, ?)')
  for (const asset of assets) addAsset.run(randomUUID(), id, asset.path, asset.bytes, asset.mime)
  if (assist) scheduleAi('submission', id)
  return { id, status: 'pending' }
}

const mergeTags = (...groups) => [...new Set(groups.flat().filter(Boolean))]

function ensureCompatibleDish(current, proposal) {
  if ((current.price != null && current.price !== proposal.price) || (current.category && current.category !== proposal.category)) {
    throw problem(409, '「' + current.name + '」已有不同的价格或分类，请核对后移出本批次。')
  }
}

function publish(row) {
  const image = row.mime ? '/media/' + row.id : ''
  const data = JSON.parse(row.payload)
  const assets = new Map(database.prepare('SELECT id, path FROM submission_assets WHERE submission_id = ?').all(row.id).map(asset => [asset.path, '/media/' + asset.id]))
  const imagesFor = paths => (paths || []).map(path => assets.get(path)).filter(Boolean)
  if (row.kind === 'photo') {
    const target = findTarget(row.target_type, row.target_id)
    if (!target) throw problem(409, '照片对应的菜品或窗口已不存在')
    const body = { ...JSON.parse(target.body), image }
    const sql = row.target_type === 'stall' ? 'UPDATE windows SET body = ? WHERE id = ?' : 'UPDATE dishes SET body = ? WHERE id = ?'
    database.prepare(sql).run(JSON.stringify(body), row.target_id)
    return
  }

  checkAgainstCatalog(data, row.target_id)
  const windowId = row.target_id || randomUUID()
  if (data.stall) {
    const images = imagesFor(data.stall.images)
    addWindow.run(windowId, JSON.stringify({ ...data.stall, images, id: windowId, image: images[0] || image, reviews: [] }))
  }
  const stallImages = imagesFor(data.stallImages)
  if (row.target_id && (data.stallTags?.length || stallImages.length)) {
    const stall = readWindow(windowId)
    stall.tags = mergeTags(stall.tags || [], data.stallTags)
    if (stallImages.length) {
      const images = [...new Set([...(stall.images || []), ...stallImages])]
      stall.images = images
      stall.image = stall.image || images[0] || ''
    }
    database.prepare('UPDATE windows SET body = ? WHERE id = ?').run(JSON.stringify(stall), windowId)
  }
  for (const update of data.dishUpdates || []) {
    const record = findDish.get(update.id)
    const current = record && JSON.parse(record.body)
    if (current?.stallId !== windowId) throw problem(409, '需要补充的菜品已不在这个窗口')
    ensureCompatibleDish(current, update)
    const tags = mergeTags(current.tags || [], update.tags)
    const images = imagesFor(update.images)
    const updated = {
      ...current, price: update.price, category: update.category, tags, tag: current.tag || tags[0] || update.category,
      ...(update.portions?.length ? { portions: update.portions } : {})
    }
    if (images.length) {
      updated.images = [...new Set([...(current.images || []), ...images])]
      updated.image = current.image || updated.images[0] || ''
    }
    database.prepare('UPDATE dishes SET body = ? WHERE id = ?').run(JSON.stringify(tagDish(updated)), update.id)
  }
  for (const dish of data.dishes) {
    const dishId = randomUUID()
    const images = imagesFor(dish.images)
    addDish.run(dishId, windowId, JSON.stringify(tagDish({
      ...dish, images, id: dishId, stallId: windowId,
      image: images[0] || (row.target_id && data.dishes.length === 1 ? image : '')
    })))
  }
}

let aiQueue = Promise.resolve()

function submissionContent(id) {
  const row = database.prepare("SELECT * FROM submissions WHERE id = ? AND status = 'pending'").get(id)
  if (!row) return null
  const source = database.prepare(`SELECT s.image, s.mime FROM import_sources s
    JOIN submission_import_sources l ON s.id = l.source_id WHERE l.submission_id = ? LIMIT 1`).get(id)
  const image = row.image ? { bytes: row.image, mime: row.mime } : source ? { bytes: source.image, mime: source.mime } : null
  const assets = database.prepare('SELECT image AS bytes, mime FROM submission_assets WHERE submission_id = ? LIMIT 12').all(id)
  return { kind: row.kind === 'photo' ? '学生照片投稿' : '学生窗口或菜品资料', text: JSON.parse(row.payload).note || '',
    payload: { targetType: row.target_type, ...JSON.parse(row.payload) }, images: [...(image ? [image] : []), ...assets] }
}

async function runAi(type, id) {
  if (!reviewer) throw problem(503, '请先在 API 接入中配置审核 API')
  const content = type === 'submission' ? submissionContent(id) : community.pendingContent(type, id)
  if (!content) return { ok: true, skipped: true }
  const save = (status, result) => type === 'submission'
    ? database.prepare('UPDATE submissions SET ai_status = ?, ai_result = ? WHERE id = ?').run(status, result ? JSON.stringify(result) : '', id)
    : community.setAi(type, id, status, result)
  save('running')
  try {
    const result = await assessContent(reviewer, content)
    save('done', result)
    if (!reviewPolicy.manualReview && reviewPolicy.aiAssist && reviewPolicy.autoApprove && result.decision === 'approve' && result.risk === 'low' && !result.incomplete && result.totalImages <= 1) {
      if (type === 'submission') {
        transaction(() => {
          const row = database.prepare('SELECT * FROM submissions WHERE id = ?').get(id)
          if (row?.status !== 'pending') return
          publish(row)
          database.prepare("UPDATE submissions SET status = 'approved', reviewed_at = ?, reason = 'AI 低风险自动通过' WHERE id = ?")
            .run(new Date().toISOString(), id)
        })
      } else community.approveByAi(type, id)
    }
    return { ok: true, result }
  } catch (error) {
    save('error', { summary: error.message || '审核 API 暂时不可用', model: reviewer.model, createdAt: new Date().toISOString() })
    throw error
  }
}

function scheduleAi(type, id) {
  if (!reviewPolicy.aiAssist || !reviewer) return
  aiQueue = aiQueue.then(() => runAi(type, id)).catch(error => console.error('AI 辅助审核未完成：' + error.message))
}

const clearExpiredSources = database.prepare(`
  DELETE FROM import_sources WHERE expires_at <= ? AND
  NOT EXISTS (SELECT 1 FROM submission_import_sources WHERE source_id = import_sources.id)
`)
clearExpiredSources.run(Date.now())
setInterval(() => clearExpiredSources.run(Date.now()), 30 * 60 * 1000).unref()

function queueImport(body, token, files = new Map()) {
  const batchId = body.batchId
  if (typeof batchId !== 'string' || !/^[0-9a-f-]{36}$/.test(batchId)) throw problem(400, '缺少批次标识，请刷新后重试')
  const fingerprintHash = createHash('sha256').update(JSON.stringify(body.items ?? null))
  for (const path of [...files.keys()].sort()) {
    const asset = files.get(path)
    fingerprintHash.update('\0').update(path).update('\0').update(asset.mime).update('\0').update(String(asset.bytes.length)).update('\0').update(asset.bytes)
  }
  const fingerprint = fingerprintHash.digest('hex')
  const owner = digest(token).toString('hex')
  return transaction(() => {
    const previous = database.prepare('SELECT fingerprint, result FROM import_batches WHERE id = ?').get(batchId)
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw problem(409, '这个批次已经提交，请重新导入修改后的资料')
      return JSON.parse(previous.result)
    }
    let groups
    try { groups = prepareImport(body.items) }
    catch (error) { throw problem(400, error.message) }

    const result = { queued: 0, dishes: 0, updatedDishes: 0, taggedWindows: 0, skipped: 0, images: 0 }
    const findSource = database.prepare('SELECT owner, expires_at FROM import_sources WHERE id = ?')
    const linkSource = database.prepare('INSERT INTO submission_import_sources VALUES (?, ?)')
    for (const { targetId, data, sourceIds } of groups) {
      if (!targetId) requireManagedLocation(data.stall)
      if (targetId) {
        const stall = readWindow(targetId)
        if (!stall) throw problem(404, '所选窗口不存在')
        data.stallTags = data.stallTags.filter(tag => !(stall.tags || []).includes(tag))
        const current = database.prepare('SELECT body FROM dishes WHERE window_id = ?').all(targetId).map(row => JSON.parse(row.body))
        const known = new Map(current.map(dish => [canonicalName(dish.name), dish]))
        data.dishUpdates = []
        data.dishes = data.dishes.filter(dish => {
          const old = known.get(canonicalName(dish.name))
          if (!old) return true
          ensureCompatibleDish(old, dish)
          const additions = dish.tags.filter(tag => !mergeTags(old.tags || [], old.tag || '').includes(tag))
          const portionsChanged = Boolean(dish.portions?.length) && portionsKey(old.portions) !== portionsKey(dish.portions)
          if (additions.length || old.price == null || !old.category || dish.images?.length || portionsChanged) data.dishUpdates.push({ ...dish, tags: additions, id: old.id })
          else result.skipped++
          return false
        })
        if (!data.dishes.length && !data.dishUpdates.length && !data.stallTags.length && !data.stallImages.length) continue
      }
      checkAgainstCatalog(data, targetId)
      const assetPaths = [...new Set([
        ...(data.stall?.images || []), ...(data.stallImages || []),
        ...(data.dishes || []).flatMap(dish => dish.images || []),
        ...(data.dishUpdates || []).flatMap(dish => dish.images || [])
      ])]
      const assets = assetPaths.map(path => {
        const asset = files.get(path)
        if (!asset) throw problem(400, '缺少图片：' + path)
        return asset
      })
      const { id } = saveSubmission('data', targetId, null, data, null, false, assets)
      result.images += assets.length
      for (const sourceId of sourceIds) {
        const source = findSource.get(sourceId)
        if (!source || source.owner !== owner || source.expires_at <= Date.now()) {
          throw problem(409, '有菜单原图已失效，请重新识别相应照片')
        }
        linkSource.run(id, sourceId)
      }
      result.queued++
      result.dishes += data.dishes.length
      result.updatedDishes += data.dishUpdates?.length || 0
      if (data.stallTags.length) result.taggedWindows++
    }
    database.prepare('INSERT INTO import_batches VALUES (?, ?, ?)').run(batchId, fingerprint, JSON.stringify(result))
    return result
  })
}

async function queueImportRequest(request, token) {
  if (!request.headers['content-type']?.startsWith('multipart/')) {
    return queueImport(await readJson(request, 8 * 1024 * 1024), token)
  }
  const form = await readMultipart(request, 210 * 1024 * 1024)
  let items
  try { items = JSON.parse(text(form.get('items'), 8 * 1024 * 1024)) } catch { throw problem(400, '导入资料 JSON 格式不正确') }
  const paths = form.getAll('assetPaths').map(path => text(path, 200).replace(/\\/g, '/').replace(/^\.\//, ''))
  const selected = form.getAll('assets')
  if (paths.length !== selected.length || paths.length > 200) throw problem(400, '图片附件数量或对应关系无效')
  const files = new Map()
  for (const [index, path] of paths.entries()) {
    if (!path || path.startsWith('/') || /^[a-z]:\//i.test(path) || path.split('/').includes('..') || files.has(path)) {
      throw problem(400, '图片相对路径无效或重复')
    }
    files.set(path, { path, ...await decodePhoto(selected[index]) })
  }
  return queueImport({ batchId: text(form.get('batchId'), 64), items }, token, files)
}

const server = createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('Referrer-Policy', 'same-origin')
  try {
    const url = new URL(request.url, 'http://localhost')
    const { pathname } = url
    const method = request.method
    const origin = request.headers.origin
    if (origin && origin === process.env.CANTEEN_WEB_ORIGIN && pathname.startsWith('/api/') && !pathname.startsWith('/api/admin')) {
      response.setHeader('Access-Control-Allow-Origin', origin)
      response.setHeader('Vary', 'Origin')
      if (method === 'OPTIONS') {
        response.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-Canteen-Device' })
        return response.end()
      }
    }

    if (method === 'GET' && pathname === '/api/catalog') return json(response, 200, catalog())
    if (method === 'GET' && pathname === '/api/health') return json(response, 200, { ok: true })
    const reviewRoute = pathname.match(/^\/api\/reviews\/([\w-]{1,64})(?:\/([\w-]{1,64}))?$/)
    if (reviewRoute) {
      const [, stallId, reviewId] = reviewRoute
      const stall = readWindow(stallId)
      if (!stall) throw problem(404, '窗口不存在')
      const device = request.headers['x-canteen-device']
      if (typeof device !== 'string' || !/^[a-f0-9]{32}$/.test(device)) throw problem(400, '设备标识无效')
      if (method === 'GET' && !reviewId) return json(response, 200, { reviews: community.list(stall, device) })
      if (method === 'POST') {
        limitRequests(request, 'review', 30)
        const input = await readJson(request)
        const reviews = reviewId ? community.interact(stall, reviewId, device, input) : community.save(stall, device, input)
        return json(response, 200, { reviews })
      }
    }
    if (method === 'POST' && pathname === '/api/submissions/photo') {
      limitRequests(request, 'submit', 25)
      const form = await readMultipart(request)
      const id = text(form.get('targetId'), 64)
      const type = text(form.get('targetType'), 8)
      const target = findTarget(type, id)
      if (!target) throw problem(404, '请先选择已有窗口或菜品')
      const payload = { name: JSON.parse(target.body).name, note: text(form.get('note'), 300) }
      return json(response, 201, saveSubmission('photo', id, type, payload, await photo(form), true))
    }
    if (method === 'POST' && pathname === '/api/submissions/data') {
      limitRequests(request, 'submit', 25)
      const form = request.headers['content-type']?.startsWith('multipart/') ? await readMultipart(request) : null
      const raw = form ? { targetId: form.get('targetId'), data: form.get('data') } : await readJson(request)
      const target = text(raw.targetId, 64)
      let data
      try {
        data = normalizeContribution(form ? parseContribution(raw.data || '') : raw.data, target)
      } catch (error) {
        throw problem(400, error.message)
      }
      checkAgainstCatalog(data, target)
      if (form && target && data.dishes.length !== 1) throw problem(400, '附带照片时，请一次提交一道菜')
      return json(response, 201, saveSubmission('data', target, null, data, form ? await photo(form) : null, true))
    }
    const receipt = pathname.match(/^\/api\/submissions\/([0-9a-f-]{36})$/)
    if (method === 'GET' && receipt) {
      const row = database.prepare('SELECT id, kind, status, reason, created_at, reviewed_at FROM submissions WHERE id = ?').get(receipt[1])
      if (!row) throw problem(404, '投稿记录不存在')
      return json(response, 200, row)
    }
    const media = pathname.match(/^\/media\/([0-9a-f-]{36})$/)
    if (method === 'GET' && media) {
      const row = database.prepare("SELECT image, mime FROM submissions WHERE id = ? AND status = 'approved'").get(media[1])
        || database.prepare(`SELECT a.image, a.mime FROM submission_assets a
          JOIN submissions s ON s.id = a.submission_id WHERE a.id = ? AND s.status = 'approved'`).get(media[1])
      return sendImage(response, row, true)
    }

    if (method === 'POST' && pathname === '/api/admin/login') {
      limitRequests(request, 'login', 12)
      const body = await readJson(request)
      if (!timingSafeEqual(digest(text(body.key, 256)), adminKey)) throw problem(401, '密钥不正确')
      const now = Date.now()
      for (const [token, expires] of sessions) if (expires <= now) sessions.delete(token)
      const token = randomBytes(32).toString('base64url')
      sessions.set(token, now + sessionTime)
      setSessionCookie(response, token, sessionTime / 1000)
      return json(response, 200, { ok: true })
    }
    if (pathname.startsWith('/api/admin/')) {
      const token = authenticated(request)
      if (method === 'GET' && pathname === '/api/admin/settings/policy') {
        return json(response, 200, { ...reviewPolicy, reviewerConfigured: Boolean(reviewer) })
      }
      if (method === 'POST' && pathname === '/api/admin/settings/policy') {
        const next = normalizePolicy(await readJson(request))
        database.prepare("INSERT INTO app_config VALUES ('review-policy', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
          .run(JSON.stringify(next))
        reviewPolicy = next
        return json(response, 200, { ...reviewPolicy, reviewerConfigured: Boolean(reviewer) })
      }
      if (method === 'POST' && pathname === '/api/admin/moderation/run') {
        limitRequests(request, 'moderation-run', 20)
        const input = await readJson(request)
        if (!['submission', 'review', 'reply'].includes(input.type) || typeof input.id !== 'string') throw problem(400, '审核对象无效')
        return json(response, 200, await runAi(input.type, input.id))
      }
      if (method === 'GET' && pathname === '/api/admin/review-moderation') {
        return json(response, 200, community.moderation(url.searchParams.get('status') || 'pending'))
      }
      const moderation = pathname.match(/^\/api\/admin\/review-moderation\/([0-9a-f-]{36})$/)
      if (method === 'POST' && moderation) {
        return json(response, 200, community.resolveReview(moderation[1], await readJson(request)))
      }
      if (method === 'GET' && pathname === '/api/admin/review-reports') {
        return json(response, 200, community.reports(url.searchParams.get('state') || 'pending'))
      }
      const report = pathname.match(/^\/api\/admin\/review-reports\/([\w-]{36})$/)
      if (method === 'POST' && report) {
        const input = await readJson(request)
        return json(response, 200, community.resolveReport(report[1], input.action))
      }
      if (method === 'POST' && pathname === '/api/admin/logout') {
        sessions.delete(token)
        setSessionCookie(response, '', 0)
        return json(response, 200, { ok: true })
      }
      if (method === 'GET' && pathname === '/api/admin/overview') {
        return json(response, 200, {
          pending: database.prepare("SELECT COUNT(*) AS total FROM submissions WHERE status = 'pending'").get().total,
          reviewPending: database.prepare("SELECT (SELECT COUNT(*) FROM community_reviews WHERE status = 'pending') + (SELECT COUNT(*) FROM review_replies WHERE status = 'pending') AS total").get().total,
          reports: database.prepare("SELECT COUNT(*) AS total FROM review_reports WHERE state = 'pending'").get().total,
          stalls: database.prepare('SELECT COUNT(*) AS total FROM windows').get().total,
          dishes: database.prepare('SELECT COUNT(*) AS total FROM dishes').get().total,
          vision: visionStatus(), moderation: apiStatus('moderation')
        })
      }
      if (method === 'GET' && pathname === '/api/admin/settings/moderation') {
        return json(response, 200, apiStatus('moderation'))
      }
      if (method === 'POST' && pathname === '/api/admin/settings/moderation') {
        if (reviewerSource === 'environment') throw problem(409, '当前使用环境变量配置，请在部署环境中修改')
        const input = await readJson(request)
        const next = parseAiConfig({
          baseUrl: input.baseUrl, model: input.model, protocol: input.protocol,
          key: text(input.apiKey, 500) || (reviewerSource === 'local' ? reviewer.key : '')
        })
        const temporary = apiFiles.moderation + '.tmp'
        writeFileSync(temporary, JSON.stringify({ baseUrl: next.baseUrl, model: next.model, protocol: next.protocol, key: next.key }), { mode: 0o600 })
        renameSync(temporary, apiFiles.moderation)
        reviewer = next
        reviewerSource = 'local'
        return json(response, 200, apiStatus('moderation'))
      }
      if (method === 'POST' && pathname === '/api/admin/settings/moderation/models') {
        limitRequests(request, 'moderation-models', 12)
        const input = await readJson(request)
        const connection = parseAiConnection({
          baseUrl: input.baseUrl, protocol: input.protocol,
          key: text(input.apiKey, 500) || (reviewerSource === 'local' ? reviewer?.key : '')
        })
        return json(response, 200, await fetchAiModels(connection))
      }
      if (method === 'POST' && pathname === '/api/admin/settings/moderation/test') {
        if (!reviewer) throw problem(503, '请先保存完整的审核 API 配置')
        limitRequests(request, 'moderation-test', 6)
        return json(response, 200, await testAiConnection(reviewer))
      }
      if (method === 'POST' && pathname === '/api/admin/settings/moderation/clear') {
        if (reviewerSource === 'environment') throw problem(409, '环境变量配置不能在网页中清除')
        if (existsSync(apiFiles.moderation)) unlinkSync(apiFiles.moderation)
        reviewer = null
        reviewerSource = 'none'
        return json(response, 200, apiStatus('moderation'))
      }
      if (method === 'GET' && pathname === '/api/admin/settings/vision') {
        return json(response, 200, visionStatus())
      }
      if (method === 'POST' && pathname === '/api/admin/settings/vision') {
        if (visionSource === 'environment') throw problem(409, '当前使用环境变量配置，请在部署环境中修改')
        const input = await readJson(request)
        const next = parseVisionConfig({
          baseUrl: input.baseUrl, model: input.model, protocol: input.protocol,
          key: text(input.apiKey, 500) || (visionSource === 'local' ? vision.key : '')
        })
        const temporary = apiFiles.vision + '.tmp'
        writeFileSync(temporary, JSON.stringify({ baseUrl: next.baseUrl, model: next.model, protocol: next.protocol, key: next.key }), { mode: 0o600 })
        renameSync(temporary, apiFiles.vision)
        vision = next
        visionSource = 'local'
        return json(response, 200, visionStatus())
      }
      if (method === 'POST' && pathname === '/api/admin/settings/vision/models') {
        if (visionSource === 'environment') throw problem(409, '环境变量配置请在部署环境中修改')
        limitRequests(request, 'vision-models', 12)
        const input = await readJson(request)
        const connection = parseVisionConnection({
          baseUrl: input.baseUrl, protocol: input.protocol,
          key: text(input.apiKey, 500) || (visionSource === 'local' ? vision.key : '')
        })
        return json(response, 200, await fetchVisionModels(connection))
      }
      if (method === 'POST' && pathname === '/api/admin/settings/vision/test') {
        if (!vision) throw problem(503, '请先保存完整的视觉 API 配置')
        limitRequests(request, 'vision-test', 6)
        return json(response, 200, await testVisionConnection(vision))
      }
      if (method === 'POST' && pathname === '/api/admin/settings/vision/clear') {
        if (visionSource === 'environment') throw problem(409, '环境变量配置不能在网页中清除')
        if (existsSync(apiFiles.vision)) unlinkSync(apiFiles.vision)
        vision = null
        visionSource = 'none'
        return json(response, 200, visionStatus())
      }
      if (method === 'GET' && pathname === '/api/admin/locations') {
        return json(response, 200, { canteens: managedLocations() })
      }
      if (method === 'POST' && pathname === '/api/admin/locations') {
        return json(response, 200, { canteens: saveManagedLocations((await readJson(request, 256 * 1024)).canteens) })
      }
      if (method === 'GET' && pathname === '/api/admin/import/config') {
        return json(response, 200, {
          recognitionEnabled: Boolean(vision), vision: visionStatus(), canteens: managedLocations(),
          stalls: storedWindows().map(({ id, name, canteen, floor, number }) => ({ id, name, canteen, floor, number }))
        })
      }
      if (method === 'POST' && pathname === '/api/admin/import/recognize') {
        if (!vision) throw problem(503, '视觉识别 API 尚未配置，可先上传 JSON 文件')
        if (recognizing >= 2) throw Object.assign(problem(429, '当前有图片正在识别，请稍后重试'), { retryAfter: 2 })
        recognizing++
        try {
          const form = await readMultipart(request)
          const image = await photo(form)
          const owner = digest(token).toString('hex')
          const data = await recognizeMenu(vision, image)
          if (!data.windows.length) return json(response, 200, { ...data, sourceId: null })
          const sourceId = randomUUID()
          database.prepare('INSERT INTO import_sources VALUES (?, ?, ?, ?, ?, ?)')
            .run(sourceId, owner, image.name, image.bytes, image.mime, Date.now() + sourceLifetime)
          const published = storedWindows()
          const hint = text(form.get('targetId'), 64)
          const windows = data.windows.map(group => ({ ...group, targetId: suggestTarget(group.stall, published, hint) }))
          return json(response, 200, { ...data, windows, sourceId })
        } finally {
          recognizing--
        }
      }
      if (method === 'POST' && pathname === '/api/admin/import/queue') {
        return json(response, 201, await queueImportRequest(request, token))
      }
      if (method === 'GET' && pathname === '/api/admin/submissions') {
        const state = url.searchParams.get('status') || 'pending'
        if (!['pending', 'approved', 'rejected'].includes(state)) throw problem(400, '审核状态无效')
        const items = database.prepare(`SELECT id,kind,target_id,target_type,payload,mime,status,created_at,reviewed_at,reason,ai_status,ai_result
          FROM submissions WHERE status = ? ORDER BY created_at DESC LIMIT 200`).all(state)
        const counts = database.prepare('SELECT status, COUNT(*) AS total FROM submissions GROUP BY status').all()
        return json(response, 200, {
          items: items.map(item => {
            const target = item.target_id && findTarget(item.target_type || 'stall', item.target_id)
            const sources = database.prepare(`
              SELECT s.id, s.name FROM import_sources s JOIN submission_import_sources l ON s.id = l.source_id
              WHERE l.submission_id = ?
            `).all(item.id)
            let ai = null
            try { ai = item.ai_result ? JSON.parse(item.ai_result) : null } catch { /* Ignore malformed legacy metadata. */ }
            const assets = database.prepare('SELECT id, path, mime FROM submission_assets WHERE submission_id = ? ORDER BY path').all(item.id)
            return { ...item, aiStatus: item.ai_status, ai, payload: JSON.parse(item.payload), sources, assets, targetName: target ? JSON.parse(target.body).name : null }
          }),
          counts
        })
      }
      const source = pathname.match(/^\/api\/admin\/submissions\/([0-9a-f-]{36})\/sources\/([0-9a-f-]{36})$/)
      if (method === 'GET' && source) {
        return sendImage(response, database.prepare(`
          SELECT s.image, s.mime FROM import_sources s JOIN submission_import_sources l ON s.id = l.source_id
          WHERE l.submission_id = ? AND s.id = ?
        `).get(source[1], source[2]), false)
      }
      const asset = pathname.match(/^\/api\/admin\/submission-assets\/([0-9a-f-]{36})$/)
      if (method === 'GET' && asset) {
        return sendImage(response, database.prepare('SELECT image, mime FROM submission_assets WHERE id = ?').get(asset[1]), false)
      }
      const review = pathname.match(/^\/api\/admin\/submissions\/([0-9a-f-]{36})(\/image)?$/)
      if (method === 'GET' && review?.[2]) {
        return sendImage(response, database.prepare('SELECT image, mime FROM submissions WHERE id = ?').get(review[1]), false)
      }
      if (method === 'POST' && review && !review[2]) {
        const body = await readJson(request)
        const reason = text(body.reason, 300)
        if (!['approved', 'rejected'].includes(body.status) || (body.status === 'rejected' && !reason)) {
          throw problem(400, '退回投稿时请填写原因')
        }
        transaction(() => {
          const row = database.prepare(`SELECT id,kind,target_id,target_type,payload,mime,status
            FROM submissions WHERE id = ?`).get(review[1])
          if (!row) throw problem(404, '投稿记录不存在')
          if (row.status !== 'pending') throw problem(409, '这条投稿已经审核')
          if (body.status === 'approved') publish(row)
          database.prepare('UPDATE submissions SET status = ?, reviewed_at = ?, reason = ? WHERE id = ?')
            .run(body.status, new Date().toISOString(), reason, row.id)
        })
        return json(response, 200, { ok: true })
      }
    }

    if (method === 'GET' || method === 'HEAD') {
      if (pathname === '/admin') {
        response.writeHead(308, { Location: '/admin/' })
        return response.end()
      }
      if (pathname.startsWith('/admin/')) {
        response.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'")
        return file(response, adminRoot, pathname.slice(7) || 'index.html', method === 'HEAD')
      }
      if (pathname.startsWith('/api/')) throw problem(404, '接口不存在')
      return file(response, h5Root, pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1)), method === 'HEAD')
    }
    throw problem(404, '接口不存在')
  } catch (error) {
    if (!error.status) console.error(error)
    if (!response.headersSent && error.retryAfter) response.setHeader('Retry-After', String(error.retryAfter))
    if (!response.headersSent) json(response, error.status || 500, { error: error.status ? error.message : '服务暂时无法处理此请求' })
    else response.end()
  }
})
server.requestTimeout = 30000
server.listen(port, host, () => {
  console.log('今天吃什么｜陕科大干饭助手 ' + 'http://' + host + ':' + port + '/')
  console.log('审核后台 ' + 'http://' + host + ':' + port + '/admin/')
  if (!adminSecret) console.log('当前未设置后台管理密钥')
  else if (configuredSecretFile) console.log('审核密钥文件 ' + configuredSecretFile)
})

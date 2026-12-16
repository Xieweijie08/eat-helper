import { isSupportedImagePath, normalizeAssetPath, readImageBundle, readImageFile } from './zip-bundle.js'

const $ = selector => document.querySelector(selector)
const apiBase = document.querySelector('meta[name="canteen-api-base"]')?.content || ''
const maxDataBytes = 8 * 1024 * 1024
const imagePaths = value => [...new Set((Array.isArray(value) ? value : []).map(normalizeAssetPath).filter(Boolean))]
const blankStall = () => ({ name: '', canteen: '', floor: '', number: '', tags: [], images: [] })
const blankDish = () => ({ name: '', price: null, category: '', tags: [], images: [], portions: [] })
const splitTags = value => value.split(/[,，、]+/).map(tag => tag.trim()).filter(Boolean)
const text = value => typeof value === 'string' ? value : ''
const tags = value => Array.isArray(value) ? value.filter(tag => typeof tag === 'string') : []
const numericPrice = value => value == null || value === '' ? null : Number(value)
const portionsOf = value => {
  if (value == null) return []
  if (!Array.isArray(value) || value.length > 6) throw new Error('菜品份量须为数组，最多 6 个')
  return value.map(item => ({ name: text(item?.name), price: numericPrice(item?.price) }))
}
const syncPortionPrice = dish => {
  const prices = dish.portions.map(portion => numericPrice(portion.price)).filter(price => price != null && Number.isFinite(price))
  if (dish.portions.length && prices.length === dish.portions.length) dish.price = Math.min(...prices)
}
// Vision APIs commonly reject GIF, BMP, and AVIF even when the browser can decode them.
async function recognitionFile(file) {
  if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('无法转换图片格式')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    if (!blob?.size) throw new Error('无法转换图片格式')
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg', lastModified: file.lastModified })
  } catch {
    throw new Error('无法转换为识别 API 支持的 JPEG，请重新导出图片')
  } finally {
    bitmap.close()
  }
}

function node(tag, text, className) {
  const element = document.createElement(tag)
  if (text) element.textContent = text
  if (className) element.className = className
  return element
}

function button(label, click, name = '') {
  const control = node('button', label, name)
  control.type = 'button'
  control.addEventListener('click', click)
  return control
}

function options(select, emptyLabel, stalls, value = '') {
  select.replaceChildren(new Option(emptyLabel, ''), ...stalls.map(stall =>
    new Option([stall.name, stall.canteen, stall.floor, stall.number].filter(Boolean).join(' · '), stall.id)
  ))
  select.value = value
}

function field(label, value, change, attributes = {}) {
  const wrapper = node('label', '', 'import-field')
  const input = node('input')
  Object.assign(input, { value: value ?? '', ...attributes })
  input.addEventListener('input', () => change(input.value))
  wrapper.append(node('span', label), input)
  return wrapper
}

function groupOf(raw, filename, sourceId) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('窗口分组须为 JSON 对象')
  const data = raw.data ?? raw
  const incoming = data.stall
  if ((!incoming || typeof incoming !== 'object') && !Array.isArray(data.dishes) && !Array.isArray(data.stallTags)) {
    throw new Error('每个分组须含窗口资料、窗口标签或菜品资料')
  }
  if (data.dishes != null && (!Array.isArray(data.dishes) || data.dishes.length > 100)) throw new Error('每组最多 100 道菜')
  const stall = blankStall()
  for (const key of ['name', 'canteen', 'floor', 'number']) stall[key] = text(incoming?.[key])
  stall.tags = [...new Set([...tags(incoming?.tags), ...tags(data.stallTags)])]
  stall.images = imagePaths(incoming?.images)
  if (stall.images.length > 8) throw new Error('每组窗口最多关联 8 张图片')
  const dishes = (data.dishes || []).map(dish => {
    const images = imagePaths(dish?.images)
    if (images.length > 8) throw new Error('每道菜最多关联 8 张图片')
    const portions = portionsOf(dish?.portions)
    const next = {
      name: text(dish?.name),
      price: typeof dish?.price === 'number' || typeof dish?.price === 'string' ? dish.price : null,
      category: text(dish?.category), tags: tags(dish?.tags), images, portions
    }
    syncPortionPrice(next)
    return next
  })
  return { targetId: text(raw.targetId), stall, dishes, filename, sourceId }
}

function parseJsonText(value) {
  const clean = value.replace(/^\uFEFF/, '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try { return JSON.parse(clean) } catch { throw new Error('内容不是有效的 JSON，请检查逗号、引号和括号') }
}

export function setupBatchImport({ request, unauthorized, queued }) {
  const status = $('#vision-status')
  const feedback = $('#import-feedback')
  const photoInput = $('#import-photos')
  const jsonInput = $('#import-json')
  const hintInput = $('#import-hint')
  const sourceControls = $('#import-source-controls')
  const editControls = $('#import-edit-controls')
  const recognizeButton = $('#run-recognition')
  const queueButton = $('#queue-import')
  const addGroupButton = $('#add-import-group')
  let files = []
  let groups = []
  let bundleAssets = new Map()
  let bundleAliases = new Map()
  let bundleName = ''
  let groupMissing = []
  let stalls = []
  let canteens = []
  let config = null
  let work = ''
  let session = new AbortController()
  let batchId = ''
  let lastPayload = ''

  function fail(error, fallback) {
    if (error.status === 401) { unauthorized(); return }
    feedback.textContent = error.message || fallback
  }

  function sync() {
    sourceControls.disabled = Boolean(work)
    editControls.disabled = Boolean(work)
    photoInput.disabled = !config?.recognitionEnabled
    recognizeButton.disabled = !config?.recognitionEnabled || !files.some(item => item.state === 'ready' || item.state === 'error')
    recognizeButton.textContent = work === 'recognize' ? '正在逐张识别…' : '识别所选图片'
    addGroupButton.disabled = Boolean(work)
    queueButton.disabled = Boolean(work) || !groups.length || groupMissing.length > 0
    queueButton.textContent = work === 'queue' ? '正在提交…' : groupMissing.length ? '请先补齐图片对应' : '整批提交审核'
    const count = groups.reduce((sum, group) => sum + group.dishes.length, 0)
    const imageCount = usedAssets().size
    $('#import-summary').textContent = groups.length ? groups.length + ' 个分组 · ' + count + ' 道菜 · ' + imageCount + ' 张关联图片'
      : '可以先识别照片、导入 JSON 或手动添加。'
    $('#import-empty').hidden = groups.length > 0
  }

  function setProgress(value, label, failed = false) {
    const progress = $('#import-progress')
    progress.hidden = false
    progress.value = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0
    progress.classList.toggle('failed', failed)
    progress.parentElement.dataset.state = failed ? 'error' : 'active'
    $('#import-progress-label').textContent = label
  }

  async function batchFingerprint(items) {
    const records = []
    for (const path of [...usedAssets()].sort()) {
      const asset = bundleAssets.get(path)
      let checksum = ''
      if (crypto.subtle?.digest) {
        const hash = await crypto.subtle.digest('SHA-256', asset.data)
        checksum = [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, '0')).join('')
      } else {
        let first = 2166136261
        let second = 2246822519
        for (const value of asset.data) {
          first = Math.imul(first ^ value, 16777619)
          second = Math.imul(second ^ value, 3266489917)
        }
        checksum = (first >>> 0).toString(16).padStart(8, '0') + (second >>> 0).toString(16).padStart(8, '0')
      }
      records.push([path, asset.mime, asset.data.byteLength, checksum])
    }
    return JSON.stringify([items, records])
  }

  function uploadQueue(body, signal, onProgress) {
    return new Promise((resolve, reject) => {
      const form = new FormData()
      form.set('batchId', body.batchId)
      form.set('items', JSON.stringify(body.items))
      for (const path of usedAssets()) {
        const asset = bundleAssets.get(path)
        form.append('assetPaths', path)
        form.append('assets', new Blob([asset.data], { type: asset.mime }), path.split('/').pop())
      }
      const xhr = new XMLHttpRequest()
      xhr.open('POST', apiBase + '/api/admin/import/queue')
      const token = sessionStorage.getItem('canteen_admin_token') || ''
      if (token) xhr.setRequestHeader('X-Canteen-Session', token)
      xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress(event.loaded / event.total * 100) }
      xhr.onload = () => {
        let result
        try { result = JSON.parse(xhr.responseText) } catch { result = {} }
        if (xhr.status >= 200 && xhr.status < 300) resolve(result)
        else reject(Object.assign(new Error(result.error || '提交失败，请重试'), { status: xhr.status }))
      }
      xhr.onerror = () => reject(new Error('网络连接中断，请重试'))
      xhr.onabort = () => reject(new Error('上传已取消'))
      signal.addEventListener('abort', () => xhr.abort(), { once: true })
      xhr.send(form)
    })
  }

  function findAsset(path) {
    if (bundleAssets.has(path)) return path
    const alias = bundleAliases.get(path)
    if (alias) return alias
    const matches = new Set([...bundleAssets.keys()].filter(candidate => {
      if (!path.includes('/') && candidate.split('/').pop() === path) return true
      return candidate.toLowerCase() === path.toLowerCase()
    }))
    for (const [original, candidate] of bundleAliases) {
      if (original.toLowerCase() === path.toLowerCase()) matches.add(candidate)
    }
    return matches.size === 1 ? [...matches][0] : ''
  }

  function reconcileImages() {
    const missing = []
    for (const group of groups) {
      const imageSets = [[group.stall, '窗口图片'], ...group.dishes.map((dish, index) => [dish, '第 ' + (index + 1) + ' 道菜'])]
      for (const [item, label] of imageSets) {
        item.images = item.images.map(path => findAsset(path) || path)
        for (const path of item.images) if (!bundleAssets.has(path)) missing.push(label + '：' + path)
      }
    }
    groupMissing = missing
    return missing
  }

  function usedAssets() {
    return new Set(groups.flatMap(group => [...group.stall.images, ...group.dishes.flatMap(dish => dish.images)]).filter(path => bundleAssets.has(path)))
  }

  function renderBundle() {
    reconcileImages()
    const root = $('#bundle-assets')
    const used = usedAssets()
    root.replaceChildren(...bundleAssets.size ? [...bundleAssets.keys()].map(path => {
      const asset = bundleAssets.get(path)
      const entry = node('article', '', 'bundle-asset')
      const image = node('img')
      image.src = asset.url
      image.alt = path
      image.loading = 'lazy'
      entry.append(image, node('strong', path), node('span', used.has(path) ? '已关联' : '未被 JSON 引用', 'form-meta ' + (used.has(path) ? 'matched' : 'unused')))
      return entry
    }) : [])
    const unused = bundleAssets.size - used.size
    $('#bundle-status').textContent = bundleAssets.size
      ? bundleName + ' · ' + bundleAssets.size + ' 张图片 · ' + (unused ? unused + ' 张未被引用' : '全部已对应')
      : '尚未上传图片 ZIP 或多选图片；也可只导入 JSON。'
    $('#clear-bundle').hidden = !bundleAssets.size
    sync()
  }

  function imageStrip(paths, label, remove) {
    const strip = node('div', '', 'import-image-strip')
    if (!paths.length) return strip
    strip.append(node('span', label, 'form-meta'))
    for (const path of paths) {
      const asset = bundleAssets.get(path)
      const entry = node('span', '', asset ? 'image-chip' : 'image-chip missing')
      if (asset) {
        const preview = node('img'); preview.src = asset.url; preview.alt = path
        entry.append(preview)
      }
      entry.append(node('span', path.split('/').pop()), button('移除', () => remove(path), 'image-remove'))
      strip.append(entry)
    }
    if (paths.some(path => !bundleAssets.has(path))) strip.append(node('span', '有图片未对应，请上传 ZIP、多选图片或修正路径。', 'form-error'))
    return strip
  }

  function renderFiles() {
    const root = $('#import-files')
    root.replaceChildren(...files.map(item => {
      const line = node('article', '', 'import-file')
      const preview = node('a')
      preview.href = item.url
      preview.target = '_blank'
      preview.rel = 'noopener'
      preview.setAttribute('aria-label', '查看原图 ' + item.file.name)
      const image = node('img')
      image.src = item.url
      image.alt = ''
      preview.append(image)
      const content = node('div', '', 'import-file-copy')
      const state = node('p', '', 'form-meta')
      const detail = node('p', '', 'form-meta')
      content.append(node('strong', item.file.name), state, detail)
      line.append(preview, content, button('移除', () => {
        URL.revokeObjectURL(item.url)
        files = files.filter(file => file !== item)
        if (item.sourceId) groups = groups.filter(group => group.sourceId !== item.sourceId)
        renderFiles()
        renderGroups()
      }, 'import-small'))
      const retry = button('重试', () => void runRecognition([item]), 'import-small')
      retry.disabled = !config?.recognitionEnabled
      line.append(retry)
      item.parts = { state, detail, retry }
      paintFile(item)
      return line
    }))
    sync()
  }

  function paintFile(item) {
    const { state, detail, retry } = item.parts
    state.textContent = { ready: '待识别', running: '识别中', waiting: '等待接口', done: '已识别', error: '待重试' }[item.state]
    detail.textContent = item.message
    detail.hidden = !item.message
    retry.hidden = item.state !== 'error'
  }

  function renderGroup(group, index) {
    const card = node('article', '', 'import-group')
    const heading = node('div', '', 'editor-heading')
    const meta = node('div')
    meta.append(node('h3', '窗口组 ' + (index + 1)), node('p', group.filename || '手动添加', 'form-meta'))
    if (group.warning) meta.append(node('p', group.warning, 'form-meta'))
    heading.append(meta, button('移除该组', () => {
      groups = groups.filter(entry => entry !== group)
      renderGroups()
    }, 'import-small'))
    const targetLine = node('label', '', 'import-field import-target')
    const target = node('select')
    options(target, '新建窗口', stalls, group.targetId)
    target.addEventListener('change', () => {
      group.targetId = target.value
      stallFields.hidden = Boolean(group.targetId)
    })
    targetLine.append(node('span', '发布到'), target)
    const stallFields = node('div', '', 'stall-fields')
    stallFields.hidden = Boolean(group.targetId)
    stallFields.append(field('窗口名称', group.stall.name, value => { group.stall.name = value }, { maxLength: 40 }))
    const canteenLine = node('label', '', 'import-field')
    const canteenSelect = node('select')
    canteenLine.append(node('span', '食堂'), canteenSelect)
    const floorLine = node('label', '', 'import-field')
    const floorSelect = node('select')
    floorLine.append(node('span', '楼层'), floorSelect)
    const locationWarning = node('p', '', 'form-error')
    locationWarning.hidden = true

    function paintLocationWarning() {
      const canteen = canteens.find(item => item.name === group.stall.canteen)
      const floor = canteen?.floors.find(item => item.name === group.stall.floor)
      locationWarning.hidden = Boolean(canteen && floor)
      locationWarning.textContent = canteen ? '该楼层尚未配置，请到“食堂与楼层”中添加。' : '该食堂尚未配置，请到“食堂与楼层”中添加。'
    }

    function paintFloors() {
      const canteen = canteens.find(item => item.name === group.stall.canteen)
      const floorOptions = canteen?.floors || []
      floorSelect.replaceChildren(new Option('请选择楼层', ''), ...floorOptions.map(floor => new Option(floor.name, floor.name)))
      if (group.stall.floor && !floorOptions.some(floor => floor.name === group.stall.floor)) {
        floorSelect.append(new Option('未配置：' + group.stall.floor, group.stall.floor))
      }
      floorSelect.value = group.stall.floor
      paintLocationWarning()
    }

    function paintCanteens() {
      canteenSelect.replaceChildren(new Option('请选择食堂', ''), ...canteens.map(canteen => new Option(canteen.name, canteen.name)))
      if (group.stall.canteen && !canteens.some(canteen => canteen.name === group.stall.canteen)) {
        canteenSelect.append(new Option('未配置：' + group.stall.canteen, group.stall.canteen))
      }
      canteenSelect.value = group.stall.canteen
      paintFloors()
    }

    canteenSelect.addEventListener('change', () => {
      group.stall.canteen = canteenSelect.value
      group.stall.floor = ''
      paintFloors()
    })
    floorSelect.addEventListener('change', () => {
      group.stall.floor = floorSelect.value
      paintLocationWarning()
    })
    paintCanteens()
    stallFields.append(
      canteenLine, floorLine, locationWarning,
      field('窗口号', group.stall.number, value => { group.stall.number = value }, { maxLength: 20 })
    )
    const stallTags = field('窗口标签', group.stall.tags.join('，'), value => { group.stall.tags = splitTags(value) }, { maxLength: 120 })
    const stallImages = imageStrip(group.stall.images, '窗口图片', path => {
      group.stall.images = group.stall.images.filter(item => item !== path)
      renderGroups()
    })
    const menu = node('div', '', 'draft-menu')

    function renderMenu() {
      menu.replaceChildren(...group.dishes.map((dish, i) => {
        const row = node('div', '', 'draft-dish')
        const remove = button('移除', () => {
          group.dishes.splice(i, 1)
          renderGroups()
        }, 'import-small')
        remove.setAttribute('aria-label', '移除第 ' + (i + 1) + ' 道菜')
        const images = imageStrip(dish.images, '菜品图片', path => {
          dish.images = dish.images.filter(item => item !== path)
          renderGroups()
        })
        const priceField = field('单价 / 起步价（元）', dish.price, value => { dish.price = value === '' ? null : value }, {
          type: 'number', step: '0.01', min: '0', max: '999', placeholder: '待核对'
        })
        const priceInput = priceField.querySelector('input')
        const portionBox = node('div', '', 'portion-editor')
        const portionHeading = node('div', '', 'portion-heading')
        const portionList = node('div', '', 'portion-list')
        const addPortion = button('＋ 添加份量', () => {
          if (dish.portions.length >= 6) return
          dish.portions.push({ name: '', price: null })
          paintPortions()
        }, 'import-small')
        portionHeading.append(node('strong', '份量价格'), node('span', '小份、大份等；填写后起步价自动取最低价。', 'form-meta'), addPortion)
        portionBox.append(portionHeading, portionList)

        function paintPortions() {
          portionList.replaceChildren(...dish.portions.map((portion, portionIndex) => {
            const line = node('div', '', 'portion-row')
            const name = field('份量', portion.name, value => { portion.name = value }, { maxLength: 12, placeholder: '如小份' })
            name.querySelector('input').setAttribute('aria-label', '第 ' + (portionIndex + 1) + ' 个份量名称')
            const price = field('价格（元）', portion.price, value => {
              portion.price = value === '' ? null : value
              syncPortionPrice(dish)
              if (priceInput) priceInput.value = dish.price ?? ''
            }, { type: 'number', step: '0.01', min: '0', max: '999', placeholder: '待核对' })
            price.querySelector('input').setAttribute('aria-label', '第 ' + (portionIndex + 1) + ' 个份量价格')
            const removePortion = button('移除', () => {
              dish.portions.splice(portionIndex, 1)
              syncPortionPrice(dish)
              paintPortions()
            }, 'import-small')
            removePortion.setAttribute('aria-label', '移除第 ' + (portionIndex + 1) + ' 个份量')
            line.append(name, price, removePortion)
            return line
          }))
          if (!dish.portions.length) portionList.append(node('p', '只有一种价格时无需添加份量。', 'form-meta'))
          addPortion.disabled = dish.portions.length >= 6
          if (priceInput) priceInput.readOnly = dish.portions.length > 0
          portionBox.hidden = false
        }

        row.append(
          field('菜名', dish.name, value => { dish.name = value }, { maxLength: 40 }),
          priceField,
          field('分类', dish.category, value => { dish.category = value }, { maxLength: 16, placeholder: '待核对' }),
          field('菜品标签', dish.tags.join('，'), value => { dish.tags = splitTags(value) }, { maxLength: 120 }),
          remove,
          images,
          portionBox
        )
        paintPortions()
        return row
      }))
      addDish.disabled = group.dishes.length >= 100
      sync()
    }

    const addDish = button('＋ 添加菜品', () => {
      group.dishes.push(blankDish())
      renderMenu()
      menu.lastElementChild?.querySelector('input')?.focus()
    }, 'import-small')
    card.append(heading, targetLine, stallFields, stallTags, stallImages, menu, addDish)
    renderMenu()
    return card
  }

  function renderGroups() {
    renderBundle()
    const root = $('#import-groups')
    root.replaceChildren(...groups.map(renderGroup))
    sync()
  }

  function addJsonData(data, filename) {
    const rows = Array.isArray(data) ? data : data?.items ?? data?.windows ?? [data]
    if (!Array.isArray(rows) || !rows.length) throw new Error('请至少提供一个窗口分组')
    const entries = rows.map(raw => {
      const group = groupOf(raw, filename)
      if (!group.targetId && !group.stall.name && !group.stall.number) group.targetId = hintInput.value
      if (group.targetId && !stalls.some(stall => stall.id === group.targetId)) {
        group.warning = '文件指定的窗口不存在，请重新选择。'
        group.targetId = ''
      }
      return group
    })
    groups.push(...entries)
    return entries.length
  }

  async function open() {
    const signal = session.signal
    status.textContent = '正在检查识别 API…'
    try {
      const current = await request('/api/admin/import/config', undefined, signal)
      if (signal.aborted) return
      config = current
      stalls = config.stalls
      canteens = config.canteens || []
      options(hintInput, '自动识别或稍后选择', stalls, hintInput.value)
      if (hintInput.selectedIndex < 0) hintInput.selectedIndex = 0
      for (const group of groups) {
        if (!stalls.some(stall => stall.id === group.targetId)) group.targetId = ''
      }
      status.textContent = config.recognitionEnabled ? '视觉 API 已配置，开始识别时会向它发送所选照片。'
        : '视觉 API 待配置，仍可使用下方 JSON 导入。'
      renderFiles()
      renderBundle()
      renderGroups()
    } catch (error) {
      if (!signal.aborted) fail(error, '无法读取批量导入配置')
    }
  }

  function reset() {
    session.abort()
    session = new AbortController()
    for (const item of files) URL.revokeObjectURL(item.url)
    for (const asset of bundleAssets.values()) URL.revokeObjectURL(asset.url)
    files = []
    groups = []
    bundleAssets = new Map()
    bundleAliases = new Map()
    bundleName = ''
    groupMissing = []
    work = ''
    batchId = lastPayload = ''
    photoInput.value = jsonInput.value = ''
    $('#import-progress').hidden = true
    feedback.textContent = ''
    renderFiles()
    renderBundle()
    renderGroups()
  }

  photoInput.addEventListener('change', async () => {
    if (work) return
    const selected = [...photoInput.files]
    photoInput.value = ''
    feedback.textContent = ''
    const messages = []
    const fileKey = file => JSON.stringify([file.name, file.size, file.lastModified])
    const known = new Set(files.map(item => fileKey(item.file)))
    const addFile = file => {
      if (known.has(fileKey(file))) return
      known.add(fileKey(file))
      files.push({ file, url: URL.createObjectURL(file), state: 'ready', message: '', sourceId: '' })
    }
    work = 'photos'
    sync()
    try {
      for (const [index, file] of selected.entries()) {
        const base = index / selected.length * 100
        try {
          if (/\.zip$/i.test(file.name)) {
            setProgress(base, '正在读取压缩包 ' + file.name + '…')
            const bundle = await readImageBundle(file, value => setProgress(base + value / selected.length * 90, '正在解压并校验 ' + file.name + '…'))
            for (const asset of bundle.assets.values()) {
              addFile(new File([asset.data], asset.path, { type: asset.mime, lastModified: file.lastModified }))
            }
            if (!bundle.assets.size) messages.push(file.name + '：压缩包中没有可用图片')
          } else if (isSupportedImagePath(file.name)) {
            setProgress(base, '正在校验 ' + file.name + '…')
            const asset = await readImageFile(file)
            addFile(new File([asset.data], asset.path, { type: asset.mime, lastModified: file.lastModified }))
          } else {
            messages.push('未添加「' + file.name + '」，请选择 ZIP 或 JPG、JPEG、PNG、WebP、GIF、BMP、AVIF 图片。')
          }
        } catch (error) {
          messages.push(file.name + '：' + error.message)
        }
      }
    } finally {
      work = ''
      renderFiles()
      if (messages.length) setProgress(100, '部分图片未能添加，请查看下方提示。', true)
      else setProgress(100, '图片已读取，可开始逐张识别。')
    }
    feedback.textContent = messages.join(' ')
  })

  async function runRecognition(entries) {
    if (work || !config?.recognitionEnabled || !entries.length) return
    const signal = session.signal
    work = 'recognize'
    sync()
    let accepted = 0
    const hint = hintInput.value
    for (const [index, item] of entries.entries()) {
      feedback.textContent = '正在处理 ' + (index + 1) + ' / ' + entries.length + ' 张照片。已识别 ' + accepted + ' 张。'
      item.state = 'running'
      item.message = ''
      paintFile(item)
      try {
        const form = new FormData()
        form.set('file', await recognitionFile(item.file))
        form.set('targetId', hint)
        const send = () => request('/api/admin/import/recognize', form, signal)
        const result = await send().catch(async error => {
          if (error.status !== 429 || signal.aborted || error.retryAfter > 60) throw error
          const delay = error.retryAfter || 3
          item.state = 'waiting'
          item.message = delay + ' 秒后自动重试。'
          paintFile(item)
          await new Promise(resolve => setTimeout(resolve, delay * 1000))
          if (signal.aborted) throw error
          item.state = 'running'
          item.message = ''
          paintFile(item)
          return send()
        })
        if (signal.aborted) return
        if (!result.windows.length) throw new Error(result.warnings.join(' · ') || '未识别到窗口或菜单，请换一张清晰照片')
        groups.push(...result.windows.map(group => groupOf(group, item.file.name, result.sourceId)))
        item.state = 'done'
        item.sourceId = result.sourceId
        item.message = result.warnings.join(' · ')
        accepted++
      } catch (error) {
        if (signal.aborted) return
        if (error.status === 401) { unauthorized(); return }
        item.state = 'error'
        item.message = error.message || '识别失败，可以单独重试'
      }
      paintFile(item)
    }
    work = ''
    feedback.textContent = accepted + ' / ' + entries.length + ' 张照片已识别。' + (accepted ? '请核对窗口归属、价格及两类标签。' : '')
    renderGroups()
  }

  recognizeButton.addEventListener('click', () => {
    void runRecognition(files.filter(item => item.state === 'ready' || item.state === 'error'))
  })

  jsonInput.addEventListener('change', async () => {
    if (work) return
    const selected = [...jsonInput.files]
    const signal = session.signal
    const errors = []
    const documents = []
    let added = 0
    work = 'json'
    jsonInput.value = ''
    sync()
    const standalone = selected.filter(file => /\.json$/i.test(file.name))
    for (const [fileIndex, file] of selected.entries()) {
      try {
        const base = fileIndex / selected.length * 100
        setProgress(base, '正在读取 ' + file.name + '…')
        if (/\.zip$/i.test(file.name)) {
          const bundle = await readImageBundle(file, value => setProgress(base + value / selected.length * 90, '正在解压并校验 ' + file.name + '…'))
          if (signal.aborted) return
          const pending = new Map()
          try {
            for (const [path, asset] of bundle.assets) {
              if (bundleAssets.has(path) || pending.has(path)) throw new Error('图片路径重复：' + path)
              const aliased = bundleAliases.get(path)
              if (aliased && aliased !== path) throw new Error('图片路径冲突：' + path)
              pending.set(path, { ...asset, url: URL.createObjectURL(new Blob([asset.data], { type: asset.mime })) })
            }
            for (const [alias, path] of bundle.aliases || []) {
              if (!pending.has(path) || bundleAssets.has(alias) || pending.has(alias)) throw new Error('图片路径冲突：' + alias)
              const known = bundleAliases.get(alias)
              if (known && known !== path) throw new Error('图片路径冲突：' + alias)
            }
          } catch (error) {
            for (const asset of pending.values()) URL.revokeObjectURL(asset.url)
            throw error
          }
          for (const [path, asset] of pending) bundleAssets.set(path, asset)
          for (const [alias, path] of bundle.aliases || []) bundleAliases.set(alias, path)
          if (!standalone.length) documents.push(...bundle.documents)
        } else if (/\.json$/i.test(file.name)) {
          if (file.size > maxDataBytes) throw new Error('JSON 文件超过 8 MB')
          documents.push({ path: file.name, text: await file.text() })
        } else if (isSupportedImagePath(file.name)) {
          const asset = await readImageFile(file, value => setProgress(base + value / selected.length * 90, '正在读取图片 ' + file.name + '…'))
          if (bundleAssets.has(asset.path)) throw new Error('图片路径重复：' + asset.path)
          bundleAssets.set(asset.path, { ...asset, url: URL.createObjectURL(new Blob([asset.data], { type: asset.mime })) })
        } else {
          throw new Error('请选择 JSON、ZIP 或 JPG、JPEG、PNG、WebP、GIF、BMP、AVIF 图片')
        }
      } catch (error) {
        if (signal.aborted) return
        errors.push(file.name + '：' + error.message)
      }
    }
    const imageSources = selected.filter(file => /\.zip$/i.test(file.name) || isSupportedImagePath(file.name))
    bundleName = imageSources.length > 3
      ? imageSources.slice(0, 2).map(file => file.name).join('、') + ' 等 ' + imageSources.length + ' 个图片文件'
      : imageSources.map(file => file.name).join('、')
    for (const document of documents) {
      try { added += addJsonData(parseJsonText(document.text), document.path) } catch (error) { errors.push(document.path + '：' + error.message) }
    }
    work = ''
    renderBundle()
    renderGroups()
    feedback.textContent = (added ? '已读取 ' + added + ' 个窗口分组。' : '') + (groupMissing.length ? '还有 ' + groupMissing.length + ' 处图片未对应。' : '') + errors.join(' ')
    if (errors.length) setProgress(100, '部分文件未能导入，请查看下方提示。', true)
    else if (groupMissing.length) setProgress(100, 'JSON 已读取，仍有图片未对应。', true)
    else if (documents.length && imageSources.length) setProgress(100, 'JSON 与图片已读取并完成自动对应。')
    else if (documents.length) setProgress(100, 'JSON 已读取。')
    else setProgress(100, '图片已读取并加入对应列表。')
  })

  addGroupButton.addEventListener('click', () => {
    groups.push({ stall: blankStall(), targetId: hintInput.value, dishes: [] })
    renderGroups()
    $('#import-groups').lastElementChild?.querySelector('select')?.focus()
  })

  $('#clear-bundle').addEventListener('click', () => {
    for (const asset of bundleAssets.values()) URL.revokeObjectURL(asset.url)
    bundleAssets = new Map()
    bundleAliases = new Map()
    bundleName = ''
    $('#import-progress').hidden = true
    renderBundle()
    renderGroups()
  })

  queueButton.addEventListener('click', async () => {
    if (work || !groups.length) return
    reconcileImages()
    if (groupMissing.length) { feedback.textContent = groupMissing.join('；'); return }
    const signal = session.signal
    const items = groups.map(group => ({
      targetId: group.targetId,
      data: {
        stall: group.targetId ? null : group.stall,
        stallTags: group.targetId ? group.stall.tags : [],
        stallImages: group.targetId ? group.stall.images : [],
        dishes: group.dishes.map(dish => {
          const portions = dish.portions.map(portion => ({
            name: portion.name,
            price: portion.price == null || String(portion.price).trim() === '' ? null : Number(portion.price)
          }))
          const prices = portions.map(portion => portion.price).filter(value => value != null && Number.isFinite(value))
          const price = portions.length && prices.length === portions.length ? Math.min(...prices)
            : dish.price == null || String(dish.price).trim() === '' ? null : Number(dish.price)
          return { ...dish, price, portions }
        })
      },
      sourceIds: group.sourceId ? [group.sourceId] : []
    }))
    work = 'queue'
    feedback.textContent = ''
    setProgress(0, '正在核对资料与图片…')
    sync()
    try {
      const fingerprint = await batchFingerprint(items)
      if (fingerprint !== lastPayload) {
        batchId = crypto.randomUUID()
        lastPayload = fingerprint
      }
      const body = { batchId, items }
      const result = usedAssets().size
        ? await uploadQueue(body, signal, value => setProgress(value, '正在上传资料与图片 · ' + Math.round(value) + '%'))
        : await request('/api/admin/import/queue', body, signal)
      if (signal.aborted) return
      for (const file of files.filter(item => item.state === 'done')) URL.revokeObjectURL(item.url)
      for (const asset of bundleAssets.values()) URL.revokeObjectURL(asset.url)
      files = files.filter(item => item.state !== 'done')
      groups = []
      bundleAssets = new Map()
      bundleAliases = new Map()
      bundleName = ''
      work = ''
      batchId = lastPayload = ''
      feedback.textContent = ''
      setProgress(100, '资料与图片已提交审核。')
      renderFiles()
      renderBundle()
      renderGroups()
      queued(result)
    } catch (error) {
      if (signal.aborted) return
      if (error.status === 401) unauthorized()
      else { setProgress(0, error.message || '上传失败，可以重试', true); fail(error, '提交失败，可以重试') }
      work = ''
      sync()
    }
  })

  sync()
  return { open, reset }
}

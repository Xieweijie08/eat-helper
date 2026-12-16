import { setupBatchImport } from './batch-import.js'

const $ = selector => document.querySelector(selector)
const apiBase = document.querySelector('meta[name="canteen-api-base"]')?.content || ''
const apiUrl = url => url.startsWith('/api/') ? apiBase + url : url
const presets = {
  custom: { protocol: 'openai', baseUrl: '', vision: [], moderation: [], hint: '填写服务地址，选择匹配协议；模型可自动获取或手动输入。' },
  aliyun: { protocol: 'openai', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', vision: ['qwen-vl-plus', 'qwen-vl-max', 'qwen3-vl-plus'], moderation: ['qwen-plus', 'qwen-turbo', 'qwen-vl-plus'], hint: '阿里云百炼兼容接口；视觉识别请选择支持图片输入的模型。' },
  openai: { protocol: 'openai', baseUrl: 'https://api.openai.com/v1', vision: ['gpt-4.1-mini', 'gpt-4o-mini'], moderation: ['gpt-4.1-mini', 'gpt-4o-mini'], hint: '使用 OpenAI 兼容协议；实际模型权限以账户和自动获取结果为准。' },
  anthropic: { protocol: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', vision: ['claude-sonnet-4-20250514'], moderation: ['claude-3-5-haiku-20241022', 'claude-sonnet-4-20250514'], hint: '使用 Anthropic Messages 协议与 x-api-key。' },
  gemini: { protocol: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', vision: ['gemini-2.5-flash', 'gemini-2.0-flash'], moderation: ['gemini-2.5-flash', 'gemini-2.0-flash'], hint: '使用 Gemini 原生 generateContent 协议和 Gemini API 密钥。' },
  zhipu: { protocol: 'openai', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', vision: ['glm-4v-plus', 'glm-4.5v'], moderation: ['glm-4-flash', 'glm-4.5v'], hint: '具体模型权限以智谱账户为准。' },
  volcengine: { protocol: 'openai', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', vision: [], moderation: [], hint: '方舟通常使用 ep- 开头的推理接入点 ID，请从控制台复制。' },
  siliconflow: { protocol: 'openai', baseUrl: 'https://api.siliconflow.cn/v1', vision: ['Qwen/Qwen2.5-VL-72B-Instruct', 'Pro/Qwen/Qwen2.5-VL-7B-Instruct'], moderation: ['Qwen/Qwen2.5-7B-Instruct', 'Qwen/Qwen2.5-VL-72B-Instruct'], hint: '可用模型以平台列表和账户权限为准。' },
  openrouter: { protocol: 'openai', baseUrl: 'https://openrouter.ai/api/v1', vision: ['openai/gpt-4o-mini', 'qwen/qwen2.5-vl-72b-instruct'], moderation: ['openai/gpt-4o-mini'], hint: '聚合平台模型较多，请确认输入能力与计费规则。' },
  ollama: { protocol: 'openai', baseUrl: 'http://127.0.0.1:11434/v1', vision: ['qwen2.5vl:7b', 'llava:7b'], moderation: ['qwen2.5:7b', 'qwen2.5vl:7b'], hint: '本机 Ollama 可留空密钥；请先启动服务并拉取模型。' },
  lmstudio: { protocol: 'openai', baseUrl: 'http://127.0.0.1:1234/v1', vision: [], moderation: [], hint: '在 LM Studio 加载模型并启动本地服务，再自动获取模型。' }
}
const protocolNames = { openai: 'OpenAI Chat Completions', responses: 'OpenAI Responses', anthropic: 'Anthropic Messages', gemini: 'Google Gemini' }
const serviceCopy = {
  vision: { title: '信息提取', test: '发送一张 1×1 像素测试图，不上传菜单照片。', key: '视觉服务密钥' },
  moderation: { title: '内容审核', test: '发送一句连接测试，不上传学生内容。', key: '审核服务密钥' }
}
const services = {
  vision: { state: null, busy: false },
  moderation: { state: null, busy: false }
}
let policyState = { aiAssist: true, manualReview: true, autoApprove: false }

function buildServiceForm(kind) {
  const form = $('#' + kind + '-form')
  const copy = serviceCopy[kind]
  form.innerHTML = `
    <div class="form-grid two-columns">
      <label>服务商预设<select data-field="provider">${Object.entries(presets).map(([value, item]) => `<option value="${value}">${value === 'custom' ? '自定义服务' : ({ aliyun: '阿里云百炼', openai: 'OpenAI', anthropic: 'Anthropic Claude', gemini: 'Google Gemini', zhipu: '智谱开放平台', volcengine: '火山引擎方舟', siliconflow: '硅基流动', openrouter: 'OpenRouter', ollama: 'Ollama 本机', lmstudio: 'LM Studio 本机' })[value]}</option>`).join('')}</select></label>
      <label>接口协议<select data-field="protocol">${Object.entries(protocolNames).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
    </div>
    <p class="form-meta" data-field="provider-hint"></p>
    <label>API Base URL 或完整接口地址<input data-field="baseUrl" type="url" inputmode="url" autocomplete="url" placeholder="https://服务商地址/v1" required></label>
    <p class="form-meta">线上服务必须使用 HTTPS；本机回环服务可使用 HTTP。完整接口地址会按所选协议识别。</p>
    <label>推荐模型<select data-field="recommended"><option value="">选择服务商后显示推荐模型</option></select></label>
    <div class="model-field"><label>${kind === 'vision' ? '支持图片输入的模型 ID' : '用于内容审核的模型 ID'}<input data-field="model" type="text" autocomplete="off" list="${kind}-model-options" placeholder="自动获取、选择推荐模型或手动输入" required></label><button data-action="models" class="model-fetch" type="button">自动获取模型 <span aria-hidden="true">↻</span></button></div>
    <datalist id="${kind}-model-options"></datalist><p class="form-meta" data-field="model-status" role="status">模型列表只在点击获取时请求，不会自动修改已保存配置。</p>
    <label>${copy.key}<input data-field="apiKey" type="password" autocomplete="new-password" placeholder="输入服务商密钥；本机服务可留空"></label>
    <p class="form-meta" data-field="key-hint">密钥仅保存在服务端数据目录，不会回显到网页。</p>
    <label class="resolved-endpoint">实际请求地址<code data-field="endpoint">保存配置后显示</code></label>
    <div class="settings-actions"><button class="primary" data-action="save" type="submit">保存${copy.title}配置</button><button data-action="test" type="button">测试已保存连接</button><button data-action="clear" class="danger-button" type="button">清除本机配置</button></div>
    <p class="form-meta">${copy.test}</p><p class="notice" data-field="feedback" role="status" aria-live="polite"></p>`
  return form
}
for (const kind of Object.keys(services)) buildServiceForm(kind)

function field(kind, name) { return $(`#${kind}-form [data-field="${name}"]`) }
function action(kind, name) { return $(`#${kind}-form [data-action="${name}"]`) }
function recommendedModels(kind, provider) {
  const preset = presets[provider] || presets.custom
  const models = preset[kind]
  field(kind, 'recommended').replaceChildren(new Option(models.length ? '选择推荐模型' : '暂无固定推荐，请自动获取或手动填写', ''), ...models.map(model => new Option(model, model)))
  field(kind, 'provider-hint').textContent = preset.hint
}
function setModelOptions(kind, models) {
  $('#' + kind + '-model-options').replaceChildren(...models.map(model => new Option(model, model)))
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme
  const dark = theme === 'dark'
  $('#theme-label').textContent = dark ? '日间' : '夜间'
  $('.theme-icon').textContent = dark ? '☀' : '☾'
  $('#theme-toggle').setAttribute('aria-pressed', String(dark))
  $('#theme-toggle').setAttribute('aria-label', dark ? '切换浅色模式' : '切换深色模式')
  try { localStorage.setItem('canteen-admin-theme', theme) } catch { /* Keep the selection for this page. */ }
}
let initialTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
try { initialTheme = localStorage.getItem('canteen-admin-theme') || initialTheme } catch { /* Use the system theme. */ }
applyTheme(initialTheme === 'dark' ? 'dark' : 'light')
$('#theme-toggle').addEventListener('click', event => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
  if (!document.startViewTransition || !CSS.supports('selector(::view-transition-new(root))') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    applyTheme(next)
    return
  }
  const x = event.clientX || window.innerWidth - 70
  const y = event.clientY || 34
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const transition = document.startViewTransition(() => applyTheme(next))
  transition.ready.then(() => document.documentElement.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
    { duration: 280, easing: 'cubic-bezier(.23,1,.32,1)', pseudoElement: '::view-transition-new(root)' }
  ), () => {})
})

async function request(url, data, signal) {
  const options = { signal }
  if (data instanceof FormData) Object.assign(options, { method: 'POST', body: data })
  else if (data != null) Object.assign(options, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
  const token = sessionStorage.getItem('canteen_admin_token') || ''
  if (token) options.headers = { ...options.headers, 'X-Canteen-Session': token }
  const response = await fetch(apiUrl(url), options)
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status, retryAfter: Number(response.headers.get('Retry-After')) })
  return result
}
async function loadPrivateImage(image, url) {
  const token = sessionStorage.getItem('canteen_admin_token') || ''
  const response = await fetch(apiUrl(url), { headers: token ? { 'X-Canteen-Session': token } : {} })
  if (!response.ok) throw new Error('图片加载失败')
  const blob = await response.blob()
  image.src = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
  return image.src
}

function element(tag, content, className) {
  const node = document.createElement(tag)
  if (content) node.textContent = content
  if (className) node.className = className
  return node
}
function button(label, className = '') { return element('button', label, className) }

const login = $('#login')
const dashboard = $('#dashboard')
const queue = $('#queue')
const queueMessage = $('#queue-message')
let active = 'pending'
let requestId = 0
let overviewRequest = 0

function setSignedIn(signedIn) {
  login.hidden = signedIn
  dashboard.hidden = !signedIn
  $('#logout').hidden = !signedIn
  if (!signedIn) {
    sessionStorage.removeItem('canteen_admin_token')
    overviewRequest++
    for (const kind of Object.keys(services)) services[kind].state = null
    importer.reset()
    showView('reviews')
  }
}
function showView(view) {
  for (const name of ['reviews', 'community', 'policy', 'import', 'locations', 'reports', 'settings']) {
    $('#' + name + '-view').hidden = name !== view
    $('#open-' + name).setAttribute('aria-pressed', String(name === view))
  }
  $('.admin-content').scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}
function showService(kind) {
  for (const name of Object.keys(services)) {
    $(`[data-service-panel="${name}"]`).hidden = name !== kind
    $(`[data-service-tab="${name}"]`).setAttribute('aria-pressed', String(name === kind))
  }
}
for (const kind of Object.keys(services)) $(`[data-service-tab="${kind}"]`).addEventListener('click', () => showService(kind))

function paintService(kind) {
  const service = services[kind]
  const locked = service.state?.source === 'environment'
  for (const input of $(`#${kind}-form`).querySelectorAll('input')) input.readOnly = locked
  for (const select of $(`#${kind}-form`).querySelectorAll('select')) select.disabled = locked
  action(kind, 'save').disabled = service.busy || locked
  action(kind, 'models').disabled = service.busy || locked || !field(kind, 'baseUrl').value.trim()
  action(kind, 'test').disabled = service.busy || !service.state?.configured
  action(kind, 'clear').disabled = service.busy || locked || service.state?.source !== 'local'
}
function applyService(kind, data, syncForm = true) {
  services[kind].state = data
  if (syncForm) {
    field(kind, 'baseUrl').value = data.baseUrl
    field(kind, 'model').value = data.model
    field(kind, 'apiKey').value = ''
    field(kind, 'protocol').value = data.protocol
    const provider = Object.keys(presets).find(key => key !== 'custom' && presets[key].baseUrl === data.baseUrl && presets[key].protocol === data.protocol) || 'custom'
    field(kind, 'provider').value = provider
    recommendedModels(kind, provider)
    setModelOptions(kind, [])
    field(kind, 'model-status').textContent = '模型列表只在点击获取时请求，不会自动修改已保存配置。'
    field(kind, 'apiKey').placeholder = data.hasKey ? '已保存，留空则保持原密钥' : '输入服务商密钥；本机服务可留空'
    field(kind, 'key-hint').textContent = data.source === 'environment' ? '当前由部署环境变量提供，网页只读；密钥不会回显。' : data.hasKey ? '密钥已保存。修改地址或模型时可留空沿用。' : '密钥仅保存在服务端数据目录，不会回显到网页。'
    field(kind, 'endpoint').textContent = data.endpoint || '保存配置后显示'
  }
  const badge = $('#' + kind + '-api-badge')
  badge.textContent = data.configured ? (data.source === 'environment' ? '环境变量已配置' : '服务已启用') : '尚未配置'
  badge.dataset.state = data.configured ? 'ready' : 'empty'
  const metric = kind === 'vision' ? 'api' : 'moderation'
  $('#metric-' + metric).textContent = data.configured ? '已连接配置' : '待配置'
  const modelMetric = kind === 'vision' ? $('#metric-model') : $('#metric-moderation-model')
  modelMetric.textContent = data.model || ('尚未接入' + serviceCopy[kind].title + '模型')
  paintService(kind)
}
async function loadService(kind) {
  field(kind, 'feedback').textContent = ''
  try { applyService(kind, await request('/api/admin/settings/' + kind)) }
  catch (error) {
    if (error.status === 401) setSignedIn(false)
    else field(kind, 'feedback').textContent = error.message || '无法读取 API 配置'
  }
}
async function loadOverview() {
  const turn = ++overviewRequest
  try {
    const data = await request('/api/admin/overview')
    if (turn !== overviewRequest) return
    $('#metric-pending').textContent = data.pending
    $('#metric-review-pending').textContent = data.reviewPending
    $('#metric-reports').textContent = data.reports
    $('#metric-stalls').textContent = data.stalls
    $('#metric-dishes').textContent = data.dishes + ' 道菜品'
    applyService('vision', data.vision, false)
    applyService('moderation', data.moderation, false)
  } catch (error) {
    if (turn !== overviewRequest) return
    if (error.status === 401) setSignedIn(false)
  }
}

for (const kind of Object.keys(services)) {
  const form = $('#' + kind + '-form')
  field(kind, 'provider').addEventListener('change', event => {
    const preset = presets[event.target.value] || presets.custom
    field(kind, 'baseUrl').value = preset.baseUrl
    field(kind, 'protocol').value = preset.protocol
    field(kind, 'model').value = preset[kind][0] || ''
    field(kind, 'apiKey').value = ''
    recommendedModels(kind, event.target.value)
    field(kind, 'recommended').value = preset[kind][0] || ''
    setModelOptions(kind, [])
    field(kind, 'model-status').textContent = '已应用预设，请核对协议、模型和密钥后保存。'
    paintService(kind)
  })
  field(kind, 'recommended').addEventListener('change', event => { if (event.target.value) field(kind, 'model').value = event.target.value })
  field(kind, 'baseUrl').addEventListener('input', () => paintService(kind))
  action(kind, 'models').addEventListener('click', async () => {
    const service = services[kind]
    if (service.busy) return
    service.busy = true
    field(kind, 'model-status').textContent = '正在按所选协议请求模型列表…'
    paintService(kind)
    try {
      const result = await request('/api/admin/settings/' + kind + '/models', { baseUrl: field(kind, 'baseUrl').value, protocol: field(kind, 'protocol').value, apiKey: field(kind, 'apiKey').value })
      setModelOptions(kind, result.models)
      if (!field(kind, 'model').value.trim() && result.models.length) field(kind, 'model').value = result.models[0]
      field(kind, 'model-status').textContent = result.models.length ? `已读取 ${result.models.length} 个模型，点击模型输入框可展开候选。请核对模型输入能力。` : '服务返回空模型列表，请手动填写模型 ID。'
    } catch (error) {
      if (error.status === 401) setSignedIn(false)
      else field(kind, 'model-status').textContent = (error.message || '无法获取模型') + '。仍可手动填写模型 ID。'
    } finally { service.busy = false; paintService(kind) }
  })
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const service = services[kind]
    if (service.busy) return
    service.busy = true
    field(kind, 'feedback').textContent = '正在安全保存配置…'
    paintService(kind)
    try {
      const result = await request('/api/admin/settings/' + kind, { baseUrl: field(kind, 'baseUrl').value, model: field(kind, 'model').value, protocol: field(kind, 'protocol').value, apiKey: field(kind, 'apiKey').value })
      applyService(kind, result)
      field(kind, 'feedback').textContent = '配置已保存并立即生效，无需重启后台。'
      if (kind === 'moderation') void loadPolicy()
    } catch (error) {
      if (error.status === 401) setSignedIn(false)
      else field(kind, 'feedback').textContent = error.message || '保存失败'
    } finally { service.busy = false; paintService(kind) }
  })
  action(kind, 'test').addEventListener('click', async () => {
    const service = services[kind]
    if (service.busy) return
    service.busy = true
    field(kind, 'feedback').textContent = kind === 'vision' ? '正在发送测试图，等待模型响应…' : '正在发送文本连接测试…'
    paintService(kind)
    try {
      const result = await request('/api/admin/settings/' + kind + '/test', {})
      field(kind, 'feedback').textContent = `连接成功，${protocolNames[result.protocol] || '接口'}模型「${result.model}」已返回兼容响应。`
    } catch (error) {
      if (error.status === 401) setSignedIn(false)
      else field(kind, 'feedback').textContent = error.message || '连接测试失败'
    } finally { service.busy = false; paintService(kind) }
  })
  action(kind, 'clear').addEventListener('click', async () => {
    const service = services[kind]
    if (service.busy || !window.confirm(`清除本机保存的${serviceCopy[kind].title} API 地址、模型和密钥？不会删除菜单或投稿。`)) return
    service.busy = true
    paintService(kind)
    try {
      applyService(kind, await request('/api/admin/settings/' + kind + '/clear', {}))
      field(kind, 'feedback').textContent = '本机配置已清除。'
    } catch (error) {
      if (error.status === 401) setSignedIn(false)
      else field(kind, 'feedback').textContent = error.message || '清除失败'
    } finally { service.busy = false; paintService(kind) }
  })
}

function appendAiInsight(card, item, type, refresh) {
  if (item.status !== 'pending') return
  const panel = element('section', '', 'ai-insight')
  const top = element('div', '', 'ai-insight-heading')
  top.append(element('strong', 'AI 辅助审核'))
  const decisionNames = { approve: '建议公开', review: '建议复核', reject: '建议退回' }
  if (item.aiStatus === 'running') top.append(element('span', '正在分析', 'ai-badge running'))
  else if (item.ai?.decision) top.append(element('span', decisionNames[item.ai.decision] + ' · ' + ({ low: '低风险', medium: '中风险', high: '高风险' })[item.ai.risk], 'ai-badge ' + item.ai.decision))
  else top.append(element('span', item.aiStatus === 'error' ? '分析失败' : '尚未分析', 'ai-badge'))
  panel.append(top)
  panel.append(element('p', item.aiStatus === 'running' ? '内容已安全保存在待审队列，正在等待审核模型返回。' : item.ai?.summary || '可手动运行 AI 分析；无论结果如何，人工操作入口都会保留。'))
  if (item.ai?.totalImages > item.ai?.analyzedImages) panel.append(element('p', 'AI 本次只分析了首张图片，其余关联图片必须由管理员逐张核对，不会自动发布。'))
  if (item.ai?.model) panel.append(element('small', item.ai.model + (item.ai.createdAt ? ' · ' + new Date(item.ai.createdAt).toLocaleString('zh-CN') : ''), 'details'))
  const run = button(item.aiStatus === 'error' ? '重试 AI 分析' : item.ai ? '重新分析' : '运行 AI 分析', 'ai-run')
  run.type = 'button'
  run.disabled = item.aiStatus === 'running'
  run.addEventListener('click', async () => {
    run.disabled = true
    run.textContent = '正在分析…'
    try { await request('/api/admin/moderation/run', { type, id: item.id }); await refresh('AI 分析已更新，请结合内容复审。') }
    catch (error) {
      if (error.status === 401) setSignedIn(false)
      run.textContent = error.message || '分析失败，请重试'
      run.disabled = false
    }
  })
  panel.append(run)
  card.append(panel)
}

function lazyImageDetails(label, entries, urlFor, nameFor, className = 'review-sources') {
  const details = element('details', '', className)
  let loaded = false
  details.append(element('summary', label))
  details.addEventListener('toggle', () => {
    if (!details.open || loaded) return
    loaded = true
    for (const item of entries) {
      const url = urlFor(item)
      const link = element('a'); link.target = '_blank'; link.rel = 'noopener'
      const image = element('img'); image.alt = nameFor(item); image.loading = 'lazy'
      void loadPrivateImage(image, url).then(source => { link.href = source }).catch(() => { image.alt = '图片加载失败' })
      link.append(image)
      if (className.includes('review-assets')) {
        const entry = element('div', '', 'asset-entry')
        entry.append(link, element('span', nameFor(item), 'details'))
        details.append(entry)
      } else details.append(link)
    }
  })
  return details
}

function dishPriceText(dish) {
  if (Array.isArray(dish.portions) && dish.portions.length) {
    return dish.portions.map(portion => portion.name + ' ¥' + portion.price).join(' / ')
  }
  return dish.price == null ? '价格待补' : '¥' + dish.price
}

function buildCard(item) {
  const card = element('article', '', 'review-card')
  const photo = item.kind === 'photo'
  const { stall, dishes, stallTags, dishUpdates, name, note } = item.payload
  const title = photo ? name : (stall?.name || (dishes.length === 1 ? dishes[0].name : dishes.length ? '补充 ' + dishes.length + ' 道菜' : item.targetName || '更新窗口资料'))
  const heading = element('div', '', 'review-heading')
  heading.append(element('h2', title), element('span', new Date(item.created_at).toLocaleString('zh-CN'), 'review-meta'))
  card.append(heading)
  const kind = photo ? (item.target_type === 'stall' ? '窗口照片' : '菜品照片') : (stall ? '新增窗口' : '补充窗口资料')
  card.append(element('p', [kind, stall && [stall.canteen, stall.floor, stall.number].join(' · '), stall?.tags?.join(' / ')].filter(Boolean).join(' · '), 'details'))
  if (item.target_id && !photo && title !== item.targetName) card.append(element('p', item.targetName || item.target_id, 'details'))
  if (stallTags?.length) card.append(element('p', '新增窗口标签 · ' + stallTags.join(' / '), 'details'))
  if (note) card.append(element('p', note))
  if (item.mime) {
    const image = element('img')
    void loadPrivateImage(image, '/api/admin/submissions/' + item.id + '/image').catch(() => { image.alt = '图片加载失败' })
    image.alt = (photo ? title : '随资料提交') + '的照片'
    image.loading = 'lazy'
    card.append(image)
  }
  if (item.assets?.length) {
    card.append(lazyImageDetails('ZIP 关联图片 · ' + item.assets.length + ' 张', item.assets,
      asset => apiUrl('/api/admin/submission-assets/' + asset.id), asset => asset.path, 'review-sources review-assets'))
  }
  if (item.sources?.length) {
    card.append(lazyImageDetails('识别原图 · ' + item.sources.length + ' 张', item.sources,
      source => apiUrl('/api/admin/submissions/' + item.id + '/sources/' + source.id), source => source.name))
  }
  if (dishes?.length || dishUpdates?.length) {
    const list = element('div', '', 'review-data')
    for (const dish of [...dishes, ...(dishUpdates || [])]) {
      const row = element('div', '', 'menu-row')
      const text = element('div')
      text.append(element('strong', dish.name), element('p', [dish.category, ...dish.tags].join(' · '), 'details'))
      if (dish.images?.length) text.append(element('p', '关联图片 · ' + dish.images.map(path => path.split('/').pop()).join('、'), 'details'))
      if (dish.id) text.append(element('p', '补充已有菜品', 'details'))
      row.append(text, element('strong', dishPriceText(dish), 'menu-price'))
      list.append(row)
    }
    card.append(list)
  }
  if (item.reason) card.append(element('p', item.reason, 'notice'))
  appendAiInsight(card, item, 'submission', loadQueue)
  if (item.status === 'pending') appendActions(card, item)
  return card
}
function appendActions(card, item) {
  const actions = element('div', '', 'review-actions')
  const accept = button('通过并发布', 'primary')
  const reject = button('退回')
  const note = element('textarea', '', 'review-reason')
  note.setAttribute('aria-label', '退回原因'); note.placeholder = '填写退回原因'; note.maxLength = 300; note.hidden = true
  const status = element('p', '', 'notice'); status.hidden = true; status.setAttribute('role', 'status')
  actions.append(accept, reject); card.append(note, actions, status)
  async function review(state) {
    accept.disabled = reject.disabled = true; status.hidden = true
    try {
      await request('/api/admin/submissions/' + item.id, { status: state, reason: state === 'rejected' ? note.value.trim() : '' })
      await loadQueue(state === 'approved' ? '已发布到菜单。' : '已退回投稿。')
    } catch (error) {
      if (error.status === 401) setSignedIn(false)
      status.textContent = error.message; status.hidden = false; accept.disabled = reject.disabled = false
    }
  }
  accept.addEventListener('click', () => review('approved'))
  reject.addEventListener('click', () => {
    if (note.hidden) { note.hidden = false; reject.textContent = '确认退回'; note.focus(); return }
    if (!note.value.trim()) { status.hidden = false; status.textContent = '请填写退回原因。'; note.focus(); return }
    review('rejected')
  })
}
async function loadQueue(message = '') {
  const current = ++requestId
  queueMessage.textContent = message || '正在读取投稿…'
  for (const control of document.querySelectorAll('[data-status]')) control.setAttribute('aria-pressed', String(control.dataset.status === active))
  try {
    const data = await request('/api/admin/submissions?status=' + active)
    if (current !== requestId) return
    setSignedIn(true); void loadOverview()
    for (const control of document.querySelectorAll('[data-status]')) control.querySelector('span').textContent = data.counts.find(item => item.status === control.dataset.status)?.total || 0
    queue.replaceChildren(...(data.items.length ? data.items.map(buildCard) : [element('p', '这里还没有投稿。', 'empty')]))
    queueMessage.textContent = message
  } catch (error) {
    if (current !== requestId) return
    if (error.status === 401) setSignedIn(false)
    else queueMessage.textContent = error.message
  }
}

let locations = []
let locationRequest = 0

function renderLocations() {
  const root = $('#location-list')
  root.replaceChildren(...locations.map((canteen, canteenIndex) => {
    const card = element('section', '', 'location-card')
    const heading = element('div', '', 'location-heading')
    heading.append(element('strong', '食堂 ' + (canteenIndex + 1)))
    const removeCanteen = button('删除食堂', 'danger-button')
    removeCanteen.type = 'button'
    removeCanteen.addEventListener('click', () => {
      locations = locations.filter(item => item.id !== canteen.id)
      renderLocations()
    })
    heading.append(removeCanteen)
    const nameLabel = element('label', '', 'import-field')
    const nameInput = element('input')
    nameInput.value = canteen.name
    nameInput.maxLength = 32
    nameInput.placeholder = '食堂名称'
    nameInput.addEventListener('input', () => { canteen.name = nameInput.value })
    nameLabel.append(element('span', '食堂名称'), nameInput)
    const floors = element('div', '', 'location-floors')
    for (const [floorIndex, floor] of canteen.floors.entries()) {
      const row = element('div', '', 'location-floor')
      const label = element('label', '', 'import-field')
      const input = element('input')
      input.value = floor.name
      input.maxLength = 16
      input.placeholder = '楼层名称，如一楼'
      input.setAttribute('aria-label', '食堂 ' + (canteenIndex + 1) + ' 的第 ' + (floorIndex + 1) + ' 个楼层')
      input.addEventListener('input', () => { floor.name = input.value })
      label.append(element('span', '楼层 ' + (floorIndex + 1)), input)
      const removeFloor = button('删除', 'import-small')
      removeFloor.type = 'button'
      removeFloor.addEventListener('click', () => {
        canteen.floors = canteen.floors.filter(item => item.id !== floor.id)
        renderLocations()
      })
      row.append(label, removeFloor)
      floors.append(row)
    }
    const addFloor = button('＋ 添加楼层', 'import-small')
    addFloor.type = 'button'
    addFloor.disabled = canteen.floors.length >= 30
    addFloor.addEventListener('click', () => {
      canteen.floors.push({ id: crypto.randomUUID(), name: '' })
      renderLocations()
    })
    card.append(heading, nameLabel, floors, addFloor)
    return card
  }))
  if (!locations.length) root.append(element('p', '尚未配置食堂，请点击下方按钮添加。', 'empty'))
}

async function loadLocations(message = '') {
  const turn = ++locationRequest
  $('#location-feedback').textContent = message || '正在读取食堂与楼层…'
  try {
    const result = await request('/api/admin/locations')
    if (turn !== locationRequest) return
    locations = result.canteens
    renderLocations()
    $('#location-feedback').textContent = message
  } catch (error) {
    if (turn !== locationRequest) return
    if (error.status === 401) setSignedIn(false)
    else $('#location-feedback').textContent = error.message || '无法读取食堂与楼层'
  }
}

$('#add-location').addEventListener('click', () => {
  locations.push({ id: crypto.randomUUID(), name: '', floors: [] })
  renderLocations()
  $('#location-list').lastElementChild?.querySelector('input')?.focus()
})
$('#refresh-locations').addEventListener('click', () => void loadLocations())
$('#locations-form').addEventListener('submit', async event => {
  event.preventDefault()
  const submit = event.currentTarget.querySelector('button[type="submit"]')
  submit.disabled = true
  $('#location-feedback').textContent = '正在保存并同步窗口位置…'
  try {
    const result = await request('/api/admin/locations', { canteens: locations })
    locations = result.canteens
    renderLocations()
    $('#location-feedback').textContent = '食堂与楼层已保存，导入页的位置选项已更新。'
    void importer.open()
  } catch (error) {
    if (error.status === 401) setSignedIn(false)
    else $('#location-feedback').textContent = error.message || '保存失败'
  } finally { submit.disabled = false }
})

const importer = setupBatchImport({ request, unauthorized: () => setSignedIn(false), queued(result) {
  active = 'pending'; showView('reviews')
  void loadQueue('已送审 ' + result.queued + ' 个窗口分组、' + result.dishes + ' 道新菜。' + (result.updatedDishes ? '补充 ' + result.updatedDishes + ' 道已有菜品。' : '') + (result.taggedWindows ? '补充 ' + result.taggedWindows + ' 个窗口的标签。' : '') + (result.skipped ? '已跳过 ' + result.skipped + ' 道已发布菜品。' : ''))
} })
function openSettings(kind = 'vision') { showView('settings'); showService(kind); void loadService('vision'); void loadService('moderation') }
$('#open-reviews').addEventListener('click', () => { showView('reviews'); void loadQueue() })
$('#open-community').addEventListener('click', () => { showView('community'); void loadCommunity() })
$('#open-policy').addEventListener('click', () => { showView('policy'); void loadPolicy() })
$('#open-import').addEventListener('click', () => { showView('import'); void importer.open() })
$('#open-locations').addEventListener('click', () => { showView('locations'); void loadLocations() })
$('#open-locations-from-import').addEventListener('click', () => { showView('locations'); void loadLocations() })
$('#open-settings').addEventListener('click', () => openSettings())
$('#open-api-from-import').addEventListener('click', () => openSettings('vision'))

function paintPolicy() {
  $('#policy-ai').checked = policyState.aiAssist
  $('#policy-manual').checked = policyState.manualReview
  $('#policy-auto').checked = policyState.autoApprove
  $('#policy-auto').disabled = policyState.manualReview
  $('#policy-api-hint').textContent = policyState.reviewerConfigured ? '审核 API 已配置' : '审核 API 尚未配置，内容仍会正常进入人工队列'
}
async function loadPolicy() {
  try { policyState = await request('/api/admin/settings/policy'); paintPolicy() }
  catch (error) { if (error.status === 401) setSignedIn(false); else $('#policy-feedback').textContent = error.message }
}
$('#policy-manual').addEventListener('change', event => {
  policyState.manualReview = event.target.checked
  policyState.autoApprove = !policyState.manualReview
  if (!policyState.manualReview) policyState.aiAssist = true
  paintPolicy()
})
$('#policy-auto').addEventListener('change', event => { policyState.autoApprove = event.target.checked; paintPolicy() })
$('#policy-ai').addEventListener('change', event => {
  policyState.aiAssist = event.target.checked
  if (!policyState.aiAssist && !policyState.manualReview) { policyState.manualReview = true; policyState.autoApprove = false }
  paintPolicy()
})
$('#policy-form').addEventListener('submit', async event => {
  event.preventDefault()
  const submit = event.currentTarget.querySelector('button[type="submit"]')
  submit.disabled = true
  try {
    policyState = await request('/api/admin/settings/policy', { aiAssist: policyState.aiAssist, manualReview: policyState.manualReview, autoApprove: policyState.autoApprove })
    paintPolicy()
    $('#policy-feedback').textContent = '审核策略已保存，将应用于后续 AI 审核。'
  } catch (error) { $('#policy-feedback').textContent = error.message || '策略保存失败' }
  finally { submit.disabled = false }
})

let communityState = 'pending'
let communityRequest = 0
function communityCard(item) {
  const card = element('article', '', 'review-card')
  const heading = element('div', '', 'review-heading')
  heading.append(element('h2', item.stall), element('span', new Date(item.updated_at).toLocaleString('zh-CN'), 'review-meta'))
  card.append(heading)
  card.append(element('p', (item.type === 'reply' ? '评价回复' : '窗口评价') + ' · ' + item.name + (item.rating ? ' · ' + '★'.repeat(item.rating) + '☆'.repeat(5 - item.rating) : ''), 'details'))
  if (item.text) card.append(element('p', item.text, 'community-review-text'))
  else card.append(element('p', '仅评分，未填写文字', 'details'))
  if (item.reason) card.append(element('p', '退回原因：' + item.reason, 'notice'))
  appendAiInsight(card, item, item.type, loadCommunity)
  if (communityState !== 'pending') return card
  const note = element('textarea', '', 'review-reason')
  note.setAttribute('aria-label', '退回原因'); note.placeholder = '填写退回原因，作者会看到此说明'; note.maxLength = 300; note.hidden = true
  const actions = element('div', '', 'review-actions')
  const accept = button('通过并公开', 'primary'); const reject = button('退回内容')
  actions.append(accept, reject); card.append(note, actions)
  async function resolve(status) {
    accept.disabled = reject.disabled = true
    try {
      await request('/api/admin/review-moderation/' + item.id, { status, type: item.type, reason: status === 'rejected' ? note.value.trim() : '' })
      await loadCommunity(status === 'approved' ? '内容已通过并公开。' : '内容已退回，仅作者可见。')
    } catch (error) {
      if (error.status === 401) setSignedIn(false)
      else $('#community-message').textContent = error.message || '审核失败，请重试'
      accept.disabled = reject.disabled = false
    }
  }
  accept.addEventListener('click', () => void resolve('approved'))
  reject.addEventListener('click', () => {
    if (note.hidden) { note.hidden = false; reject.textContent = '确认退回'; note.focus(); return }
    if (!note.value.trim()) { $('#community-message').textContent = '退回内容时请填写原因。'; note.focus(); return }
    void resolve('rejected')
  })
  return card
}
async function loadCommunity(message = '') {
  const turn = ++communityRequest
  $('#community-message').textContent = message || '正在读取评价与回复…'
  for (const control of document.querySelectorAll('[data-community-state]')) control.setAttribute('aria-pressed', String(control.dataset.communityState === communityState))
  try {
    const data = await request('/api/admin/review-moderation?status=' + communityState)
    if (turn !== communityRequest) return
    for (const status of ['pending', 'approved', 'rejected']) $('#community-' + status + '-count').textContent = data.counts.find(row => row.status === status)?.total || 0
    $('#community-queue').replaceChildren(...(data.items.length ? data.items.map(communityCard) : [element('p', '这个状态下还没有内容。', 'empty')]))
    $('#community-message').textContent = message
    void loadOverview()
  } catch (error) {
    if (turn !== communityRequest) return
    if (error.status === 401) setSignedIn(false)
    else $('#community-message').textContent = error.message || '无法读取审核队列'
  }
}
$('#refresh-community').addEventListener('click', () => void loadCommunity())
for (const control of document.querySelectorAll('[data-community-state]')) control.addEventListener('click', () => { communityState = control.dataset.communityState; $('#community-queue').replaceChildren(); void loadCommunity() })

let reportState = 'pending'
let reportRequest = 0
const reportMessage = $('#report-message')
function reportCard(item) {
  const card = element('article', '', 'review-card')
  const heading = element('div', '', 'review-heading')
  heading.append(element('h2', item.stall || '窗口'), element('span', new Date(item.date).toLocaleString('zh-CN'), 'review-meta'))
  card.append(heading, element('p', [item.author, item.rating && '★ ' + item.rating].filter(Boolean).join(' · '), 'details'))
  if (item.review) card.append(element('p', item.review))
  card.append(element('p', '举报原因　' + item.reason, 'form-meta'))
  if (item.hidden) card.append(element('p', '评价已隐藏', 'details'))
  if (reportState !== 'pending') return card
  const actions = element('div', '', 'review-actions')
  const ignore = button('忽略举报'); const hide = button('隐藏评价', 'primary')
  async function resolve(action) {
    ignore.disabled = hide.disabled = true
    try { await request('/api/admin/review-reports/' + item.id, { action }); await loadReports(action === 'hide' ? '已隐藏评价。' : '已处理举报。') }
    catch (error) { if (error.status === 401) setSignedIn(false); else reportMessage.textContent = error.message || '处理失败，请重试' }
    finally { ignore.disabled = hide.disabled = false }
  }
  ignore.addEventListener('click', () => void resolve('dismiss'))
  hide.addEventListener('click', () => { if (hide.textContent === '隐藏评价') { hide.textContent = '确认隐藏'; return }; void resolve('hide') })
  actions.append(ignore, hide); card.append(actions)
  return card
}
async function loadReports(message = '') {
  const turn = ++reportRequest
  reportMessage.textContent = '正在读取举报…'
  for (const control of document.querySelectorAll('[data-report-state]')) control.setAttribute('aria-pressed', String(control.dataset.reportState === reportState))
  try {
    const data = await request('/api/admin/review-reports?state=' + reportState)
    if (turn !== reportRequest) return
    $('#report-count').textContent = data.count
    $('#report-queue').replaceChildren(...(data.items.length ? data.items.map(reportCard) : [element('p', '这里还没有举报。', 'empty')]))
    reportMessage.textContent = message; void loadOverview()
  } catch (error) {
    if (turn !== reportRequest) return
    if (error.status === 401) setSignedIn(false)
    else reportMessage.textContent = error.message || '无法读取举报'
  }
}
$('#open-reports').addEventListener('click', () => { showView('reports'); void loadReports() })
$('#refresh-reports').addEventListener('click', () => void loadReports())
for (const control of document.querySelectorAll('[data-report-state]')) control.addEventListener('click', () => { reportState = control.dataset.reportState; $('#report-queue').replaceChildren(); void loadReports() })

$('#login-form').addEventListener('submit', async event => {
  event.preventDefault()
  const submit = event.currentTarget.querySelector('button'); const feedback = $('#login-status')
  submit.disabled = true; feedback.textContent = ''
  try {
    const result = await request('/api/admin/login', { key: $('#key').value })
    if (result.token) sessionStorage.setItem('canteen_admin_token', result.token)
    else sessionStorage.removeItem('canteen_admin_token')
    $('#key').value = ''
    await loadQueue()
  }
  catch (error) { feedback.textContent = error.message }
  finally { submit.disabled = false }
})
$('#logout').addEventListener('click', async () => {
  try { await request('/api/admin/logout', {}) }
  catch (error) { queueMessage.textContent = error.message }
  finally { sessionStorage.removeItem('canteen_admin_token'); requestId++; setSignedIn(false); queue.replaceChildren() }
})
$('#refresh').addEventListener('click', () => loadQueue())
for (const control of document.querySelectorAll('[data-status]')) control.addEventListener('click', () => { active = control.dataset.status; queue.replaceChildren(); loadQueue() })
loadQueue()

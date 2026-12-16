const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : ''
export const aiProtocols = ['openai', 'responses', 'anthropic', 'gemini']

export function aiError(message, status = 502) {
  return Object.assign(new Error(message), { status })
}

export function parseAiConnection(input) {
  const baseUrl = clean(input.baseUrl, 1000)
  const key = clean(input.key, 500)
  const protocol = aiProtocols.includes(input.protocol) ? input.protocol : 'openai'
  if (!baseUrl) throw aiError('请填写 API 地址', 400)
  let url
  try { url = new URL(baseUrl) } catch { throw aiError('API 地址不是有效网址', 400) }
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) {
    throw aiError('API 地址必须使用 HTTPS；仅本机调试允许 HTTP', 400)
  }
  if (url.username || url.password || url.search || url.hash) {
    throw aiError('API 地址不能包含账号、密码、查询参数或片段', 400)
  }
  if (!loopback && !key) throw aiError('远程服务需要 API 密钥；本机服务可留空', 400)
  return { url, key, baseUrl, protocol }
}

export function parseAiConfig(input) {
  const config = parseAiConnection(input)
  const model = clean(input.model, 160)
  if (!model) throw aiError('请选择或填写模型 ID', 400)
  const route = config.url.pathname.replace(/\/+$/, '')
  if (config.protocol === 'openai') config.url.pathname = route.endsWith('/chat/completions') ? route : route + '/chat/completions'
  if (config.protocol === 'responses') config.url.pathname = route.endsWith('/responses') ? route : route + '/responses'
  if (config.protocol === 'anthropic') config.url.pathname = route.endsWith('/messages') ? route : route + '/messages'
  if (config.protocol === 'gemini') config.url.pathname = route.replace(/\/models\/[^/]+:generateContent$/, '') + '/models/' + encodeURIComponent(model) + ':generateContent'
  return { ...config, model }
}

function headers(config) {
  if (config.protocol === 'anthropic') return { 'x-api-key': config.key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' }
  if (config.protocol === 'gemini') return { ...(config.key ? { 'x-goog-api-key': config.key } : {}), 'Content-Type': 'application/json' }
  return { ...(config.key ? { Authorization: 'Bearer ' + config.key } : {}), 'Content-Type': 'application/json' }
}

function endpoint(config, suffix) {
  const url = new URL(config.url)
  const route = url.pathname.replace(/\/(?:chat\/completions|responses|messages|models\/[^/]+:generateContent)$/, '')
  url.pathname = route + suffix
  return url
}

function modelRequest(config, prompt, images) {
  if (config.protocol === 'anthropic') {
    return {
      model: config.model, max_tokens: 4096,
      messages: [{ role: 'user', content: [
        ...images.map(image => ({ type: 'image', source: { type: 'base64', media_type: image.mime, data: image.bytes.toString('base64') } })),
        { type: 'text', text: prompt }
      ] }]
    }
  }
  if (config.protocol === 'gemini') {
    return { contents: [{ role: 'user', parts: [
      { text: prompt }, ...images.map(image => ({ inline_data: { mime_type: image.mime, data: image.bytes.toString('base64') } }))
    ] }], generationConfig: { maxOutputTokens: 4096 } }
  }
  if (config.protocol === 'responses') {
    return { model: config.model, input: [{ role: 'user', content: [
      { type: 'input_text', text: prompt },
      ...images.map(image => ({ type: 'input_image', image_url: 'data:' + image.mime + ';base64,' + image.bytes.toString('base64') }))
    ] }] }
  }
  return { model: config.model, messages: [{ role: 'user', content: [
    { type: 'text', text: prompt },
    ...images.map(image => ({ type: 'image_url', image_url: { url: 'data:' + image.mime + ';base64,' + image.bytes.toString('base64') } }))
  ] }] }
}

function responseText(protocol, data) {
  if (protocol === 'anthropic') return data?.content?.filter(part => part?.type === 'text').map(part => part.text).join('') || ''
  if (protocol === 'gemini') return data?.candidates?.[0]?.content?.parts?.map(part => part?.text || '').join('') || ''
  if (protocol === 'responses') return data?.output_text || data?.output?.flatMap(item => item?.content || []).map(part => part?.text || '').join('') || ''
  const content = data?.choices?.[0]?.message?.content
  return Array.isArray(content) ? content.map(part => part?.text || '').join('') : content || ''
}

async function fetchJson(url, options, timeout) {
  let response
  try {
    response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(timeout) })
    if (!response.ok) await response.body?.cancel()
    else {
      const text = await response.text()
      if (text.length > 4 * 1024 * 1024) throw aiError('API 返回内容过大，请检查服务配置')
      try { return JSON.parse(text) } catch { throw aiError('API 返回的不是有效 JSON，请检查服务地址') }
    }
  } catch (error) {
    if (error.status) throw error
    if (error.name === 'TimeoutError' || error.name === 'AbortError') throw aiError('API 连接超时，请稍后重试', 504)
    throw aiError('无法连接 API，请检查服务地址或网络')
  }
  if (response.status === 401 || response.status === 403) throw aiError('API 拒绝访问，请检查密钥与模型权限')
  if (response.status === 429) {
    const header = response.headers.get('Retry-After')
    const seconds = header && /^\d+$/.test(header) ? Number(header) : Math.ceil((Date.parse(header) - Date.now()) / 1000)
    throw Object.assign(aiError('API 请求受限，请稍后重试', 429), { retryAfter: Number.isFinite(seconds) ? Math.max(1, seconds) : 3 })
  }
  throw aiError('API 返回 ' + response.status + '，请检查协议、模型权限和输入能力')
}

export async function fetchAiModels(config) {
  const url = endpoint(config, '/models')
  if (config.protocol === 'gemini') url.searchParams.set('pageSize', '1000')
  const data = await fetchJson(url, { headers: headers(config) }, 20000)
  let models
  if (config.protocol === 'gemini') {
    models = (Array.isArray(data?.models) ? data.models : []).filter(item => item?.supportedGenerationMethods?.includes('generateContent'))
      .map(item => clean(item?.name, 160).replace(/^models\//, ''))
  } else {
    if (!Array.isArray(data?.data)) throw aiError('模型接口不兼容 /models 格式，请手动填写模型 ID')
    models = data.data.map(item => clean(item?.id, 160))
  }
  models = [...new Set(models.filter(Boolean))].sort((a, b) => a.localeCompare(b))
  return { models: models.slice(0, 500), total: models.length }
}

export async function requestAiText(config, prompt, images = [], timeout = 55000) {
  const data = await fetchJson(config.url, { method: 'POST', headers: headers(config), body: JSON.stringify(modelRequest(config, prompt, images)) }, timeout)
  if (data?.choices?.[0]?.finish_reason === 'length' || data?.stop_reason === 'max_tokens') throw aiError('模型输出被截断，请减少内容后重试')
  const text = responseText(config.protocol, data)
  if (!text) throw aiError('API 已响应，但没有返回可读取的文本，请检查协议是否匹配')
  return text
}

export async function testAiConnection(config, withImage = false) {
  const images = withImage ? [{ mime: 'image/png', bytes: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64') }] : []
  await requestAiText(config, '这是 API 连接测试。请只回复“连接成功”。', images, 25000)
  return { ok: true, model: config.model, protocol: config.protocol }
}

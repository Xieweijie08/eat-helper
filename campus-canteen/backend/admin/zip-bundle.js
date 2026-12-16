import { strFromU8, unzipSync } from './fflate.js'
import { detectImageMime, validateImageBytes } from './image-validation.mjs'

const imageTypes = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif'
}
const maxImageBytes = 5 * 1024 * 1024
const maxJsonBytes = 8 * 1024 * 1024
const maxTotalBytes = 200 * 1024 * 1024

export function normalizeAssetPath(value) {
  return typeof value === 'string' ? value.trim().replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+/g, '/') : ''
}

function validateCentralDirectory(buffer) {
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  let end = -1
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset--) {
    if (view.getUint32(offset, true) === 0x06054b50
      && offset + 22 + view.getUint16(offset + 20, true) <= bytes.length
      && view.getUint32(offset + 16, true) + view.getUint32(offset + 12, true) <= offset) {
      end = offset
      break
    }
  }
  if (end < 0) throw new Error('无法读取 ZIP，请使用标准 ZIP 压缩格式')
  if (view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) throw new Error('不支持多分卷 ZIP')
  const count = view.getUint16(end + 10, true)
  const size = view.getUint32(end + 12, true)
  const start = view.getUint32(end + 16, true)
  if (count === 0xffff || start === 0xffffffff || start + size > end) throw new Error('不支持此 ZIP 格式，请重新压缩')
  const decoder = new TextDecoder('utf-8')
  const paths = new Set()
  let offset = start
  for (let index = 0; index < count; index++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) throw new Error('ZIP 目录损坏，请重新压缩')
    const nameLength = view.getUint16(offset + 28, true)
    const extraLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    const next = offset + 46 + nameLength + extraLength + commentLength
    if (next > start + size) throw new Error('ZIP 目录损坏，请重新压缩')
    const path = normalizeAssetPath(decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength)))
    if (path && paths.has(path)) throw new Error('ZIP 包含重复路径：' + path)
    if (path) paths.add(path)
    offset = next
  }
}

export function isSupportedImagePath(value) {
  const extension = normalizeAssetPath(value).split('.').pop().toLowerCase()
  return Boolean(imageTypes[extension])
}

async function validateImage(data, path) {
  const detected = detectImageMime(data)
  if (!detected) throw new Error(path + ' 不是支持的图片格式')
  try { validateImageBytes(data, detected) } catch (error) { throw new Error(path + ' ' + error.message) }
  if (typeof createImageBitmap !== 'function') return detected
  let bitmap
  try {
    bitmap = await createImageBitmap(new Blob([data], { type: detected }))
  } catch {
    throw new Error(path + ' 无法完整解码，请重新导出图片')
  }
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width > 12000 || bitmap.height > 12000 || bitmap.width * bitmap.height > 40000000) {
      throw new Error(path + ' 图片尺寸无效或过大')
    }
  } finally {
    bitmap.close()
  }
  return detected
}

export async function readImageFile(file, onProgress = () => {}) {
  if (!isSupportedImagePath(file.name)) throw new Error('不是支持的图片格式')
  if (!file.size || file.size > maxImageBytes) throw new Error('图片须在 5 MB 以内')
  onProgress(0)
  const buffer = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onprogress = event => onProgress(event.loaded / event.total * 100)
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error || new Error('无法读取图片'))
    reader.readAsArrayBuffer(file)
  })
  const data = new Uint8Array(buffer)
  const path = normalizeAssetPath(file.name)
  const mime = await validateImage(data, path)
  return { path, data, mime }
}

export async function readImageBundle(file, onProgress = () => {}) {
  if (file.size > 100 * 1024 * 1024) throw new Error('ZIP 不能超过 100 MB')
  onProgress(0)
  const buffer = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onprogress = event => onProgress(event.loaded / event.total * 100)
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error || new Error('无法读取 ZIP'))
    reader.readAsArrayBuffer(file)
  })
  validateCentralDirectory(buffer)
  let count = 0
  let documentCount = 0
  let total = 0
  const seenPaths = new Set()
  let entries
  try {
    entries = unzipSync(new Uint8Array(buffer), {
      filter(entry) {
        const path = normalizeAssetPath(entry.name)
        if (!path || path.endsWith('/') || path.startsWith('__MACOSX/')) return false
        if (path.startsWith('/') || /^[a-z]:\//i.test(path) || path.split('/').includes('..')) throw new Error('ZIP 包含不安全的文件路径')
        const extension = path.split('.').pop().toLowerCase()
        if (!imageTypes[extension] && extension !== 'json') return false
        if (seenPaths.has(path)) throw new Error('ZIP 包含重复路径：' + path)
        seenPaths.add(path)
        if (++count > 201) throw new Error('ZIP 最多包含 200 张图片和 1 个 JSON')
        if (extension === 'json' && ++documentCount > 1) throw new Error('ZIP 最多包含 1 个 JSON 文件')
        if (entry.originalSize > (extension === 'json' ? maxJsonBytes : maxImageBytes)) throw new Error(path + ' 超过单文件大小限制')
        total += entry.originalSize
        if (total > maxTotalBytes) throw new Error('ZIP 解压后不能超过 200 MB')
        return true
      }
    })
  } catch (error) {
    throw new Error(error.message?.startsWith('ZIP') || error.message?.includes('超过') || error.message?.includes('路径')
      ? error.message : '无法读取 ZIP，请使用标准 ZIP 压缩格式')
  }

  let paths = Object.keys(entries).map(normalizeAssetPath)
  const parts = paths.filter(path => !path.endsWith('/')).map(path => path.split('/'))
  const root = parts.length > 1 && parts.every(item => item.length > 1 && item[0] === parts[0][0]) ? parts[0][0] + '/' : ''
  const assets = new Map()
  const aliases = new Map()
  const documents = []
  let actualTotal = 0
  for (const [name, data] of Object.entries(entries)) {
    actualTotal += data.byteLength
    if (actualTotal > maxTotalBytes) throw new Error('ZIP 实际解压后不能超过 200 MB')
    const original = normalizeAssetPath(name)
    const path = root && original.startsWith(root) ? original.slice(root.length) : original
    const extension = path.split('.').pop().toLowerCase()
    if (extension === 'json') {
      if (data.byteLength > maxJsonBytes) throw new Error(path + ' 超过单文件大小限制')
      documents.push({ path, text: strFromU8(data) })
      continue
    }
    if (data.byteLength > maxImageBytes) throw new Error(path + ' 超过单文件大小限制')
    if (assets.has(path)) throw new Error('ZIP 规范化后存在重复路径：' + path)
    const mime = await validateImage(data, path)
    if (root && original !== path) aliases.set(original, path)
    assets.set(path, { path, data, mime })
  }
  if (!assets.size) throw new Error('ZIP 中没有可用的 JPG、JPEG、PNG、WebP、GIF、BMP 或 AVIF 图片')
  return { assets, aliases, documents }
}

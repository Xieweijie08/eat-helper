const maxDimension = 12000
const maxPixels = 40_000_000

function u16(bytes, offset) {
  if (offset + 2 > bytes.length) throw new Error('图片数据不完整')
  return bytes[offset] * 256 + bytes[offset + 1]
}

function u32(bytes, offset) {
  if (offset + 4 > bytes.length) throw new Error('图片数据不完整')
  return (bytes[offset] * 0x1000000) + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3]
}

function u32le(bytes, offset) {
  if (offset + 4 > bytes.length) throw new Error('图片数据不完整')
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0
}

function u24le(bytes, offset) {
  if (offset + 3 > bytes.length) throw new Error('图片数据不完整')
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16)
}

function dimensions(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > maxDimension || height > maxDimension || width * height > maxPixels) {
    throw new Error('图片尺寸无效或过大')
  }
}

const crcTable = Array.from({ length: 256 }, (_, value) => {
  let crc = value
  for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  return crc >>> 0
})

function crc32(bytes, start, end) {
  let crc = 0xffffffff
  for (let index = start; index < end; index++) crc = crcTable[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function validateJpeg(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    throw new Error('JPEG 图片数据不完整')
  }
  let offset = 2
  let width = 0
  let height = 0
  let scanOffset = -1
  while (offset < bytes.length) {
    while (offset < bytes.length && bytes[offset] === 0xff) offset++
    if (offset >= bytes.length) break
    const marker = bytes[offset++]
    if (marker === 0xd9) break
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
    const lengthOffset = offset
    const length = u16(bytes, lengthOffset)
    if (length < 2 || lengthOffset + length > bytes.length) throw new Error('JPEG 图片数据不完整')
    const dataOffset = lengthOffset + 2
    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
      height = u16(bytes, dataOffset + 1)
      width = u16(bytes, dataOffset + 3)
    }
    offset = lengthOffset + length
    if (marker === 0xda) {
      scanOffset = offset
      break
    }
  }
  if (scanOffset < 0) throw new Error('JPEG 图片数据不完整')
  let end = scanOffset
  while (end + 1 < bytes.length && !(bytes[end] === 0xff && bytes[end + 1] === 0xd9)) end++
  if (end + 1 >= bytes.length) throw new Error('JPEG 图片数据不完整')
  dimensions(width, height)
}

function validatePng(bytes) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  if (bytes.length < 45 || signature.some((value, index) => bytes[index] !== value)) throw new Error('PNG 图片数据不完整')
  let offset = 8
  let width = 0
  let height = 0
  let ended = false
  while (offset + 12 <= bytes.length) {
    const length = u32(bytes, offset)
    if (length > bytes.length - offset - 12) throw new Error('PNG 图片数据不完整')
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
    const dataOffset = offset + 8
    const crcOffset = dataOffset + length
    if (crc32(bytes, offset + 4, crcOffset) !== u32(bytes, crcOffset)) throw new Error('PNG 图片校验失败')
    if (offset === 8) {
      if (type !== 'IHDR' || length !== 13) throw new Error('PNG 图片格式无效')
      width = u32(bytes, dataOffset)
      height = u32(bytes, dataOffset + 4)
    }
    offset = crcOffset + 4
    if (type === 'IEND') {
      if (length !== 0) throw new Error('PNG 图片格式无效')
      ended = true
      break
    }
  }
  if (!ended) throw new Error('PNG 图片数据不完整')
  dimensions(width, height)
}

function validateWebp(bytes) {
  if (bytes.length < 20 || String.fromCharCode(...bytes.subarray(0, 4)) !== 'RIFF' || String.fromCharCode(...bytes.subarray(8, 12)) !== 'WEBP') {
    throw new Error('WebP 图片数据不完整')
  }
  const declared = u32le(bytes, 4) + 8
  if (declared < 20 || declared > bytes.length) throw new Error('WebP 图片数据不完整')
  let offset = 12
  let width = 0
  let height = 0
  while (offset + 8 <= declared) {
    const type = String.fromCharCode(...bytes.subarray(offset, offset + 4))
    const length = u32le(bytes, offset + 4)
    const dataOffset = offset + 8
    if (dataOffset + length > declared) throw new Error('WebP 图片数据不完整')
    if (type === 'VP8X' && length >= 10) {
      width = 1 + u24le(bytes, dataOffset + 4)
      height = 1 + u24le(bytes, dataOffset + 7)
    } else if (type === 'VP8 ' && length >= 10 && bytes[dataOffset + 3] === 0x9d && bytes[dataOffset + 4] === 0x01 && bytes[dataOffset + 5] === 0x2a) {
      width = u16le(bytes, dataOffset + 6) & 0x3fff
      height = u16le(bytes, dataOffset + 8) & 0x3fff
    } else if (type === 'VP8L' && length >= 5 && bytes[dataOffset] === 0x2f) {
      const bits = u32le(bytes, dataOffset + 1)
      width = (bits & 0x3fff) + 1
      height = ((bits >>> 14) & 0x3fff) + 1
    }
    offset = dataOffset + length + (length & 1)
  }
  dimensions(width, height)
}

function validateGif(bytes) {
  const signature = bytes.length >= 13 && String.fromCharCode(...bytes.subarray(0, 6))
  if (!signature || !['GIF87a', 'GIF89a'].includes(signature) || bytes[bytes.length - 1] !== 0x3b) throw new Error('GIF 图片数据不完整')
  dimensions(u16le(bytes, 6), u16le(bytes, 8))
}

function validateBmp(bytes) {
  if (bytes.length < 26 || String.fromCharCode(...bytes.subarray(0, 2)) !== 'BM') throw new Error('BMP 图片数据不完整')
  const header = u32le(bytes, 14)
  let width
  let height
  if (header === 12) {
    width = u16le(bytes, 18)
    height = u16le(bytes, 20)
  } else if (header >= 40 && bytes.length >= 54) {
    width = bytes[18] | (bytes[19] << 8) | (bytes[20] << 16) | (bytes[21] << 24)
    height = bytes[22] | (bytes[23] << 8) | (bytes[24] << 16) | (bytes[25] << 24)
  } else throw new Error('BMP 图片格式无效')
  dimensions(Math.abs(width), Math.abs(height))
}

function avifBrands(bytes) {
  const size = u32(bytes, 0)
  if (size < 16 || size > bytes.length) throw new Error('AVIF 图片数据不完整')
  const brands = []
  for (let offset = 8; offset + 4 <= size; offset += 4) brands.push(String.fromCharCode(...bytes.subarray(offset, offset + 4)))
  return brands
}

function avifDimensions(bytes, start, end, depth = 0) {
  let offset = start
  while (offset + 8 <= end) {
    const size = u32(bytes, offset)
    if (size === 1) throw new Error('AVIF 图片格式无效')
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
    const boxEnd = size === 0 ? end : offset + size
    if (boxEnd < offset + 8 || boxEnd > end) throw new Error('AVIF 图片数据不完整')
    if (type === 'ispe' && size >= 20) return [u32(bytes, offset + 12), u32(bytes, offset + 16)]
    if (depth < 8 && (type === 'iprp' || type === 'ipco')) {
      const found = avifDimensions(bytes, offset + 8, boxEnd, depth + 1)
      if (found) return found
    } else if (depth < 8 && type === 'meta') {
      const found = avifDimensions(bytes, offset + 12, boxEnd, depth + 1)
      if (found) return found
    }
    offset = boxEnd
  }
  return null
}

function validateAvif(bytes) {
  if (bytes.length < 16 || String.fromCharCode(...bytes.subarray(4, 8)) !== 'ftyp') throw new Error('AVIF 图片数据不完整')
  if (!avifBrands(bytes).some(brand => brand === 'avif' || brand === 'avis')) throw new Error('AVIF 图片格式无效')
  const size = avifDimensions(bytes, 0, bytes.length)
  if (!size) throw new Error('AVIF 图片格式无效')
  dimensions(...size)
}

function u16le(bytes, offset) {
  if (offset + 2 > bytes.length) throw new Error('图片数据不完整')
  return bytes[offset] | (bytes[offset + 1] << 8)
}

export function validateImageBytes(bytes, mime) {
  if (mime === 'image/jpeg') validateJpeg(bytes)
  else if (mime === 'image/png') validatePng(bytes)
  else if (mime === 'image/webp') validateWebp(bytes)
  else if (mime === 'image/gif') validateGif(bytes)
  else if (mime === 'image/bmp') validateBmp(bytes)
  else if (mime === 'image/avif') validateAvif(bytes)
  else throw new Error('不支持的图片格式')
}

export function detectImageMime(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  const png = [137, 80, 78, 71, 13, 10, 26, 10]
  if (bytes.length >= 8 && png.every((value, index) => bytes[index] === value)) return 'image/png'
  if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') return 'image/webp'
  if (bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(String.fromCharCode(...bytes.subarray(0, 6)))) return 'image/gif'
  if (bytes.length >= 2 && String.fromCharCode(...bytes.subarray(0, 2)) === 'BM') return 'image/bmp'
  if (bytes.length >= 16 && String.fromCharCode(...bytes.subarray(4, 8)) === 'ftyp') {
    const size = (bytes[0] * 0x1000000) + (bytes[1] << 16) + (bytes[2] << 8) + bytes[3]
    if (size >= 16 && size <= bytes.length) {
      for (let offset = 8; offset + 4 <= size; offset += 4) {
        const brand = String.fromCharCode(...bytes.subarray(offset, offset + 4))
        if (brand === 'avif' || brand === 'avis') return 'image/avif'
      }
    }
  }
  return ''
}

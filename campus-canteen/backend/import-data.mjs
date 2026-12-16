import { normalizeContribution, normalizeContributionTags } from '../src/data/contribution.js'

const cnDigits = '零一二三四五六七八九'
export const canonicalName = value => value.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
export const portionsKey = portions => JSON.stringify((portions || []).map(portion => [canonicalName(portion.name), portion.price]).sort((a, b) => a[0].localeCompare(b[0], 'zh-CN')))

function mergePortions(previous, incoming, name) {
  const merged = new Map((previous || []).map(portion => [canonicalName(portion.name), portion]))
  for (const portion of incoming || []) {
    const key = canonicalName(portion.name)
    const old = merged.get(key)
    if (old && old.price !== portion.price) throw new Error('「' + name + '」的「' + portion.name + '」有不同的价格，请先核对')
    if (!old) merged.set(key, portion)
  }
  return [...merged.values()]
}

function numberLabel(text) {
  if (/^\d+$/.test(text)) return text.replace(/^0+(?=\d)/, '')
  if (/^[零一二两三四五六七八九]$/.test(text)) return String(cnDigits.indexOf(text === '两' ? '二' : text))
  const tens = text.match(/^([一二两三四五六七八九]?)十([一二三四五六七八九]?)$/)
  if (tens) return String((tens[1] ? Number(numberLabel(tens[1])) : 1) * 10 + (tens[2] ? Number(numberLabel(tens[2])) : 0))
  return text
}

const floorKey = value => numberLabel(canonicalName(value).replace(/^(?:第|f)/, '').replace(/(?:楼层|楼|层|f)$/, ''))
const windowKey = value => numberLabel(canonicalName(value).replace(/^(?:第|窗口|档口)/, '').replace(/号?(?:窗口|档口)?$/, ''))
const locationKeys = stall => [canonicalName(stall.canteen), floorKey(stall.floor), windowKey(stall.number)]
export const locationKey = stall => JSON.stringify(locationKeys(stall))

function imagePaths(value) {
  if (value == null) return []
  if (!Array.isArray(value) || value.length > 8) throw new Error('图片必须为数组，每处最多 8 张')
  return [...new Set(value.map(value => {
    if (typeof value !== 'string' || !value.trim() || value.length > 200) throw new Error('图片相对路径无效')
    const path = value.trim().replace(/\\/g, '/').replace(/^\.\//, '')
    if (path.startsWith('/') || /^[a-z]:\//i.test(path) || path.split('/').includes('..') || !/\.(?:jpe?g|png|webp|gif|bmp|avif)$/i.test(path)) {
      throw new Error('图片须使用 ZIP 内的 JPG、JPEG、PNG、WebP、GIF、BMP 或 AVIF 相对路径')
    }
    return path
  }))]
}

export function suggestTarget(stall, published, hint) {
  const location = locationKeys(stall)
  const name = canonicalName(stall.name)
  const compatible = published.filter(existing => location.every((value, index) => !value || value === locationKeys(existing)[index]))
  const precise = location.every(Boolean) ? compatible : []
  if (precise.length === 1) return !name || name === canonicalName(precise[0].name) ? precise[0].id : ''
  const named = name ? compatible.filter(existing => canonicalName(existing.name) === name) : []
  if (named.length === 1) return named[0].id
  const hinted = compatible.find(existing => existing.id === hint)
  return hinted && (!name || name === canonicalName(hinted.name)) ? hinted.id : ''
}

export function prepareImport(items) {
  if (!Array.isArray(items) || !items.length) {
    throw new Error('请至少选择一个窗口分组')
  }
  const groups = new Map()
  for (const [index, item] of items.entries()) {
    try {
      const targetId = item?.targetId == null ? '' : item.targetId
      if (typeof targetId !== 'string' || targetId.length > 64) throw new Error('所选窗口无效')
      const raw = item?.data || {}
      const stallTags = targetId ? normalizeContributionTags(raw.stallTags) : []
      const stallImages = imagePaths(targetId ? raw.stallImages : raw.stall?.images)
      const data = normalizeContribution(raw, targetId, 100, stallTags.length > 0 || stallImages.length > 0)
      const rawDishes = Array.isArray(raw.dishes) ? raw.dishes : []
      if (data.stall) data.stall.images = stallImages
      data.dishes.forEach((dish, index) => { dish.images = imagePaths(rawDishes[index]?.images) })
      const key = targetId ? 'existing:' + targetId : locationKey(data.stall)
      const sourceIds = item.sourceIds ?? []
      if (!Array.isArray(sourceIds) || sourceIds.some(id => typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id))) {
        throw new Error('菜单原图标识无效')
      }
      let group = groups.get(key)
      if (!group) {
        group = { targetId, stall: data.stall, stallTags: new Set(), stallImages: new Set(), dishes: new Map(), sourceIds: new Set() }
        groups.set(key, group)
      }
      if (data.stall && canonicalName(data.stall.name) !== canonicalName(group.stall.name)) {
        throw new Error('同一位置填写了不同的窗口名，请先核对')
      }
      for (const tag of data.stall?.tags || stallTags) group.stallTags.add(tag)
      for (const path of stallImages) group.stallImages.add(path)
      for (const id of sourceIds) group.sourceIds.add(id)
      for (const dish of data.dishes) {
        const id = canonicalName(dish.name)
        const previous = group.dishes.get(id)
        if (previous) {
          if (previous.category !== dish.category) {
            throw new Error('「' + dish.name + '」有不同的分类，请先核对')
          }
          const portions = mergePortions(previous.portions, dish.portions, dish.name)
          const nextPrice = portions.length ? Math.min(...portions.map(portion => portion.price)) : previous.price
          if (nextPrice !== previous.price || nextPrice !== dish.price) {
            throw new Error('「' + dish.name + '」有不同的价格，请先核对')
          }
          if (portions.length) previous.portions = portions
          previous.tags = [...new Set([...previous.tags, ...dish.tags])]
          previous.images = [...new Set([...(previous.images || []), ...dish.images])]
          previous.tag = previous.tags[0] || previous.category
          continue
        }
        group.dishes.set(id, dish)
      }
    } catch (error) {
      throw new Error('第 ' + (index + 1) + ' 组：' + error.message)
    }
  }

  return [...groups.values()].map(group => ({
    targetId: group.targetId,
    data: {
      stall: group.stall ? { ...group.stall, tags: [...group.stallTags] } : null,
      stallTags: group.targetId ? [...group.stallTags] : [],
      stallImages: [...group.stallImages],
      dishes: [...group.dishes.values()]
    },
    sourceIds: [...group.sourceIds]
  }))
}

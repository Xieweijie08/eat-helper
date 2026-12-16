export const contributionCategories = ['米饭套餐', '面食', '自选菜', '早餐', '米饭', '饺子', '麻辣香锅', '粉类', '砂锅', '汤类', '小吃', '饮品', '其他']

function record(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(label + '格式不正确')
  return value
}

function required(value, label, limit) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text || text.length > limit) throw new Error(label + '需要填写，最多 ' + limit + ' 字')
  return text
}

export function normalizeContributionTags(value) {
  if (value == null) return []
  if (!Array.isArray(value) || value.length > 8) throw new Error('标签必须为数组，最多 8 个')
  return [...new Set(value.map(tag => required(tag, '标签', 12)))]
}

export function parseContribution(text) {
  try {
    const clean = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
    return JSON.parse(clean)
  } catch {
    throw new Error('请粘贴有效的 JSON 资料')
  }
}

function price(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 999
    || Math.abs(value * 100 - Math.round(value * 100)) > 0.00001) {
    throw new Error(label + '须为 0–999 元的数字，最多两位小数')
  }
  return Math.round(value * 100) / 100
}

export function normalizePortions(value, label = '菜品份量') {
  if (value == null) return []
  if (!Array.isArray(value) || value.length > 6) throw new Error(label + '须为数组，最多 6 个')
  const names = new Set()
  return value.map((item, index) => {
    const portion = record(item, label + ' ' + (index + 1))
    const name = required(portion.name, label + '名称', 12)
    const key = name.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
    if (names.has(key)) throw new Error(label + '名称不能重复')
    names.add(key)
    return { name, price: price(portion.price, label + '价格') }
  })
}

export function normalizeContribution(data, targetId, maxDishes = 25, allowEmptyMenu = false) {
  const source = record(data, '资料')
  let stall = null
  if (targetId && source.stall != null) throw new Error('补充现有窗口时，请移除 JSON 中的 stall')
  if (!targetId) {
    const item = record(source.stall, '窗口')
    stall = {
      name: required(item.name, '窗口名称', 40),
      canteen: required(item.canteen, '食堂名称', 32),
      floor: required(item.floor, '楼层', 16),
      number: required(item.number, '窗口号', 20),
      tags: normalizeContributionTags(item.tags)
    }
  }

  const incoming = source.dishes ?? []
  if (!Array.isArray(incoming) || incoming.length > maxDishes || (targetId && !incoming.length && !allowEmptyMenu)) {
    throw new Error(targetId ? `请填写 1–${maxDishes} 道菜品` : `每次最多填写 ${maxDishes} 道菜品`)
  }
  const dishes = incoming.map((raw, index) => {
    const item = record(raw, '第 ' + (index + 1) + ' 道菜品')
    const portions = normalizePortions(item.portions, '第 ' + (index + 1) + ' 道菜的份量')
    const basePrice = portions.length ? Math.min(...portions.map(portion => portion.price)) : price(item.price, '第 ' + (index + 1) + ' 道菜的价格')
    const name = required(item.name, '菜名', 40)
    const category = required(item.category, '分类', 16)
    const dishTags = normalizeContributionTags(item.tags)
    return { name, price: basePrice, ...(portions.length ? { portions } : {}), category, tags: dishTags, tag: dishTags[0] || category }
  })
  const names = dishes.map(dish => dish.name.normalize('NFKC').toLowerCase().replace(/\s+/g, ''))
  if (new Set(names).size !== names.length) throw new Error('同一次投稿内有重复菜名')
  return { stall, dishes }
}

export function contributionExample(newStall) {
  const dish = {
    name: '牛肉饸饹面', price: 14, category: '面食', tags: ['咸香', '鲜'],
    portions: [{ name: '小碗', price: 14 }, { name: '大碗', price: 15 }]
  }
  return newStall
    ? { stall: { name: '填写窗口名称', canteen: '沁园一餐厅', floor: '填写所在楼层', number: '', tags: ['面食'] }, dishes: [dish] }
    : { dishes: [dish] }
}

export function contributionPrompt(newStall) {
  return [
    '请直接给我 JSON 文件。如果可以创建文件，请保存为 UTF-8 编码的 .json 文件；如果无法创建文件，再只输出一个 JSON 对象，不要输出 Markdown 代码围栏或额外解释。格式见下方。',
    newStall ? '整理一个全新的食堂窗口。窗口信息必须来自我提供的资料，可附带 0 至 25 道菜。'
      : '我会在应用里选择已有窗口。只整理这个窗口的菜，每次最多 25 道。不要输出 stall。',
    '请原样保留菜名，价格用人民币元的数字，保留至多两位小数。只收录能确认价格的菜，读不清时留给我补录。',
    '同一道菜有小份、大份等不同价格时，只输出一道菜，在 portions 数组中逐项填写份量名称和价格；price 填最低份量价。没有份量差异时省略 portions，不要用重复菜名表示不同价格。',
    '分类可使用：' + contributionCategories.join('、') + '。tags 最多 8 个，每个最多 12 字，使用简短、便于筛选的中文词。',
    '标签优先使用直接可见的主食、做法或口味。不要猜测肉类、配料或过敏原，也不要输出图片网址、账号信息或评分。',
    '以下是格式示例，提交时请替换成我给的真实内容：',
    JSON.stringify(contributionExample(newStall), null, 2)
  ].join('\n')
}

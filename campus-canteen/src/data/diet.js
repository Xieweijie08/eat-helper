function withOptions(groups) {
  return groups.map(group => ({ ...group, options: group.options.map(([id, label]) => ({ id, label })) }))
}

export const avoidanceGroups = withOptions([
  {
    label: '肉类',
    options: [
      ['pork', '猪肉'], ['beef', '牛肉'], ['lamb', '羊肉'], ['chicken', '鸡肉'], ['duck', '鸭肉']
    ]
  },
  {
    label: '常见过敏原与食材',
    options: [
      ['gluten', '含麸质谷物'], ['crustaceans', '虾蟹等甲壳类'], ['fish', '鱼类'],
      ['egg', '蛋类'], ['peanut', '花生'], ['soy', '大豆'], ['milk', '乳制品'],
      ['tree-nuts', '树坚果'], ['sesame', '芝麻'], ['molluscs', '贝类等软体动物']
    ]
  },
  {
    label: '口味与主食',
    options: [
      ['spicy', '辣味'], ['mild', '微辣'], ['non-spicy', '不辣'],
      ['rice', '米饭'], ['noodles', '面食'], ['dumpling', '饺子'], ['dry-pot', '麻辣香锅']
    ]
  }
])

export const preferenceGroups = withOptions([
  { label: '主食', options: [['rice', '米饭'], ['noodles', '面食'], ['dumpling', '饺子']] },
  { label: '口味', options: [['non-spicy', '不辣'], ['mild', '微辣'], ['spicy', '辣味']] },
  {
    label: '主料',
    options: [['pork', '猪肉'], ['beef', '牛肉'], ['lamb', '羊肉'], ['chicken', '鸡肉'], ['duck', '鸭肉'], ['fish', '鱼肉']]
  },
  {
    label: '做法与吃法',
    options: [
      ['rice-bowl', '盖饭'], ['soup-noodles', '汤面'], ['mixed-noodles', '拌面'],
      ['pan-fried', '煎制'], ['steamed', '蒸制'], ['braised', '卤味'], ['dry-pot', '麻辣香锅']
    ]
  }
])

const dietIds = avoidanceGroups.flatMap(group => group.options.map(option => option.id))
const avoidanceIds = new Set(dietIds)
const preferenceIds = new Set(preferenceGroups.flatMap(group => group.options.map(option => option.id)))
const categoryIds = { 米饭套餐: 'rice', 米饭: 'rice', 面食: 'noodles', 饺子: 'dumpling', 麻辣香锅: 'dry-pot' }
const styleIds = { 盖饭: 'rice-bowl', 汤面: 'soup-noodles', 拌面: 'mixed-noodles', 煎饺: 'pan-fried', 蒸饺: 'steamed' }

function normalizeTags(tags, allowedIds) {
  return Array.isArray(tags) ? [...new Set(tags.filter(tag => allowedIds.has(tag)))] : []
}

export function normalizeDiet(value) {
  const avoid = normalizeTags(value?.avoid, avoidanceIds)
  return { avoid, prefer: normalizeTags(value?.prefer, preferenceIds).filter(tag => !avoid.includes(tag)) }
}

// Menu labels support taste and category filters. They do not certify ingredients.
export function getDietProfile(dish) {
  if (dish.diet) return dish.diet
  const labels = [dish.category, dish.tag, ...(dish.tags || [])].filter(Boolean)
  const contains = new Set(labels.map(label => categoryIds[label]).filter(Boolean))
  // Only use name-derived tags for preference ranking. They never verify absence.
  const ranked = { 牛肉: 'beef', 鸡肉: 'chicken', 猪肉: 'pork', 羊肉: 'lamb', 鸭肉: 'duck', 鱼类: 'fish', 卤味: 'braised' }
  for (const label of labels) if (ranked[label]) contains.add(ranked[label])
  const checked = new Set()
  if (dish.category) {
    checked.add('rice')
    checked.add('noodles')
  }
  if (dish.name.includes('饺')) contains.add('dumpling')
  if (dish.name.includes('麻辣香锅')) contains.add('dry-pot')
  if (dish.id?.startsWith('eat-')) {
    checked.add('dumpling')
    checked.add('dry-pot')
    const spicy = [...labels, dish.name].some(label => /辣|剁椒|红油/.test(label) && label !== '不辣')
    if (spicy) contains.add('spicy')
    if (labels.includes('微辣')) contains.add('mild')
    if (!spicy && labels.some(label => ['不辣', '清淡', '清汤'].includes(label))) contains.add('non-spicy')
    for (const id of ['spicy', 'mild', 'non-spicy']) checked.add(id)
  }
  return { contains: [...contains], checked: [...checked], source: 'menu' }
}

export function respectsAvoidances(dish, avoid) {
  const profile = getDietProfile(dish)
  return avoid.every(tag => Array.isArray(profile.checked) && Array.isArray(profile.contains)
    && profile.checked.includes(tag) && !profile.contains.includes(tag) && !profile.mayContain?.includes(tag))
}

export function preferenceScore(dish, preferences) {
  const { contains } = getDietProfile(dish)
  const styles = [dish.tag, ...(dish.tags || [])].map(label => styleIds[label])
  return preferences.filter(tag => styles.includes(tag) || (Array.isArray(contains) && contains.includes(tag))).length
}

export function preferredDishes(pool, preferences) {
  if (!preferences.length) return pool

  const scored = pool.map(dish => ({ dish, score: preferenceScore(dish, preferences) }))
  const best = scored.reduce((highest, item) => Math.max(highest, item.score), 0)
  return best ? scored.filter(item => item.score === best).map(item => item.dish) : pool
}

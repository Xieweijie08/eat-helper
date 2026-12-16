import { dishLabels } from './canteen.js'
import { getDietProfile } from './diet.js'

export function makeDrawDishes(dishes, stallsById) {
  const categories = new Set(dishes.map(dish => dish.category))
  return dishes.map(dish => {
    const stall = stallsById[dish.stallId]
    const windowTags = stall.tags.filter(tag => !categories.has(tag))
    const labels = [...new Set([...dishLabels(dish), ...windowTags])]
    return { ...dish, stall, labels, diet: getDietProfile(dish) }
  })
}

const budgetRanges = [
  { id: 'under-10', label: '¥10 以内', description: '10 元以内', min: null, max: 10 },
  { id: 'under-15', label: '¥10–15', description: '超过 10 元，15 元以内', min: 10, max: 15 },
  { id: 'under-20', label: '¥15–20', description: '超过 15 元，20 元以内', min: 15, max: 20 },
  { id: 'over-20', label: '¥20 以上', description: '超过 20 元', min: 20, max: null }
]

function inBudget(price, budget) {
  return !budget || (Number.isFinite(price)
    && (budget.min === null || price > budget.min)
    && (budget.max === null || price <= budget.max))
}

export function budgetsFor(dishes) {
  return budgetRanges.filter(budget => dishes.some(dish => inBudget(dish.price, budget)))
}

let returningDraw = null
// #ifdef H5
const drawReturnKey = 'sust-eat-helper-returning-draw'
// #endif

export function rememberDrawForReturn(snapshot) {
  returningDraw = snapshot
  // #ifdef H5
  try {
    sessionStorage.setItem(drawReturnKey, JSON.stringify(snapshot))
  } catch {
    // The in-memory snapshot is still available when the page stays mounted.
  }
  // #endif
}

export function takeReturningDraw() {
  let snapshot = returningDraw
  returningDraw = null
  // #ifdef H5
  try {
    const saved = sessionStorage.getItem(drawReturnKey)
    sessionStorage.removeItem(drawReturnKey)
    if (!snapshot && saved) snapshot = JSON.parse(saved)
  } catch {
    // A storage error should not prevent the menu from opening.
  }
  // #endif
  return snapshot
}

export function matchesDraw(dish, tags, budget) {
  return tags.every(tag => dish.labels.includes(tag)) && inBudget(dish.price, budget)
}

export function randomDishByWindow(pool, random = Math.random) {
  if (!pool.length) return null

  const windows = new Map()
  for (const dish of pool) {
    if (!windows.has(dish.stallId)) windows.set(dish.stallId, [])
    windows.get(dish.stallId).push(dish)
  }

  const menus = [...windows.values()]
  const menu = menus[Math.floor(random() * menus.length)]
  return menu[Math.floor(random() * menu.length)]
}

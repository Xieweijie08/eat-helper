import { tagDish } from '../src/data/dishTags.js'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// eat-helper stores the menu as a JSON-compatible Python literal. Never execute the source file.
const args = process.argv.slice(2)
const checkOnly = args.includes('--check')
const input = args.find(value => value !== '--check')
const base = input ? resolve(input) : fileURLToPath(new URL('../../eat_helper.py', import.meta.url))
const source = [base, join(base, 'eat_helper.py'), join(base, 'eat-helper-main/eat_helper.py')]
  .find(path => path.endsWith('.py') && existsSync(path))
if (!source) throw new Error('请指定 eat-helper 目录或 eat_helper.py')
const literal = readFileSync(source, 'utf8').match(/^food_data\s*=\s*(\{[\s\S]*?^\})/m)?.[1]
if (!literal) throw new Error('找不到 food_data')
const menu = JSON.parse(literal)
const idFor = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16)
const groups = new Map()
const dishes = []
const occurrences = new Map()
const validText = value => typeof value === 'string' && value.trim().length > 0
for (const [canteen, rows] of Object.entries(menu)) {
  if (!validText(canteen) || !Array.isArray(rows) || !rows.length) throw new Error('无效餐厅：' + canteen)
  for (const {name, type, price, taste} of rows) {
    if (!validText(name) || !validText(type) || !Number.isFinite(price) || price < 0 ||
        !Array.isArray(taste) || !taste.every(validText)) throw new Error('请核对 ' + canteen + ' 的菜品 ' + name)
    const stallId = 'group-' + idFor(canteen, type)
    if (!groups.has(stallId)) {
      groups.set(stallId, {
        id: stallId, name: type + '合集', canteen, floor: '', number: '', kind: 'category',
        tags: [type], image: '', reviews: []
      })
    }
    // Keep same-name offers separate. A price change must not invalidate a favorite.
    const key = idFor(stallId, name)
    const index = (occurrences.get(key) || 0) + 1
    occurrences.set(key, index)
    dishes.push(tagDish({
      id: 'eat-' + key + '-' + index, stallId, name, price, category: type,
      tag: taste[0] || '', tags: taste, image: ''
    }))
  }
  console.log(canteen, rows.length)
}
if (!dishes.length) throw new Error('不能导入空菜单')
const emit = (name, items) => 'export const ' + name + ' = [\n' + items.map(item => '  ' + JSON.stringify(item)).join(',\n') + '\n]\n'
const output = new URL('../src/data/menu.js', import.meta.url)
const generated = '// Generated from eat-helper food_data by npm run sync:menu\n' +
  emit('stalls', [...groups.values()]) + '\n' + emit('dishes', dishes)
if (checkOnly) {
  if (!existsSync(output) || readFileSync(output, 'utf8').replaceAll('\r\n', '\n') !== generated) {
    throw new Error('内置菜单与 food_data 不一致，请运行 npm run sync:menu 并检查差异。')
  }
} else {
  writeFileSync(output, generated)
}
console.log(groups.size + ' 个餐厅品类分组，' + dishes.length + ' 条菜品。' +
  (checkOnly ? '内置菜单与源数据一致。' : '已更新内置菜单，未覆盖现有数据库。'))

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dishes, stalls, dishLabels } from '../src/data/canteen.js'
import { tagDish } from '../src/data/dishTags.js'
import { dishArt } from '../src/data/dishArt.js'
import { makeDrawDishes, matchesDraw } from '../src/data/draw.js'
import { respectsAvoidances } from '../src/data/diet.js'

const draw = makeDrawDishes(dishes, Object.fromEntries(stalls.map(item => [item.id, item])))
assert.ok(draw.length > 0)
for (const dish of dishes) {
  assert.deepEqual(tagDish(dish), dish)
  assert.ok(dish.tags.length && dish.tags.length === new Set(dish.tags).size, dish.name)
  assert.ok(existsSync(new URL('../src' + dishArt(dish), import.meta.url)))
}
for (const item of draw) {
  assert.ok(matchesDraw(item, dishLabels(item)))
  assert.equal(respectsAvoidances(item, ['peanut']), false)
}
const beef = tagDish({ name: '红烧牛肉拌面', tags: ['手作', '咸香'], price: 12 })
assert.deepEqual(beef.tags, ['手作', '咸香', '拌面', '牛肉', '红烧'])
assert.deepEqual(tagDish({ ...beef, name: '番茄炒蛋' }).tags, ['手作', '咸香', '蛋类', '番茄'])
for (const [name, excluded] of [['鱼香肉丝', '鱼类'], ['火鸡面', '鸡肉'], ['西红柿炒鸡蛋', '鸡肉'], ['牛舌饼', '牛肉']]) {
  assert.ok(!tagDish({ name }).tags.includes(excluded), name)
}
console.log(draw.length, '道菜已验证，自动标签覆盖', dishes.filter(item => item.autoTags.length).length)

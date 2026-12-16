import assert from 'node:assert/strict'
import { floatLayout } from '../src/data/drawLayout.js'
import { makeDrawDishes } from '../src/data/draw.js'
import { dishes, stalls } from '../src/data/menu.js'

// Full tag motion envelopes, including rounding, and the entire 3D scene
// must be disjoint even on small phones and after a batch change.
const menu = makeDrawDishes(dishes, Object.fromEntries(stalls.map(stall => [stall.id, stall])))
const counts = new Map()
for (const { labels } of menu) for (const label of labels) counts.set(label, (counts.get(label) || 0) + 1)
const tags = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a))
const screens = [
  // stage width, available height, visible tags, font size, chip height, padding & border
  [304, 235, 8, 13, 31, 20],
  [351, 310, 10, 14, 34, 28],
  [366, 439, 12, 14, 38, 28],
  [406, 526, 12, 14, 38, 28],
  [700, 690, 12, 15, 42, 38],
  [267, 201, 6, 12, 29, 18],
  [420, 271, 8, 12, 29, 18]
]
let samples = 0
let travel = 0
let total = 0
for (const [width, height, count, font, h, padding] of screens) {
  for (let i = 0; i < tags.length; i += count) {
    const batch = Array.from({ length: count }, (_, j) => tags[(i + j) % tags.length])
    const buttons = batch.map(id => ({ id, width: Math.min(134, id.length * font + padding), height: h }))
    for (let seed = 1; seed <= 50; seed++) {
      const layout = floatLayout(buttons, width, height, seed)
      assert(layout.height >= height)
      const size = layout.centerWidth
      const rects = [{ id: 'dice', x: (width - size) / 2, y: (layout.height - size) / 2, w: size, h: size }]
      for (const button of buttons) {
        const { left, top, x: mx, y: my, timeX, timeY, phaseX, phaseY, turnX, turnY } = layout.placements[button.id]
        // Independent CSS tracks can reach any corner of this envelope.
        assert(mx >= 0 && my >= 0 && Math.abs(turnX) <= 1 && Math.abs(turnY) <= 1)
        assert(timeX > 0 && timeY > 0 && phaseX >= -timeX && phaseY >= -timeY)
        travel += 2 * Math.max(mx, my)
        total++
        const r = { id: button.id, x: left - mx, y: top - my, w: button.width + mx * 2, h: button.height + my * 2 }
        assert(r.x >= 0 && r.y >= 0 && r.x + r.w <= width && r.y + r.h <= layout.height, 'Outside stage: ' + button.id)
        for (const o of rects) {
          assert(r.x >= o.x + o.w || r.x + r.w <= o.x || r.y >= o.y + o.h || r.y + r.h <= o.y, 'Overlap: ' + [r.id, o.id])
        }
        rects.push(r)
      }
      samples++
    }
  }
}
assert(travel / total > 30, '游动范围过小')
console.log('较长一轴的平均游动范围', (travel / total).toFixed(1) + 'px')
console.log('已检查 ' + screens.length + ' 种布局、' + samples + ' 组漂浮位置，标签与骰子互不遮挡')

function seededRandom(seed) {
  let state = seed || 1
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Grow each padded chip into unoccupied space. Keep envelopes disjoint so
// X and Y can run independently, even if one tag pauses under a finger.
function roamingPaths(boxes, width, height, centerWidth, random) {
  const die = {
    left: (width - centerWidth) / 2, right: (width + centerWidth) / 2,
    top: (height - centerWidth) / 2, bottom: (height + centerWidth) / 2
  }
  const obstacles = [...boxes, die]
  // Interleave small growth steps so adjacent tags share the available room.
  const directions = boxes.flatMap(box => {
    const x = 13 + random() * 22
    const y = 15 + random() * 24
    return [
      ['left', -1, x], ['right', 1, x], ['top', -1, y], ['bottom', 1, y]
    ].map(([edge, sign, amount]) => ({ box, edge, sign, amount, order: random() }))
  }).sort((a, b) => a.order - b.order)
  for (let step = 0; step < 40; step += 2) {
    for (const change of directions) {
      const { box, edge, sign, amount } = change
      if (step >= amount) continue
      const last = box[edge]
      box[edge] += sign * Math.min(2, amount - step)
      if (box.left < 0 || box.right > width || box.top < 0 || box.bottom > height ||
        obstacles.some(o => box !== o && box.left < o.right && box.right > o.left &&
          box.top < o.bottom && box.bottom > o.top)) {
        box[edge] = last
        change.amount = 0
      }
    }
  }

  const paths = {}
  for (const box of boxes) {
    const x = (box.right - box.left - box.w) / 2
    const y = (box.bottom - box.top - box.h) / 2
    // Four unequal legs per cycle on each axis, with different periods.
    // Clamp peak speed on roomy tablet layouts.
    const timeX = Math.round(7300 + random() * 5100 + x * 230)
    const timeY = Math.round(7900 + random() * 4800 + y * 220)
    // Stagger the batch along the orbit, with a short tangential entrance.
    const angle = Math.atan2(box.top + y + box.h / 2 - height / 2, box.left + x + box.w / 2 - width / 2)
    paths[box.id] = {
      lag: Math.round((angle + Math.PI) * 16),
      inX: Math.round(Math.sin(angle) * 18), inY: Math.round(-Math.cos(angle) * 18),
      left: box.left + x, top: box.top + y,
      x: x - 3, y: y - 3,
      timeX, timeY,
      phaseX: -Math.round(random() * timeX),
      phaseY: -Math.round(random() * timeY),
      turnX: (random() * .98 - .45), turnY: (random() * .98 - .55)
    }
  }
  return paths
}

// Start with a loose arrangement around the die, then use the remaining
// space for motion rather than forcing all tags onto a common orbit.
export function floatLayout(tags, width, height, seed) {
  const random = seededRandom(seed)
  const boxes = []
  const items = tags.map(tag => ({
    id: tag.id, w: Math.ceil(tag.width) + 12, h: Math.ceil(tag.height) + 14, order: random()
  })).sort((a, b) => a.w - b.w || a.order - b.order)
  const maxSide = Math.max(0, Math.floor((width - 128) / 2))
  const flankCount = Math.min(Math.max(0, items.length - 6), 6, items.filter(item => item.w <= maxSide).length)
  const sides = items.splice(0, flankCount)
  const sideWidth = Math.max(0, ...sides.map(item => item.w))
  const sideHeight = Math.ceil(flankCount / 2) * Math.max(0, ...sides.map(item => item.h))
  const bands = [[], []]
  items.reverse().forEach((item, index) => {
    const band = bands[index % 2]
    let row = band.find(line => line.w + item.w <= width && line.items.length < 3)
    if (!row) {
      row = { w: 0, items: [] }
      band.push(row)
    }
    row.w += item.w
    row.items.push(item)
  })
  const rows = Math.max(bands[0].length, bands[1].length)
  const rowHeight = Math.max(0, ...items.map(item => item.h))
  const room = Math.max(height, rows * 2 * rowHeight + Math.max(sideHeight, 128))
  const arc = Math.max(0, Math.min(42, (room - rows * 2 * rowHeight - Math.max(sideHeight, 140)) / 4))
  const bandDepth = rows * rowHeight + arc
  const sideClearance = Math.max(128, width - sideWidth * 2 - 20)
  const centerWidth = Math.floor(Math.min(sideClearance, room - bandDepth * 2, width * .62, 290))

  function place(item, x, y) {
    boxes.push({
      id: item.id, left: x, top: y, right: x + item.w, bottom: y + item.h,
      w: item.w - 12, h: item.h - 14
    })
  }

  bands.forEach((band, lower) => {
    band.forEach((row, line) => {
      const gap = (width - row.w) / row.items.length
      let x = 0
      row.items.sort((a, b) => a.order - b.order).forEach(item => {
        const left = x + gap * (.07 + random() * .86)
        const edge = Math.abs((left + item.w / 2) / width - .5) * 2
        const inset = line * rowHeight + arc * (.04 + edge * .42 + random() * .54)
        place(item, left, lower ? room - inset - item.h : inset)
        x += item.w + gap
      })
    })
  })
  sides.sort((a, b) => a.order - b.order)
  for (let side = 0; side < 2; side++) {
    const stack = sides.filter((_, i) => i % 2 === side)
    if (!stack.length) continue
    const available = (width - centerWidth) / 2
    const gap = (room - 2 * bandDepth - stack.reduce((sum, item) => sum + item.h, 0)) / stack.length
    let y = bandDepth
    stack.forEach((item, index) => {
      const edge = Math.abs((index + .5) / stack.length - .5) * 2
      const inset = (available - item.w) * (.06 + edge * .72 + random() * .21)
      place(item, side ? width - inset - item.w : inset, y + gap * (.04 + random() * .92))
      y += item.h + gap
    })
  }
  const placements = roamingPaths(boxes, width, room, centerWidth, random)
  return { placements, centerWidth, height: room }
}

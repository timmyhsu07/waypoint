import { expect, test } from 'vitest'
import { mapLayout, placeMap, placesToSave, type BoxId, type Rect, type Road } from './layout'

const boxes = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `Box ${i + 1}` }))

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

function onEdge(x: number, y: number, r: Rect): boolean {
  const inX = x >= r.x && x <= r.x + r.w
  const inY = y >= r.y && y <= r.y + r.h
  return (inX && (y === r.y || y === r.y + r.h)) || (inY && (x === r.x || x === r.x + r.w))
}

/** A road crosses a box's inside, not just touching its edge. */
function crosses(s: Road, r: Rect): boolean {
  if (s.y1 === s.y2) {
    const [a, b] = [Math.min(s.x1, s.x2), Math.max(s.x1, s.x2)]
    return s.y1 > r.y && s.y1 < r.y + r.h && Math.min(b, r.x + r.w) - Math.max(a, r.x) > 0
  }
  const [a, b] = [Math.min(s.y1, s.y2), Math.max(s.y1, s.y2)]
  return s.x1 > r.x && s.x1 < r.x + r.w && Math.min(b, r.y + r.h) - Math.max(a, r.y) > 0
}

test('the same boxes give the same layout', () => {
  expect(mapLayout(boxes(7), 1100)).toEqual(mapLayout(boxes(7), 1100))
})

test('boxes never overlap the hub or each other', () => {
  for (const n of [1, 4, 8, 12, 20]) {
    const m = mapLayout(boxes(n), 1100)
    const all = [m.hub, ...m.boxes]
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(overlaps(all[i], all[j])).toBe(false)
  }
})

test('every x, y, w and h is a multiple of 25', () => {
  const m = mapLayout(boxes(12), 1300)
  for (const r of [m.hub, ...m.boxes]) for (const v of [r.x, r.y, r.w, r.h]) expect(v % 25).toBe(0)
})

test('every road is horizontal or vertical, and the roads join the hub to each box', () => {
  for (const n of [1, 5, 12, 20]) {
    const m = mapLayout(boxes(n), 1100)
    expect(m.roads.every((s) => s.x1 === s.x2 || s.y1 === s.y2)).toBe(true)
    for (const b of m.boxes) {
      const path = m.roads.filter((s) => s.to === b.id)
      expect(path.length).toBeGreaterThan(0)
      expect(onEdge(path[0].x1, path[0].y1, m.hub)).toBe(true)
      for (let i = 1; i < path.length; i++) expect([path[i].x1, path[i].y1]).toEqual([path[i - 1].x2, path[i - 1].y2])
      const last = path[path.length - 1]
      expect(onEdge(last.x2, last.y2, b)).toBe(true)
    }
  }
})

test('no road runs through a box or the hub', () => {
  const m = mapLayout(boxes(20), 1100)
  for (const s of m.roads) for (const r of [m.hub, ...m.boxes]) expect(crosses(s, r)).toBe(false)
})

test('12 boxes fit in 1100 px', () => {
  const m = mapLayout(boxes(12), 1100)
  expect(m.boxes).toHaveLength(12)
  for (const r of [m.hub, ...m.boxes]) {
    expect(r.x).toBeGreaterThanOrEqual(0)
    expect(r.x + r.w).toBeLessThanOrEqual(1100)
    expect(r.y + r.h).toBeLessThanOrEqual(m.height)
  }
})

test('the hub sits in the middle column', () => {
  for (const width of [1100, 1440, 1700]) {
    const m = mapLayout(boxes(4), width)
    expect(Math.abs(m.hub.x + m.hub.w / 2 - width / 2)).toBeLessThanOrEqual(25)
  }
})

test('the first boxes sit next to the hub', () => {
  const m = mapLayout([...boxes(3), { id: 'unsorted' as const, name: 'Unsorted' }], 1100)
  expect(m.boxes.map((b) => b.id)).toEqual([1, 2, 3, 'unsorted'])
  for (const b of m.boxes) {
    expect(Math.abs(b.x - m.hub.x) <= 300 && Math.abs(b.y - m.hub.y) <= 200).toBe(true)
  }
})

const moved = (at: { x: number; y: number }, n = 4) => {
  const plan = mapLayout(boxes(n), 1100)
  const m = placeMap(plan, { boxes: new Map<BoxId, { x: number; y: number }>([[1, at]]) })
  return { plan, m, box: m.boxes.find((b) => b.id === 1)!, roads: m.roads.filter((r) => r.to === 1) }
}

function touches(roads: Road[], hub: Rect, box: Rect) {
  const first = roads[0]
  const last = roads[roads.length - 1]
  expect(onEdge(first.x1, first.y1, hub)).toBe(true)
  expect(onEdge(last.x2, last.y2, box)).toBe(true)
  for (const s of roads) expect(s.x1 === s.x2 || s.y1 === s.y2).toBe(true)
}

test('a saved place overrides the cell, others keep theirs and their roads', () => {
  const { plan, m, box } = moved({ x: 1000, y: 700 })
  expect(box.x).toBe(1000)
  expect(box.y).toBe(700)
  expect(m.boxes.slice(1)).toEqual(plan.boxes.slice(1))
  expect(m.roads.filter((r) => r.to !== 1)).toEqual(plan.roads.filter((r) => r.to !== 1))
  expect(m.hub).toEqual(plan.hub)
})

test('a box saved at its own cell keeps its cell road', () => {
  const plan = mapLayout(boxes(4), 1100)
  const b = plan.boxes[0]
  expect(placeMap(plan, { boxes: new Map([[1, { x: b.x, y: b.y }]]) }).roads).toEqual(plan.roads)
})

test('elbow roads for a moved box touch both edges and are axis-aligned', () => {
  const hub = mapLayout(boxes(4), 1100).hub
  const spots = [
    { x: hub.x - 600, y: hub.y + 400 },
    { x: hub.x + 600, y: hub.y + 400 },
    { x: hub.x + 600, y: hub.y + 800 },
    { x: hub.x - 600, y: hub.y - 400 },
  ]
  for (const at of spots) {
    const { m, box, roads } = moved(at)
    expect(roads.length).toBeGreaterThan(0)
    touches(roads, m.hub, box)
  }
})

test('straight roads when the moved box overlaps the hub on one axis', () => {
  const hub = mapLayout(boxes(4), 1100).hub
  for (const at of [
    { x: hub.x + 25, y: hub.y + 500 },
    { x: hub.x + 25, y: hub.y + 2300 },
    { x: hub.x + 600, y: hub.y + 25 },
    { x: hub.x - 600, y: hub.y + 25 },
  ]) {
    const { m, box, roads } = moved(at)
    expect(roads).toHaveLength(1)
    touches(roads, m.hub, box)
  }
})

test('a moved hub redraws every road from the new hub', () => {
  const plan = mapLayout(boxes(4), 1100)
  const m = placeMap(plan, { hub: { x: plan.hub.x + 50, y: plan.hub.y } })
  expect(m.hub.x).toBe(plan.hub.x + 50)
  for (const b of m.boxes) touches(m.roads.filter((r) => r.to === b.id), m.hub, b)
})

test('a negative saved place is drawn at 0', () => {
  const plan = mapLayout(boxes(2), 1100)
  const m = placeMap(plan, { hub: { x: -50, y: -25 }, boxes: new Map([[1, { x: -75, y: 100 }]]) })
  expect(m.hub.x).toBe(0)
  expect(m.hub.y).toBe(0)
  expect(m.boxes[0].x).toBe(0)
})

test('one drag saves the dragged place and pins every unplaced box and the hub', () => {
  const plan = mapLayout(boxes(3), 1100)
  const out = placesToSave(plan, { boxes: new Map([[2, { x: 0, y: 0 }]]) }, 1, { x: -25, y: 50 })
  expect(out[0]).toEqual([1, { x: 0, y: 50 }])
  expect(out.map(([w]) => w).sort()).toEqual(['hub', 1, 3].sort())
  expect(out.find(([w]) => w === 3)![1]).toEqual({ x: plan.boxes[2].x, y: plan.boxes[2].y })
  const hubDrag = placesToSave(plan, { hub: { x: 0, y: 0 } }, 'hub', { x: 50, y: 50 })
  expect(hubDrag.map(([w]) => w)).toEqual(['hub', 1, 2, 3])
})

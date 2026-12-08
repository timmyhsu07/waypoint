import { expect, test } from 'vitest'
import { GRID, MIN, SIZE, boardSize, moved, noteFileName, placeAll, placesToSave, resized, snap, type Rect } from './board'

const box = (id: number, r: Partial<Rect> | null = null) => ({
  id,
  x: r?.x ?? null,
  y: r?.y ?? null,
  w: r?.w ?? null,
  h: r?.h ?? null,
})

function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

test('the board snaps to a 25-px grid', () => {
  expect([GRID, MIN, SIZE]).toEqual([25, { w: 250, h: 175 }, { w: 350, h: 300 }])
  expect([snap(0), snap(12), snap(13), snap(37), snap(-12)]).toEqual([0, 0, 25, 25, 0])
})

test('placeAll keeps saved places and puts the rest in the first free spot, row by row', () => {
  const placed = placeAll([box(1, { x: 25, y: 25, w: 350, h: 300 }), box(2), box(3), box(4)], 1200)
  expect(placed.get(1)).toEqual({ x: 25, y: 25, w: 350, h: 300 })
  expect(placed.get(2)).toEqual({ x: 400, y: 25, w: 350, h: 300 })
  expect(placed.get(3)).toEqual({ x: 775, y: 25, w: 350, h: 300 })
  // The fourth would end past 1200 px, so it starts the next row.
  expect(placed.get(4)).toEqual({ x: 25, y: 350, w: 350, h: 300 })
  const rects = [...placed.values()]
  for (const a of rects) for (const b of rects) if (a !== b) expect(overlap(a, b)).toBe(false)
})

test('placeAll on a narrow board still places every box', () => {
  const placed = placeAll([box(1), box(2)], 100)
  expect(placed.get(1)).toEqual({ x: 25, y: 25, w: 350, h: 300 })
  expect(placed.get(2)).toEqual({ x: 25, y: 350, w: 350, h: 300 })
})

test('moved snaps and stops at the top and left edges', () => {
  const r = { x: 100, y: 100, w: 350, h: 300 }
  expect(moved(r, 37, 12)).toEqual({ x: 125, y: 100, w: 350, h: 300 })
  expect(moved(r, -500, -500)).toEqual({ x: 0, y: 0, w: 350, h: 300 })
})

test('resized snaps and keeps the minimum size', () => {
  const r = { x: 100, y: 100, w: 350, h: 300 }
  expect(resized(r, 60, -10)).toEqual({ x: 100, y: 100, w: 400, h: 300 })
  expect(resized(r, -1000, -1000)).toEqual({ x: 100, y: 100, w: 250, h: 175 })
})

test('boardSize leaves 400 px past the last box and fills the view', () => {
  const rects = [
    { x: 25, y: 25, w: 350, h: 300 },
    { x: 900, y: 600, w: 350, h: 300 },
  ]
  expect(boardSize(rects, { w: 800, h: 600 })).toEqual({ w: 1650, h: 1300 })
  expect(boardSize([], { w: 800, h: 600 })).toEqual({ w: 800, h: 600 })
})

test('placesToSave: the first drag pins every box not yet placed, so only the dragged one moves', () => {
  const boxes = [
    { id: 1, x: null, y: null, w: null, h: null },
    { id: 2, x: null, y: null, w: null, h: null },
    { id: 3, x: 400, y: 25, w: 350, h: 300 },
  ]
  const rects = placeAll(boxes, 1200)
  const to = { x: 800, y: 400, w: 350, h: 300 }
  expect(placesToSave(boxes, rects, 1, to)).toEqual([
    [1, to],
    [2, rects.get(2)],
  ])
  // Once every box has a place, a drag saves only its own.
  const placed = [...boxes.map((b) => ({ ...b, ...rects.get(b.id)! }))]
  expect(placesToSave(placed, placeAll(placed, 1200), 3, to)).toEqual([[3, to]])
})

test('noteFileName keeps safe characters and never returns an empty name', () => {
  expect(noteFileName('Pset 8 notes')).toBe('Pset 8 notes')
  expect(noteFileName('a/b: c?')).toBe('a b c')
  expect(noteFileName('  ..hidden')).toBe('hidden')
  expect(noteFileName('???')).toBe('Note')
  expect(noteFileName('')).toBe('Note')
  const long = noteFileName('x'.repeat(100))
  expect(long.length).toBe(57)
  expect(/^[A-Za-z0-9][A-Za-z0-9 _.-]*$/.test(noteFileName('-_ok_'))).toBe(true)
})

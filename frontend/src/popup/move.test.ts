import { expect, test } from 'vitest'
import type { WindowRow } from '../api'
import { windowsProvider } from '../providers/windows'
import { createMover, UNSORTED, type MoveEvent } from './move'

const PREP = { id: 1, name: 'Prep' }
const LAB = { id: 2, name: 'Research' }
const W = { id: 7, name: 'notes.py', from: UNSORTED }

function setup() {
  const server = { node: null as number | null }
  const told: MoveEvent[] = []
  const saves: { node: number | null; ok: () => void; fail: () => void }[] = []
  const windows = windowsProvider({ fetchWindows: async () => [{ id: 7, node_id: server.node, title: 'notes.py', app: 'Code', mode: 'bar' }] as WindowRow[], nodeNames: () => new Map(), act: {} as never })
  const mover = createMover({
    place: windows.place,
    settle: windows.settle,
    tell: (e) => told.push(e),
    save: (_id, node) => new Promise((yes, no) => saves.push({ node, ok: () => { server.node = node; yes(null) }, fail: () => no(new Error('no answer')) })),
  })
  const box = () => windows.row('win:7')!.node_id
  const lines = () => told.flatMap((t) => (t.line ? [t.line.text] : []))
  return { server, windows, mover, saves, box, lines, told }
}
const tick = () => new Promise((r) => setTimeout(r))

test('a window shows in its new box at once, and a list read before the save does not take it back', async () => {
  const s = setup()
  await s.windows.refresh()
  const done = s.mover.move(W, PREP)
  expect([s.box(), s.lines()]).toEqual([1, ['notes.py is in Prep now.']])
  await s.windows.refresh()
  expect(s.box()).toBe(1)
  await tick()
  s.saves[0].ok()
  expect([await done, s.box(), s.told.at(-1)?.saved]).toEqual([true, 1, true])
  s.server.node = 2 // moved elsewhere since: a list read after the save counts
  await s.windows.refresh()
  expect(s.box()).toBe(2)
})

test('a save that fails puts it back, says so, and leaves nothing to undo', async () => {
  const s = setup()
  await s.windows.refresh()
  const done = s.mover.move(W, PREP)
  await tick()
  s.saves[0].fail()
  expect([await done, s.box(), s.lines().at(-1)]).toEqual([false, null, 'notes.py was not moved: no answer'])
  expect([s.told.at(-1)?.failed?.id, s.mover.undo()]).toEqual([7, null])
})

test('undo takes the last move back, once', async () => {
  const s = setup()
  await s.windows.refresh()
  void s.mover.move(W, PREP)
  await tick()
  s.saves[0].ok()
  await tick()
  expect(s.mover.undo()?.to).toEqual(PREP)
  expect([s.box(), s.lines().at(-1), s.mover.undo()]).toEqual([null, 'notes.py is back in Unsorted.', null])
  await tick()
  expect(s.saves[1].node).toBe(null)
})

test('two quick moves of one window are saved in order, and the first failing does not undo the second', async () => {
  const s = setup()
  await s.windows.refresh()
  void s.mover.move(W, PREP)
  const second = s.mover.move({ ...W, from: PREP }, LAB)
  await tick()
  expect(s.saves).toHaveLength(1)
  s.saves[0].fail()
  await tick()
  expect([s.box(), s.saves[1].node]).toEqual([2, 2])
  s.saves[1].ok()
  expect([await second, s.box()]).toEqual([true, 2])
})

test('the box it is in already, and a closed popup, leave nothing to undo', () => {
  const s = setup()
  void s.mover.move({ ...W, from: PREP }, PREP)
  expect([s.told, s.mover.undo()]).toEqual([[], null])
  void s.mover.move(W, PREP)
  s.mover.forget()
  expect(s.mover.undo()).toBe(null)
})

test('a delayed pre-save response cannot replace a newer confirmed box', async () => {
  const row = { id: 7, node_id: null } as WindowRow
  let resolve!: (rows: WindowRow[]) => void
  const stale = new Promise<WindowRow[]>((done) => { resolve = done })
  let request = 0
  const windows = windowsProvider({
    fetchWindows: async () => ++request === 1 ? stale : [{ ...row, node_id: 2 }],
    nodeNames: () => new Map(), act: {} as never,
  })
  const slow = windows.refresh()
  windows.place(7, 2)
  windows.settle(7, true)
  await windows.refresh()
  resolve([row])
  await slow
  expect(windows.row('win:7')?.node_id).toBe(2)
})

test('a late failure keeps Undo for a different window and cannot cross a popup session', async () => {
  const s = setup()
  const first = s.mover.move(W, PREP)
  const second = s.mover.move({ ...W, id: 8 }, LAB)
  await tick()
  s.saves[0].fail()
  await first
  expect(s.told.at(-1)?.line?.undo).toBe(true)
  s.mover.forget()
  const count = s.told.length
  s.saves[1].fail()
  await second
  expect(s.told).toHaveLength(count)
})

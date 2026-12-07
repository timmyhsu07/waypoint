import { expect, test } from 'vitest'
import type { NodeRow, Task, WindowRow } from '../api'
import { boxViews, dropTarget, modeLabel } from './boxes'

const win = (
  id: number,
  node_id: number | null,
  mode: WindowRow['mode'],
  focused_ms: number,
  closed_ms: number | null = null,
): WindowRow => ({
  id,
  wid: mode === 'closed' ? null : 100 + id,
  app: 'Code',
  bundle_id: null,
  title: `w${id}`,
  space: 1,
  space_index: 1,
  fullscreen: false,
  mode,
  locked: false,
  node_id,
  pointer: null,
  focused_ms,
  closed_ms,
})
const task = (id: number, node_id: number | null, status: Task['status']) => ({ id, node_id, status }) as Task
const nodes: NodeRow[] = [
  { id: 1, name: 'Research', windows: 3 },
  { id: 2, name: 'Prep', windows: 0 },
]

test('each box lists its open windows latest first, then its closed ones, and counts its open to dos', () => {
  const views = boxViews({
    nodes,
    windows: [
      win(1, 1, 'bar', 10),
      win(2, 1, 'stored', 30),
      win(3, 1, 'closed', 50, 5),
      win(4, 1, 'closed', 60, 9),
    ],
    tasks: [task(1, 1, 'open'), task(2, 1, 'done'), task(3, 2, 'open'), task(4, 2, 'open')],
  })
  expect(views.map((b) => [b.id, b.windows.map((w) => w.id), b.closed, b.todos])).toEqual([
    [1, [2, 1, 4, 3], 2, 1],
    [2, [], 0, 2],
  ])
})

test('windows read OPEN, HIDDEN or CLOSED', () => {
  expect([modeLabel('bar'), modeLabel('stored'), modeLabel('closed')]).toEqual(['OPEN', 'HIDDEN', 'CLOSED'])
})

test('Unsorted comes last, and only when it has windows (a locked closed one counts)', () => {
  expect(boxViews({ nodes, windows: [], tasks: [] }).map((b) => b.id)).toEqual([1, 2])
  expect(boxViews({ nodes, windows: [win(1, null, 'closed', 1)], tasks: [] }).map((b) => b.id)).toEqual([
    1,
    2,
    'unsorted',
  ])
  const views = boxViews({ nodes, windows: [win(1, null, 'bar', 1)], tasks: [task(1, null, 'open')] })
  expect(views.map((b) => [b.id, b.name, b.windows.length])).toEqual([
    [1, 'Research', 0],
    [2, 'Prep', 0],
    ['unsorted', 'Unsorted', 1],
  ])
})

test('dropTarget: the box a dropped window moves to, null for Unsorted, nothing for its own box', () => {
  expect(dropTarget(3, 1)).toBe(3)
  expect(dropTarget(3, null)).toBe(3)
  expect(dropTarget('unsorted', 1)).toBeNull()
  expect(dropTarget(1, 1)).toBeUndefined()
  expect(dropTarget('unsorted', null)).toBeUndefined()
})

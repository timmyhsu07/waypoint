import { expect, test } from 'vitest'
import type { NodeRow, WindowRow } from '../api'
import { nodesProvider } from '../providers/nodes'
import { tasksProvider } from '../providers/tasks'
import type { Provider } from '../providers/types'
import { windowsProvider } from '../providers/windows'
import { boardOf, CELL_ROWS, flatOf, nearest, startOf, type Rect } from './board'
import type { StyleId } from '../styles/styles'
import { colorOf, colorPickFrom, lookOf, lookPickFrom, MATCH } from './looks'

const win = (id: number, node_id: number | null, mode = 'bar', mem_mb = 512) => ({ id, wid: id, app: 'App', title: `w${id}`, node_id, mode, mem_mb, focused_ms: 100 - id, space_index: 1, locked: false }) as unknown as WindowRow
async function board(rows: WindowRow[]) {
  const windows = windowsProvider({ fetchWindows: async () => rows, nodeNames: () => new Map(), act: {} as never })
  const nodes = nodesProvider({ fetchNodes: async () => [{ id: 1, name: 'Prep', windows: 0 }, { id: 2, name: 'Research', windows: 0 }] as NodeRow[], unsortedCount: () => 0, open: () => {} })
  const tasks = tasksProvider({ fetchTasks: async () => [{ id: 9, title: 'Read', status: 'open', node_id: 2, due: null, minutes: null, box: 'Research' }], today: () => '2026-12-30' } as never)
  const commands = { id: 'commands', search: () => [{ key: 'cmd:x', kind: 'command', code: 'COMMAND', title: 'New box' }] } as unknown as Provider
  await Promise.all([windows.refresh(), nodes.refresh(), tasks.refresh()])
  return boardOf({ nodes, windows, tasks, commands })
}
const keys = (es: { item: { key: string } }[]) => es.map((e) => e.item.key)

test('each box has its windows, the open ones by last use first, and its to dos', async () => {
  const b = await board([win(3, 2, 'closed'), win(1, 1), win(2, 2), win(4, null)])
  expect(b.boxes.map((x) => x.name)).toEqual(['Prep', 'Research', 'Unsorted'])
  const r = b.boxes[1]
  expect([keys(r.wins), r.open, r.gb, keys(r.todos)]).toEqual([['win:2', 'win:3'], 1, 0.5, ['task:9']])
  expect((await board([win(1, 1)])).boxes.map((x) => x.name)).toEqual(['Prep', 'Research'])
})

test('the keys go through what each look shows, and start on the window before', async () => {
  const b = await board([win(1, 1), win(2, 2), win(4, null)])
  expect(startOf(b)).toEqual({ at: 2, key: 'win:2' })
  expect(keys(flatOf('boxes', b, 2))).toEqual(['node:1', 'win:1', 'node:2', 'win:2', 'node:unsorted', 'win:4', 'cmd:x'])
  expect(keys(flatOf('columns', b, 2))).toEqual(['node:1', 'node:2', 'node:unsorted', 'win:2', 'task:9'])
  expect(startOf(await board([]))).toEqual({ at: 1, key: undefined })
})

test('a full box in Boxes keeps the first few, so the keys never reach a row that is not drawn', async () => {
  const b = await board([1, 2, 3, 4, 5, 6, 7].map((i) => win(i, 1)))
  expect(flatOf('boxes', b, 1).filter((e) => e.item.kind === 'window')).toHaveLength(CELL_ROWS)
})

test('an arrow goes to what is straight ahead, and stays at an edge', () => {
  const at = (c: number, r: number): Rect => ({ left: c * 100, right: c * 100 + 99, top: r * 50, bottom: r * 50 + 49 })
  const grid = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)]
  expect([nearest(grid, 0, 'right'), nearest(grid, 0, 'down'), nearest(grid, 3, 'left'), nearest(grid, 3, 'up')]).toEqual([1, 2, 2, 1])
  expect([nearest(grid, 0, 'left'), nearest(grid, 3, 'down')]).toEqual([0, 3])
})

test('each design has its own look unless Settings says one', () => {
  expect(['code_editor', 'exchange', 'wireframe', 'contour'].map((d) => lookOf(d as StyleId, MATCH))).toEqual(['list', 'boxes', 'columns', 'list'])
  expect(lookOf('exchange', 'list')).toBe('list')
  expect([lookPickFrom({ popup_look: 'columns' }), lookPickFrom({ popup_look: 'recent' }), lookPickFrom({})]).toEqual(['columns', MATCH, MATCH])
})

test('the color is the app’s unless one is picked, and a gone one falls back to the app’s', () => {
  expect(colorOf(MATCH, 'wireframe', 'ice')).toEqual(['wireframe', 'ice'])
  expect(colorOf('exchange.cobalt', 'wireframe', 'ice')).toEqual(['exchange', 'cobalt'])
  expect(colorOf('exchange.gone', 'wireframe', 'ice')).toEqual(['wireframe', 'ice'])
  expect([colorPickFrom({ popup_color: 'exchange.cobalt' }), colorPickFrom({ popup_color: 'exchange.gone' }), colorPickFrom({})]).toEqual(['exchange.cobalt', MATCH, MATCH])
})

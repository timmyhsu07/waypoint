import { expect, test } from 'vitest'
import type { NodeRow } from './api'
import { viewProvider, type ViewDeps } from './views'

const nodes: NodeRow[] = [
  { id: 1, name: 'RealTorch', windows: 2 },
  { id: 2, name: 'Research', windows: 1 },
]

function deps(over: Partial<ViewDeps> = {}) {
  const calls: unknown[] = []
  const d: ViewDeps = {
    nodes: () => nodes,
    createNode: async (name) => {
      calls.push(['create', name])
      return { id: 9, name, windows: 0 }
    },
    renameNode: async (id, name) => {
      calls.push(['rename', id, name])
      return { id, name, windows: 0 }
    },
    deleteNode: async (id) => {
      calls.push(['delete', id])
      return { moved: 1 }
    },
    patchWindow: async (id, change) => {
      calls.push(['patch', id, change])
    },
    finish: (status, toRoot) => calls.push(['finish', status, toRoot]),
    fail: (message) => calls.push(['fail', message]),
    ...over,
  }
  return { d, calls }
}

const MOVE = { kind: 'move', windowId: 5, title: 'TextEdit · m3-a.txt' } as const

test('move lists categories, Unsorted, and New category for an unknown name', async () => {
  const { d, calls } = deps()
  const p = viewProvider(MOVE, d)
  expect(p.search('', null).map((i) => [i.code, i.title])).toEqual([
    ['BOX', 'RealTorch'],
    ['BOX', 'Research'],
    ['UNSORTED', 'Unsorted'],
  ])
  expect(p.search('realtorch', null).map((i) => i.code)).toEqual(['BOX'])
  expect(p.search('Re', null).at(-1)?.title).toBe('New box: Re')
  expect(p.search('Internships', null).map((i) => [i.code, i.title])).toEqual([
    ['NEW', 'New box: Internships'],
  ])
  const [created] = p.search('Internships', null)
  await p.actions(created)[0].run()
  const [real] = p.search('real', null)
  await p.actions(real)[0].run()
  expect(calls).toEqual([
    ['create', 'Internships'],
    ['patch', 5, { node_id: 9 }],
    ['finish', 'Moved: TextEdit · m3-a.txt → Internships', false],
    ['patch', 5, { node_id: 1 }],
    ['finish', 'Moved: TextEdit · m3-a.txt → RealTorch', false],
  ])
})

test('moving to Unsorted unfiles the window', async () => {
  const { d, calls } = deps()
  const p = viewProvider(MOVE, d)
  const unsorted = p.search('unsorted', null)[0]
  await p.actions(unsorted)[0].run()
  expect(calls).toEqual([
    ['patch', 5, { node_id: null }],
    ['finish', 'Moved: TextEdit · m3-a.txt → Unsorted', false],
  ])
})

test('prompt sends the name and keeps the server message on a refusal', async () => {
  const refused = deps({
    createNode: async () => {
      throw new Error('A box named RealTorch already exists')
    },
  })
  const p = viewProvider({ kind: 'prompt', purpose: 'new-node', title: '' }, refused.d)
  const [blank] = p.search('  ', null)
  await p.actions(blank)[0].run()
  const [taken] = p.search('realtorch', null)
  expect(taken.title).toBe('Create box: realtorch')
  await p.actions(taken)[0].run()
  expect(refused.calls).toEqual([
    ['fail', 'Type a name first'],
    ['fail', 'A box named RealTorch already exists'],
  ])

  const ok = deps()
  const rename = viewProvider({ kind: 'prompt', purpose: 'rename', nodeId: 1, title: 'RealTorch' }, ok.d)
  const [go] = rename.search('Real Torch', null)
  expect(go.title).toBe('Rename RealTorch to Real Torch')
  await rename.actions(go)[0].run()
  expect(ok.calls).toEqual([
    ['rename', 1, 'Real Torch'],
    ['finish', 'Renamed: RealTorch → Real Torch', false],
  ])
})

test('confirm shows the count and deletes', async () => {
  const { d, calls } = deps()
  const p = viewProvider({ kind: 'confirm', nodeId: 1, title: 'RealTorch', windows: 2 }, d)
  const [row] = p.search('anything', null)
  expect(row.title).toBe('Delete RealTorch: its 2 windows move to Unsorted')
  await p.actions(row)[0].run()
  expect(calls).toEqual([
    ['delete', 1],
    ['finish', 'Deleted: RealTorch · 1 window moved to Unsorted', true],
  ])
})

test('view labels say box', () => {
  const { d } = deps()
  expect(viewProvider({ kind: 'prompt', purpose: 'new-node', title: '' }, d).label).toBe('NEW BOX')
  expect(viewProvider({ kind: 'confirm', nodeId: 1, title: 'RealTorch', windows: 2 }, d).label).toBe('DELETE BOX')
  expect(viewProvider({ kind: 'prompt', purpose: 'new-node', title: '' }, d).search('', null)[0].title).toBe(
    'Type a name for the new box',
  )
})

import { expect, test } from 'vitest'
import type { NodeRow } from '../api'
import type { View } from '../nav'
import { nodesProvider } from './nodes'

const nodes: NodeRow[] = [
  { id: 2, name: 'Classes', windows: 0 },
  { id: 1, name: 'RealTorch', windows: 2 },
]

async function loaded(unsorted = 5) {
  const opened: View[] = []
  const p = nodesProvider({
    fetchNodes: async () => nodes,
    unsortedCount: () => unsorted,
    open: (v) => opened.push(v),
  })
  await p.refresh()
  return { p, opened }
}

test('lists categories then Unsorted with counts', async () => {
  const { p } = await loaded(1)
  expect(p.search('', null).map((i) => [i.code, i.title, i.sub])).toEqual([
    ['CATEGORY', 'Classes', '0 windows'],
    ['CATEGORY', 'RealTorch', '2 windows'],
    ['UNSORTED', 'Unsorted', '1 window not in a category yet'],
  ])
  expect(p.search('real', null).map((i) => i.title)).toEqual(['RealTorch'])
  expect(p.names()).toEqual(
    new Map([
      [2, 'Classes'],
      [1, 'RealTorch'],
    ]),
  )
})

test('nothing inside a category', async () => {
  const { p } = await loaded()
  expect(p.search('', { node: 1 })).toEqual([])
  expect(p.search('real', { node: 'unsorted' })).toEqual([])
})

test('Open pushes the category view', async () => {
  const { p, opened } = await loaded()
  const [, real, unsorted] = p.search('', null)
  const [open] = p.actions(real)
  expect([open.label, open.key]).toEqual(['Open', '↵'])
  open.run()
  p.actions(unsorted)[0].run()
  expect(opened).toEqual([
    { kind: 'node', node: 1, title: 'RealTorch' },
    { kind: 'node', node: 'unsorted', title: 'Unsorted' },
  ])
})

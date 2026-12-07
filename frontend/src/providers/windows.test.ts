import { expect, test } from 'vitest'
import type { ActionDeps } from '../actions'
import type { WindowRow } from '../api'
import type { ShellMessage } from '../shell'
import { windowsProvider } from './windows'

const base = {
  bundle_id: null,
  space_index: 1,
  fullscreen: false,
  locked: false,
  node_id: null,
  pointer: null,
  closed_ms: null,
}
const rows: WindowRow[] = [
  { ...base, id: 1, wid: 11, app: 'Code', title: 'waypoint — app.py', space: 4, space_index: 2, mode: 'bar', node_id: 7, focused_ms: 300 },
  { ...base, id: 2, wid: 12, app: 'Google Chrome', title: 'Waypoint docs', space: 3, mode: 'bar', focused_ms: 200 },
  { ...base, id: 3, wid: 13, app: 'Finder', title: '', space: 3, mode: 'stored', focused_ms: 100 },
  {
    ...base,
    id: 4,
    wid: null,
    app: 'TextEdit',
    bundle_id: 'com.apple.TextEdit',
    title: 'Waypoint notes.txt',
    space: null,
    space_index: null,
    mode: 'closed',
    node_id: 7,
    locked: true,
    pointer: 'file:///tmp/notes.txt',
    focused_ms: 900,
    closed_ms: 950,
  },
]
const names = new Map([[7, 'RealTorch']])

function act(sent: ShellMessage[] = []): ActionDeps {
  return {
    post: (m) => sent.push(m),
    patchWindow: async () => {},
    forgetWindow: async () => {},
    open: () => {},
    done: () => {},
  }
}

async function loaded(list: WindowRow[] = rows) {
  const sent: ShellMessage[] = []
  const p = windowsProvider({ fetchWindows: async () => list, nodeNames: () => names, act: act(sent) })
  await p.refresh()
  return { p, sent }
}

test('root blank query shows only On bar windows', async () => {
  const { p } = await loaded()
  expect(p.search('', null).map((i) => i.key)).toEqual(['win:1', 'win:2'])
})

test('a query finds stored and closed windows too', async () => {
  const { p } = await loaded()
  expect(p.search('finder', null).map((i) => i.key)).toEqual(['win:3'])
  expect(p.search('notes', null).map((i) => i.key)).toEqual(['win:4'])
  // Equal scores: live windows before Closed ones, then the most recently focused.
  expect(p.search('way', null).map((i) => i.key)).toEqual(['win:1', 'win:2', 'win:4'])
})

test('category scope lists its windows in every mode', async () => {
  const { p } = await loaded()
  expect(p.search('', { node: 7 }).map((i) => i.key)).toEqual(['win:1', 'win:4'])
  expect(p.search('notes', { node: 7 }).map((i) => i.key)).toEqual(['win:4'])
  expect(p.search('', { node: 8 })).toEqual([])
})

test('Unsorted scope lists unfiled windows', async () => {
  const { p } = await loaded()
  expect(p.search('', { node: 'unsorted' }).map((i) => i.key)).toEqual(['win:2', 'win:3'])
  expect(p.unsortedCount()).toBe(2)
})

test('tags show mode and lock', async () => {
  const { p } = await loaded()
  const items = new Map(
    [...p.search('', { node: 7 }), ...p.search('', { node: 'unsorted' })].map((i) => [i.key, i]),
  )
  expect(items.get('win:1')).toMatchObject({
    code: 'WINDOW',
    title: 'Code · waypoint — app.py',
    sub: 'RealTorch',
    tag: 'OPEN',
    hint: 'S2',
  })
  expect(items.get('win:3')).toMatchObject({ title: 'Finder', sub: 'Unsorted', tag: 'HIDDEN' })
  expect(items.get('win:4')).toMatchObject({ title: 'TextEdit · Waypoint notes.txt', tag: 'CLOSED · LOCK' })
  expect(items.get('win:4')?.hint).toBeUndefined()
})

test('closed rows reopen by pointer', async () => {
  const { p, sent } = await loaded()
  const [reopen] = p.actions(p.search('notes', null)[0])
  expect([reopen.label, reopen.key]).toEqual(['Reopen', '↵'])
  reopen.run()
  const [focus] = p.actions(p.search('', { node: 'unsorted' })[0])
  expect([focus.label, focus.key]).toEqual(['Focus', '↵'])
  focus.run()
  expect(sent).toEqual([
    { type: 'reopen', bundle_id: 'com.apple.TextEdit', pointer: 'file:///tmp/notes.txt' },
    { type: 'focus', wid: 12, space: 3 },
  ])
})

test('a failed fetch keeps the previous rows', async () => {
  let fail = false
  const p = windowsProvider({
    fetchWindows: async () => {
      if (fail) throw new Error('backend down')
      return rows
    },
    nodeNames: () => names,
    act: act(),
  })
  await p.refresh()
  fail = true
  await expect(p.refresh()).rejects.toThrow('backend down')
  expect(p.search('', null)).toHaveLength(2)
})

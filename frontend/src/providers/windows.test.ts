import { expect, test } from 'vitest'
import type { WindowRow } from '../api'
import type { ShellMessage } from '../shell'
import { windowsProvider } from './windows'

const rows: WindowRow[] = [
  { wid: 1, app: 'Code', bundle_id: null, title: 'waypoint — app.py', space: 4, space_index: 2, fullscreen: true, focused_ms: 300 },
  { wid: 2, app: 'Google Chrome', bundle_id: null, title: 'Waypoint docs', space: 3, space_index: 1, fullscreen: false, focused_ms: 200 },
  { wid: 3, app: 'Finder', bundle_id: null, title: '', space: 3, space_index: 1, fullscreen: false, focused_ms: null },
]

async function loaded(list: WindowRow[] = rows) {
  const sent: ShellMessage[] = []
  const p = windowsProvider({ fetchWindows: async () => list, post: (m) => sent.push(m) })
  await p.refresh()
  return { p, sent }
}

test('empty query keeps most-recent-first order', async () => {
  const { p } = await loaded()
  expect(p.search('').map((i) => i.key)).toEqual(['win:1', 'win:2', 'win:3'])
})

test('ranking: word-prefix match first, then recency', async () => {
  const intern = { ...rows[2], wid: 4, app: 'Notion', title: 'Internship tracker', focused_ms: 100 }
  const { p } = await loaded([...rows, intern])
  expect(p.search('way').map((i) => i.key)).toEqual(['win:1', 'win:2'])
  expect(p.search('int').map((i) => i.key)).toEqual(['win:4', 'win:1', 'win:2'])
  const shuffled = await loaded([rows[1], rows[0]])
  expect(shuffled.p.search('way').map((i) => i.key)).toEqual(['win:1', 'win:2'])
})

test('untitled window shows the app name', async () => {
  const { p } = await loaded()
  const finder = p.search('').find((i) => i.key === 'win:3')
  expect(finder?.title).toBe('Finder')
  expect(finder?.sub).toBeUndefined()
})

test('full-screen tag and Space hint', async () => {
  const { p } = await loaded()
  const code = p.search('').find((i) => i.key === 'win:1')
  expect(code?.tag).toBe('FULL')
  expect(code?.hint).toBe('S2')
  expect(code?.sub).toBe('Code')
})

test('Enter posts focus with wid and space', async () => {
  const { p, sent } = await loaded()
  const chrome = p.search('').find((i) => i.key === 'win:2')!
  const [focus] = p.actions(chrome)
  expect(focus.label).toBe('Focus')
  focus.run()
  expect(sent).toEqual([{ type: 'focus', wid: 2, space: 3 }])
})

test('a failed fetch keeps the previous rows', async () => {
  let fail = false
  const p = windowsProvider({
    fetchWindows: async () => {
      if (fail) throw new Error('backend down')
      return rows
    },
    post: () => {},
  })
  await p.refresh()
  fail = true
  await expect(p.refresh()).rejects.toThrow('backend down')
  expect(p.search('')).toHaveLength(3)
})

import { expect, test } from 'vitest'
import type { TabActionDeps } from '../actions'
import type { TabRow } from '../api'
import { tabHost, tabsProvider, tabTitle } from './tabs'

const tab = (over: Partial<TabRow> = {}): TabRow => ({
  id: 1,
  window_id: 1,
  index: 0,
  title: 'Docs',
  url: 'https://a.dev/docs',
  active: false,
  pinned: false,
  audible: false,
  last_accessed: null,
  ...over,
})

const act: TabActionDeps = {
  focusTab: async () => {},
  closeTab: async () => {},
  post: () => {},
  done: () => {},
}

async function provider(tabs: TabRow[], connected = true) {
  const p = tabsProvider({ fetchTabs: async () => ({ connected, tabs }), act })
  await p.refresh()
  return p
}

test('tabs show only at the root, and only when typing', async () => {
  const p = await provider([tab()])
  expect(p.search('', null)).toEqual([])
  expect(p.search('  ', null)).toEqual([])
  expect(p.search('docs', { node: 1 })).toEqual([])
  expect(p.search('docs', null)).toHaveLength(1)
})

test('a tab matches by title or host, best first, then most recent', async () => {
  const p = await provider([
    tab({ id: 1, title: 'Notes on dumap', last_accessed: 30 }), // inside a word: weaker, though most recent
    tab({ id: 2, title: 'UMAP paper', last_accessed: 5 }),
    tab({ id: 3, title: 'Recent umap notes', last_accessed: 20 }),
    tab({ id: 4, title: 'Issue 42', url: 'https://github.com/x/y/issues/42' }),
    tab({ id: 5, title: 'Unrelated' }),
  ])
  expect(p.search('umap', null).map((i) => i.key)).toEqual(['tab:3', 'tab:2', 'tab:1'])
  expect(p.search('github', null).map((i) => i.key)).toEqual(['tab:4'])
})

test('a row shows title, host and PINNED', async () => {
  const p = await provider([tab({ pinned: true }), tab({ id: 2, title: 'Docs two' })])
  const [pinned, plain] = p.search('docs', null)
  expect([pinned.code, pinned.title, pinned.sub, pinned.tag, pinned.kind]).toEqual(['TAB', 'Docs', 'a.dev', 'PINNED', 'tab'])
  expect([plain.tag, plain.hint]).toEqual([undefined, undefined])
})

test('an untitled tab shows its URL; a file tab shows file', () => {
  expect(tabTitle(tab({ title: '  ', url: 'https://b.dev/x' }))).toBe('https://b.dev/x')
  expect(tabHost('file:///Users/me/m4tab.html')).toBe('file')
  expect(tabHost('chrome://extensions/')).toBe('extensions')
  expect(tabHost('not a url')).toBe('')
})

test('without the extension there are no tabs', async () => {
  const p = await provider([tab()], false)
  expect(p.search('docs', null)).toEqual([])
})

test('at most 50 tab rows', async () => {
  const p = await provider(Array.from({ length: 80 }, (_, i) => tab({ id: i, title: `Docs ${i}` })))
  expect(p.search('docs', null)).toHaveLength(50)
})

test('1,000 tabs search in under 20 ms', async () => {
  const p = await provider(
    Array.from({ length: 1000 }, (_, i) =>
      tab({ id: i, title: i % 2 ? `Issue ${i} · waypoint` : `Pull request ${i}`, url: `https://github.com/x/${i}` }),
    ),
  )
  const runs: number[] = []
  for (let r = 0; r < 20; r++) {
    const t0 = performance.now()
    p.search('iss way', null)
    runs.push(performance.now() - t0)
  }
  runs.sort((a, b) => a - b)
  expect(runs[10]).toBeLessThan(20)
})

import { expect, test } from 'vitest'
import { relevantChange, snapshot } from './tabs.js'

test('snapshot keeps the fields Waypoint uses and leaves out incognito tabs', () => {
  const tabs = [
    { id: 7, windowId: 2, index: 0, title: 'Docs', url: 'https://a.dev/x', active: true, pinned: false,
      audible: false, lastAccessed: 1733300000000, incognito: false, favIconUrl: 'f' },
    { id: 8, windowId: 3, index: 0, title: 'Private', url: 'https://b.dev', active: true, pinned: false, incognito: true },
  ]
  expect(snapshot(tabs)).toEqual([{ id: 7, window_id: 2, index: 0, title: 'Docs', url: 'https://a.dev/x',
    active: true, pinned: false, audible: false, last_accessed: 1733300000000 }])
})

test('a loading tab reports its pending URL and an empty title', () => {
  expect(snapshot([{ id: 1, windowId: 1, index: 0, pendingUrl: 'https://c.dev', active: false, pinned: false }])[0])
    .toMatchObject({ url: 'https://c.dev', title: '', audible: false, last_accessed: null })
})

test('a tab without an id is left out', () => {
  expect(snapshot([{ windowId: 1, index: 0, title: 'x', url: 'https://d.dev', active: false, pinned: false }])).toEqual([])
})

test('relevantChange: title, url, pinned and audible count; status and favicon do not', () => {
  expect([{ title: 'a' }, { url: 'b' }, { pinned: true }, { audible: true }].every(relevantChange)).toBe(true)
  expect([{ status: 'loading' }, { favIconUrl: 'x' }].some(relevantChange)).toBe(false)
})

import { expect, test } from 'vitest'
import { relevantChange, runCommand, snapshot } from './tabs.js'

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

/** A stand-in for the chrome API that records each call. */
function fakeApi({ gone = false } = {}) {
  const calls = []
  const api = {
    tabs: {
      get: async (id) => {
        calls.push(['tabs.get', id])
        if (gone) throw new Error(`No tab with id: ${id}.`)
        return { id, windowId: 2 }
      },
      update: async (id, props) => void calls.push(['tabs.update', id, props]),
      remove: async (id) => {
        calls.push(['tabs.remove', id])
        if (gone) throw new Error(`No tab with id: ${id}.`)
      },
    },
    windows: { update: async (id, props) => void calls.push(['windows.update', id, props]) },
  }
  return { api, calls }
}

test('focus makes the tab active, then focuses its window', async () => {
  const { api, calls } = fakeApi()
  expect(await runCommand({ type: 'focus', id: 1, tab_id: 7 }, api)).toEqual({ type: 'result', id: 1, ok: true })
  expect(calls).toEqual([['tabs.get', 7], ['tabs.update', 7, { active: true }], ['windows.update', 2, { focused: true }]])
})

test('a tab that no longer exists answers Tab is gone', async () => {
  const { api } = fakeApi({ gone: true })
  expect(await runCommand({ type: 'focus', id: 2, tab_id: 7 }, api)).toEqual({ type: 'result', id: 2, ok: false, error: 'Tab is gone' })
  expect(await runCommand({ type: 'close', id: 3, tab_id: 7 }, api)).toEqual({ type: 'result', id: 3, ok: false, error: 'Tab is gone' })
})

test('close removes the tab', async () => {
  const { api, calls } = fakeApi()
  expect(await runCommand({ type: 'close', id: 4, tab_id: 7 }, api)).toEqual({ type: 'result', id: 4, ok: true })
  expect(calls).toEqual([['tabs.remove', 7]])
})

test('an unknown command is refused', async () => {
  const { api, calls } = fakeApi()
  expect(await runCommand({ type: 'paint', id: 5, tab_id: 7 }, api)).toEqual({ type: 'result', id: 5, ok: false, error: 'Unknown command' })
  expect(calls).toEqual([])
})

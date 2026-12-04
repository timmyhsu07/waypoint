import { expect, test } from 'vitest'
import { CHROME, LOCKED, nodeActions, panelKey, tabActions, windowActions, type ActionDeps, type TabActionDeps } from './actions'
import type { NodeRow, TabRow, WindowRow } from './api'
import type { Action } from './providers/types'

const row = (over: Partial<WindowRow> = {}): WindowRow => ({
  id: 5,
  wid: 55,
  app: 'TextEdit',
  bundle_id: 'com.apple.TextEdit',
  title: 'm3-a.txt',
  space: 16,
  space_index: 6,
  fullscreen: false,
  mode: 'bar',
  locked: false,
  node_id: null,
  pointer: 'file:///tmp/m3-a.txt',
  focused_ms: 1,
  closed_ms: null,
  ...over,
})

function deps() {
  const calls: unknown[] = []
  const d: ActionDeps = {
    post: (m) => calls.push(['post', m]),
    patchWindow: async (id, change) => {
      calls.push(['patch', id, change])
    },
    forgetWindow: async (id) => {
      calls.push(['forget', id])
    },
    open: (v) => calls.push(['open', v]),
    done: (status) => calls.push(['done', status]),
  }
  return { d, calls }
}

const shape = (actions: Action[]) => actions.map((a) => `${a.key} ${a.label}`)

test('On bar window actions and keys', async () => {
  const { d, calls } = deps()
  const actions = windowActions(row(), d)
  expect(shape(actions)).toEqual(['↵ Focus', 'S Store', 'C Close', 'L Lock', 'M Move to category'])
  await actions[1].run()
  await actions[2].run()
  expect(calls).toEqual([
    ['post', { type: 'store', wid: 55 }],
    ['done', 'Store: TextEdit · m3-a.txt'],
    ['post', { type: 'close', wid: 55 }],
    ['done', 'Close: TextEdit · m3-a.txt'],
  ])
})

test('stored window has no Store', () => {
  expect(shape(windowActions(row({ mode: 'stored' }), deps().d))).toEqual([
    '↵ Focus',
    'C Close',
    'L Lock',
    'M Move to category',
  ])
})

test('closed window reopens and can be forgotten', async () => {
  const { d, calls } = deps()
  const actions = windowActions(row({ mode: 'closed', wid: null, space: null }), d)
  expect(shape(actions)).toEqual(['↵ Reopen', 'L Lock', 'M Move to category', 'F Forget'])
  await actions[0].run()
  const hit = panelKey(actions, 'f')
  expect(hit).toEqual({ run: actions[3] })
  await actions[3].run()
  expect(calls).toEqual([
    ['post', { type: 'reopen', bundle_id: 'com.apple.TextEdit', pointer: 'file:///tmp/m3-a.txt' }],
    ['forget', 5],
    ['done', 'Forget: TextEdit · m3-a.txt'],
  ])
})

test('locked window refuses Store and Close', () => {
  const { d, calls } = deps()
  const actions = windowActions(row({ locked: true }), d)
  expect(panelKey(actions, 's')).toEqual({ refused: LOCKED })
  expect(panelKey(actions, 'C')).toEqual({ refused: 'Locked: press L to unlock' })
  expect(panelKey(windowActions(row({ locked: true, mode: 'closed', wid: null }), d), 'f')).toEqual({
    refused: LOCKED,
  })
  expect(calls).toEqual([])
})

test('L shows Unlock on a locked window', async () => {
  const { d, calls } = deps()
  const lock = windowActions(row({ locked: true }), d).find((a) => a.key === 'L')!
  expect(lock.label).toBe('Unlock')
  await lock.run()
  expect(calls).toEqual([
    ['patch', 5, { locked: false }],
    ['done', 'Unlock: TextEdit · m3-a.txt'],
  ])
})

test('letters match in any case and unknown letters do nothing', async () => {
  const { d, calls } = deps()
  const actions = windowActions(row(), d)
  expect(panelKey(actions, 'm')).toEqual({ run: actions[4] })
  await actions[4].run()
  expect(calls).toEqual([['open', { kind: 'move', windowId: 5, title: 'TextEdit · m3-a.txt' }]])
  expect(panelKey(actions, 'x')).toBeNull()
  expect(panelKey(actions, 'Enter')).toBeNull()
})

test('Unsorted can only be opened', () => {
  const { d, calls } = deps()
  expect(shape(nodeActions('unsorted', d))).toEqual(['↵ Open'])
  const node: NodeRow = { id: 3, name: 'RealTorch', windows: 2 }
  const actions = nodeActions(node, d)
  expect(shape(actions)).toEqual(['↵ Open', 'R Rename', 'D Delete'])
  actions.forEach((a) => a.run())
  expect(calls).toEqual([
    ['open', { kind: 'node', node: 3, title: 'RealTorch' }],
    ['open', { kind: 'prompt', purpose: 'rename', nodeId: 3, title: 'RealTorch' }],
    ['open', { kind: 'confirm', nodeId: 3, title: 'RealTorch', windows: 2 }],
  ])
})

const docsTab: TabRow = {
  id: 7,
  window_id: 2,
  index: 3,
  title: 'Docs',
  url: 'https://a.dev/docs',
  active: false,
  pinned: false,
  audible: false,
  last_accessed: null,
}

function tabDeps(focus: () => Promise<void> = async () => {}) {
  const calls: unknown[] = []
  const d: TabActionDeps = {
    focusTab: async (id) => {
      calls.push(['focusTab', id])
      await focus()
    },
    closeTab: async (id) => {
      calls.push(['closeTab', id])
    },
    post: (m) => calls.push(['post', m]),
    done: (status) => calls.push(['done', status]),
  }
  return { d, calls }
}

test('tab actions are Focus, Close, Copy link', () => {
  const actions = tabActions(docsTab, tabDeps().d)
  expect(shape(actions)).toEqual(['↵ Focus', 'C Close', 'U Copy link'])
  expect(actions.map((a) => a.id)).toEqual(['focus', 'close', 'copy'])
})

test('Focus asks Chrome first, then activates Chrome', async () => {
  const { d, calls } = tabDeps()
  await tabActions(docsTab, d)[0].run()
  expect(calls).toEqual([['focusTab', 7], ['post', { type: 'activate', bundle_id: 'com.google.Chrome' }]])
  expect(CHROME).toBe('com.google.Chrome')
})

test('a refused focus keeps the HUD up', async () => {
  const { d, calls } = tabDeps(async () => {
    throw new Error('Tab is gone')
  })
  await expect(tabActions(docsTab, d)[0].run()).rejects.toThrow('Tab is gone')
  expect(calls).toEqual([['focusTab', 7]])
})

test('Copy link posts the URL and reports', async () => {
  const { d, calls } = tabDeps()
  await tabActions(docsTab, d)[2].run()
  expect(calls).toEqual([['post', { type: 'copy', text: 'https://a.dev/docs' }], ['done', 'Copied: Docs']])
})

test('Close closes the tab and reports', async () => {
  const { d, calls } = tabDeps()
  await tabActions(docsTab, d)[1].run()
  expect(calls).toEqual([['closeTab', 7], ['done', 'Close: Docs']])
})

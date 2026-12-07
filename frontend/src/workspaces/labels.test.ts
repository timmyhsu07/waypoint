import { expect, test } from 'vitest'
import { afterClose, afterOpen, closeSummary, host, nextPark, openSummary, parkHint, parkLabel } from './labels'

test('nextPark cycles close, sleep, live', () => {
  expect(nextPark('close')).toBe('sleep')
  expect(nextPark('sleep')).toBe('live')
  expect(nextPark('live')).toBe('close')
  expect(['close', 'sleep', 'live'].map((m) => parkLabel(m as 'close'))).toEqual(['CLOSE', 'SLEEP', 'LIVE'])
})

test('host shows where a page is', () => {
  expect(host('https://docs.python.org/3/library/asyncio.html')).toBe('docs.python.org')
  expect(host('http://localhost:8080/notebooks/a.ipynb')).toBe('localhost:8080')
  expect(host('https://www.example.com/')).toBe('example.com')
  expect(host('not a url')).toBe('')
})

test('afterOpen reopens the closed windows, then brings Chrome forward when tabs opened', () => {
  const reopen = [{ bundle_id: 'com.apple.TextEdit', pointer: 'file:///tmp/a.txt' }]
  expect(afterOpen({ opened: 2, reused: 1, window_id: 9, restored: false, note: null, reopen })).toEqual([
    { type: 'reopen', bundle_id: 'com.apple.TextEdit', pointer: 'file:///tmp/a.txt' },
    { type: 'activate', bundle_id: 'com.google.Chrome' },
  ])
  expect(afterOpen({ opened: 0, reused: 0, window_id: null, restored: false, note: null, reopen })).toEqual([
    { type: 'reopen', bundle_id: 'com.apple.TextEdit', pointer: 'file:///tmp/a.txt' },
  ])
})

test('afterClose closes the windows the backend listed, then quits the apps it listed', () => {
  const r = { saved: 0, closed: 0, slept: 0, live: 0, kept: false, close_wids: [3, 4], quit_wids: [7] }
  expect(afterClose(r)).toEqual([
    { type: 'close', wid: 3 },
    { type: 'close', wid: 4 },
    { type: 'quit', wid: 7 },
  ])
})

const none = { opened: 0, reused: 0, window_id: null, restored: false, note: null, reopen: [] }

test('openSummary says how the Chrome window came back and what else opened', () => {
  expect(openSummary({ ...none, window_id: 2 })).toBe('Chrome window back')
  expect(openSummary({ ...none, window_id: 5, opened: 4, restored: true })).toBe('Chrome window restored, 4 tabs')
  expect(openSummary({ ...none, window_id: 5, opened: 2, reused: 1 })).toBe('Opened 3 tabs')
  const reopen = [
    { bundle_id: 'com.microsoft.VSCode', pointer: 'file:///p/RealTorch' },
    { bundle_id: 'com.openai.codex', pointer: null },
    { bundle_id: 'com.anthropic.claudefordesktop', pointer: null },
  ]
  expect(openSummary({ ...none, reopen, note: 'Stopped at 3' })).toBe(
    'Reopened 1 window, launched 2 apps · Left off: Stopped at 3',
  )
  expect(openSummary(none)).toBe('Nothing to open')
})

test('closeSummary names the tabs, where the Chrome window went, and the windows and apps', () => {
  const r = { saved: 4, closed: 0, slept: 3, live: 1, kept: true, close_wids: [1, 2], quit_wids: [3] }
  expect(closeSummary('Research', r)).toBe(
    'Closed Research · Tabs: 3 asleep, 1 kept live · Chrome window minimized · 2 windows closed · 1 app quit',
  )
  const gone = { saved: 2, closed: 2, slept: 0, live: 0, kept: false, close_wids: [], quit_wids: [] }
  expect(closeSummary('Research', gone)).toBe('Closed Research · Tabs: 2 closed · Chrome window closed')
  const nothing = { saved: 0, closed: 0, slept: 0, live: 0, kept: false, close_wids: [], quit_wids: [] }
  expect(closeSummary('Research', nothing)).toBe('Closed Research')
})

test('parkHint says what each mode does to a tab', () => {
  expect(parkHint('close')).toBe('closed; Open all brings it back')
  expect(parkHint('sleep')).toBe('unloaded, stays in its window')
  expect(parkHint('live')).toBe('stays loaded, in its window')
})

import { expect, test } from 'vitest'
import {
  appTarget,
  cmdK,
  DEFAULT_PAGE,
  isPageId,
  onAppShow,
  onShow,
  PAGES,
  pageEsc,
  syncLine,
  targetEvent,
} from './pages'
import { clock, footerDate, hourLabel, mailTime } from './time'

test('the nav lists the built pages, Map first, Notes after Workspaces; Today stays the default', () => {
  expect(PAGES).toEqual([
    { id: 'map', label: 'Map' },
    { id: 'today', label: 'Today' },
    { id: 'workspaces', label: 'Workspaces' },
    { id: 'notes', label: 'Notes' },
    { id: 'inbox', label: 'Inbox' },
    { id: 'calendar', label: 'Calendar' },
    { id: 'prep', label: 'Prep' },
    { id: 'sync', label: 'Sync' },
    { id: 'models', label: 'Models' },
  ])
  expect(DEFAULT_PAGE).toBe('today')
  expect(isPageId('models')).toBe(true)
  expect(isPageId('calendar')).toBe(true)
  expect(isPageId('today')).toBe(true)
  expect(isPageId('map')).toBe(true)
  expect(isPageId('prep')).toBe(true)
  expect(isPageId('workspaces')).toBe(true)
  expect(isPageId('notes')).toBe(true)
  expect(isPageId('settings')).toBe(false)
  expect(isPageId(undefined)).toBe(false)
})

test('a new day lands on Today without the palette', () => {
  const day = { handoff: false, today: '2026-12-05' }
  expect(onShow({ ...day, page: 'inbox', lastDay: '2026-12-04' })).toEqual({ page: 'today', palette: false })
  expect(onShow({ ...day, page: 'calendar', lastDay: null })).toEqual({ page: 'today', palette: false })
})

test('the same day keeps the palette over the last page', () => {
  expect(onShow({ page: 'calendar', handoff: false, lastDay: '2026-12-05', today: '2026-12-05' })).toEqual({
    page: 'calendar',
    palette: true,
  })
})

test('a hand-off still returns to its page', () => {
  expect(onShow({ page: 'inbox', handoff: true, lastDay: '2026-12-05', today: '2026-12-05' })).toEqual({
    page: 'inbox',
    palette: false,
  })
})

test('Esc at the empty root closes the palette', () => {
  expect(pageEsc(true, true, true)).toBe('close-palette')
  expect(pageEsc(true, true, false)).toBe('palette') // the palette clears its query first
  expect(pageEsc(true, false, true)).toBe('palette') // and goes back a view first
})

test('Esc on a page hides', () => {
  expect(pageEsc(false, true, true)).toBe('hide')
})

test('Esc in a field leaves the field', () => {
  expect(pageEsc(false, true, true, true)).toBe('blur')
  expect(pageEsc(true, true, true, true)).toBe('close-palette') // the palette's own field is the palette's
})

test('⌘K on a page opens the palette', () => {
  expect(cmdK(false)).toBe('open-palette')
  expect(cmdK(true)).toBe('actions')
})

test('the footer shows 12-hour time and the dotted date with the weekday (B1)', () => {
  expect(clock(new Date(2026, 11, 5, 9, 4))).toBe('9:04 AM')
  expect(clock(new Date(2026, 11, 5, 23, 59))).toBe('11:59 PM')
  expect(clock(new Date(2026, 11, 5, 0, 30))).toBe('12:30 AM')
  expect(clock(new Date(2026, 11, 5, 12, 0))).toBe('12:00 PM')
  expect([0, 8, 12, 13, 22].map(hourLabel)).toEqual(['12 AM', '8 AM', '12 PM', '1 PM', '10 PM'])
  expect(footerDate(new Date(2026, 11, 5, 9, 4))).toBe('2026.12.05 SAT')
  expect(footerDate(new Date(2027, 0, 1))).toBe('2027.01.01 FRI')
})

test('the footer says how Google is doing', () => {
  const base = {
    client: true,
    connected: true,
    connecting: false,
    email: 'someone@example.com',
    error: null,
    syncing: false,
    paused: false,
    last_sync: new Date(2026, 11, 5, 14, 2).getTime(),
    last_error: null,
  }
  expect(syncLine(null)).toEqual({ text: 'Backend down', down: true })
  expect(syncLine({ ...base, connected: false, last_error: 'Google not connected' })).toEqual({
    text: 'Google not connected',
    down: true,
  })
  expect(syncLine({ ...base, connected: false, error: 'Google sign-in failed: access_denied' })).toEqual({
    text: 'Google sign-in failed: access_denied',
    down: true,
  })
  expect(syncLine({ ...base, connected: false, connecting: true })).toEqual({ text: 'Signing in to Google', down: false })
  expect(syncLine({ ...base, syncing: true })).toEqual({ text: 'Syncing', down: false })
  expect(syncLine({ ...base, last_error: 'Sync failed: backendError' })).toEqual({
    text: 'Sync failed: backendError',
    down: true,
  })
  expect(syncLine(base)).toEqual({ text: 'Synced 2:02 PM', down: false })
  expect(syncLine({ ...base, last_sync: null })).toEqual({ text: '', down: false })
})

test('mail times: the time today, the weekday this week, then the date', () => {
  const now = new Date(2026, 11, 5, 12, 0) // Sat
  expect(mailTime(new Date(2026, 11, 5, 0, 30).getTime(), now)).toBe('12:30 AM')
  expect(mailTime(new Date(2026, 11, 4, 23, 59).getTime(), now)).toBe('FRI')
  expect(mailTime(new Date(2026, 10, 30, 9, 0).getTime(), now)).toBe('MON')
  expect(mailTime(new Date(2026, 10, 29, 0, 0).getTime(), now)).toBe('SUN')
  expect(mailTime(new Date(2026, 10, 28, 23, 59).getTime(), now)).toBe('11.28')
  expect(mailTime(new Date(2025, 11, 31, 9, 0).getTime(), now)).toBe('2025.12.31')
})

test('appTarget: a page event as the deep link fields Waypoint.app opens on', () => {
  expect(appTarget({ type: 'page', page: 'inbox', thread: 't1' })).toEqual({ page: 'inbox', id: 't1' })
  expect(appTarget({ type: 'page', page: 'prep', prefill: 'two-sum' })).toEqual({ page: 'prep', id: 'two-sum' })
  expect(appTarget({ type: 'page', page: 'workspaces', box: 4 })).toEqual({ page: 'workspaces', id: '4' })
  expect(appTarget({ type: 'page', page: 'today' })).toEqual({ page: 'today' })
})

test('targetEvent: a deep link opens only known pages, each id checked for its page', () => {
  expect(targetEvent(null)).toBeNull()
  expect(targetEvent(undefined)).toBeNull()
  expect(targetEvent({})).toBeNull()
  expect(targetEvent({ page: 'inbox', id: '18c2f' })).toEqual({ type: 'page', page: 'inbox', thread: '18c2f' })
  expect(targetEvent({ page: 'prep', id: 'two-sum' })).toEqual({ type: 'page', page: 'prep', prefill: 'two-sum' })
  expect(targetEvent({ page: 'workspaces', id: '4' })).toEqual({ type: 'page', page: 'workspaces', box: 4 })
  expect(targetEvent({ page: 'workspaces', id: 'x' })).toEqual({ type: 'page', page: 'workspaces' })
  expect(targetEvent({ page: 'inbox', id: 'a"b' })).toEqual({ type: 'page', page: 'inbox' })
  expect(targetEvent({ page: 'prep', id: 'Two Sum' })).toEqual({ type: 'page', page: 'prep' })
  expect(targetEvent({ page: 'calendar', id: '9' })).toEqual({ type: 'page', page: 'calendar' })
  expect(targetEvent({ page: 'nope' })).toEqual({ type: 'page', page: 'map' })
  expect(targetEvent({ page: 3 })).toEqual({ type: 'page', page: 'map' })
  // Settings is not a page: it opens over the last one, and no id goes with it.
  expect(targetEvent({ page: 'settings', id: 'x' })).toEqual({ type: 'settings', open: true })
})

test('onAppShow: a deep link wins, then the first show of a day lands on Today', () => {
  const link = { type: 'page', page: 'inbox' } as const
  expect(onAppShow({ page: 'prep', lastDay: '2026-12-05', today: '2026-12-06', target: link })).toBe('inbox')
  expect(onAppShow({ page: 'prep', lastDay: '2026-12-05', today: '2026-12-06', target: null })).toBe('today')
  expect(onAppShow({ page: 'prep', lastDay: '2026-12-05', today: '2026-12-06', target: { type: 'settings', open: true } })).toBe('prep')
  expect(onAppShow({ page: 'prep', lastDay: null, today: '2026-12-06', target: null })).toBe('today')
  expect(onAppShow({ page: 'prep', lastDay: '2026-12-06', today: '2026-12-06', target: null })).toBe('prep')
})

import { expect, test } from 'vitest'
import { cmdK, DEFAULT_PAGE, isPageId, onShow, PAGES, pageEsc, syncLine } from './pages'
import { clock, footerDate, mailTime } from './time'

test('the nav lists the built pages, Inbox first', () => {
  expect(PAGES).toEqual([
    { id: 'inbox', label: 'Inbox' },
    { id: 'calendar', label: 'Calendar' },
  ])
  expect(DEFAULT_PAGE).toBe('inbox')
  expect(isPageId('calendar')).toBe(true)
  expect(isPageId('map')).toBe(false)
  expect(isPageId(undefined)).toBe(false)
})

test('the hotkey opens the palette over the last page', () => {
  expect(onShow({ page: 'calendar', handoff: false })).toEqual({ page: 'calendar', palette: true })
})

test('after a hand-off the page comes back without the palette', () => {
  expect(onShow({ page: 'inbox', handoff: true })).toEqual({ page: 'inbox', palette: false })
})

test('Esc at the empty root closes the palette', () => {
  expect(pageEsc(true, true, true)).toBe('close-palette')
  expect(pageEsc(true, true, false)).toBe('palette') // the palette clears its query first
  expect(pageEsc(true, false, true)).toBe('palette') // and goes back a view first
})

test('Esc on a page hides', () => {
  expect(pageEsc(false, true, true)).toBe('hide')
})

test('⌘K on a page opens the palette', () => {
  expect(cmdK(false)).toBe('open-palette')
  expect(cmdK(true)).toBe('actions')
})

test('the footer shows 24-hour time and the dotted date with the weekday', () => {
  expect(clock(new Date(2026, 11, 5, 9, 4))).toBe('09:04')
  expect(clock(new Date(2026, 11, 5, 23, 59))).toBe('23:59')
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
  expect(syncLine(base)).toEqual({ text: 'Synced 14:02', down: false })
  expect(syncLine({ ...base, last_sync: null })).toEqual({ text: '', down: false })
})

test('mail times: HH:MM today, the weekday this week, then the date', () => {
  const now = new Date(2026, 11, 5, 12, 0) // Sat
  expect(mailTime(new Date(2026, 11, 5, 0, 30).getTime(), now)).toBe('00:30')
  expect(mailTime(new Date(2026, 11, 4, 23, 59).getTime(), now)).toBe('FRI')
  expect(mailTime(new Date(2026, 10, 30, 9, 0).getTime(), now)).toBe('MON')
  expect(mailTime(new Date(2026, 10, 29, 0, 0).getTime(), now)).toBe('SUN')
  expect(mailTime(new Date(2026, 10, 28, 23, 59).getTime(), now)).toBe('11.28')
  expect(mailTime(new Date(2025, 11, 31, 9, 0).getTime(), now)).toBe('2025.12.31')
})

import { expect, it } from 'vitest'
import { hours, lastText, nextText, startsText, syncedText, type Daily, type SyncRow } from './sync'

const now = new Date(2027, 0, 5, 9, 30).getTime()
const daily = (over: Partial<Daily> = {}): Daily => ({ on: true, at: '00:00', started: true, from: '2027-01-01', ...over })

it('says when each source comes next', () => {
  expect(nextText('mail', daily(), now)).toBe('Tomorrow, 12:00 AM')
  expect(nextText('prep', daily({ at: '18:30' }), now)).toBe('Today, 6:30 PM')
  expect(nextText('mail', daily({ on: false }), now)).toBe('Only when you press Sync')
  expect(nextText('calendar', daily({ on: false, started: false }), now)).toBe('Every 3 minutes until January 1')
  expect(nextText('prep', daily({ started: false }), now)).toBe('January 1, 12:00 AM')
  expect([startsText(daily()), startsText(daily({ started: false }))]).toEqual(['Every day', 'January 1, 2027'])
})

it('offers every hour, and a saved time between two', () => {
  expect(hours('00:00')).toHaveLength(24)
  expect(hours('06:30').slice(6, 8)).toEqual(['06:00', '06:30'])
})

it('tells a page when its data came', () => {
  const row = (over: Partial<SyncRow> = {}): SyncRow => ({ id: 'mail', when: '8:00 AM', said: 'x', ok: true, busy: false, ...over })
  expect(syncedText(row())).toBe('Synced 8:00 AM')
  expect(syncedText(row({ when: '' }))).toBe('Not synced yet')
  expect(syncedText(row({ ok: false }))).toBe('Last sync failed, 8:00 AM')
  expect(syncedText(row({ ok: false, when: '', said: 'Google not connected' }))).toBe('Google not connected')
  expect(syncedText(row({ id: 'story', busy: true }))).toBe('Checking')
  expect(syncedText(undefined)).toBe('')
  expect(lastText(row({ said: '3 threads changed' }))).toBe('8:00 AM, 3 threads changed')
  expect(lastText(row({ ok: false, said: 'offline' }))).toBe('Failed, 8:00 AM, offline')
  // Nothing was tried: not a failed sync.
  expect(lastText(row({ id: 'sheet', ok: false, when: '', said: 'Not linked' }))).toBe('Not linked')
  expect(lastText(row({ id: 'story', when: 'Sat', said: '' }))).toBe('Checked Sat')
})

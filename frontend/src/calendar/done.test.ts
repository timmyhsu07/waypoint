import { describe, expect, it } from 'vitest'
import { doneState } from './done'

const base = { end: '2026-12-03T15:00:00', all_day: false }
const at = (s: string) => new Date(s).getTime()

describe('doneState', () => {
  it('is done when marked, even if upcoming', () => {
    expect(doneState({ ...base, done: true }, at('2026-12-01T09:00:00'))).toBe('done')
  })
  it('is past after its end, not at it', () => {
    expect(doneState(base, at('2026-12-03T15:00:01'))).toBe('past')
    expect(doneState(base, at('2026-12-03T15:00:00'))).toBeNull()
    expect(doneState(base, at('2026-12-03T14:00:00'))).toBeNull()
  })
  it('keeps an all-day event until its end date', () => {
    const e = { end: '2026-12-04', all_day: true }
    expect(doneState(e, at('2026-12-03T23:00:00'))).toBeNull()
    expect(doneState(e, at('2026-12-04T00:00:01'))).toBe('past')
  })
})

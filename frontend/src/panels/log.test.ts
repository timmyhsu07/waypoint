import { expect, test } from 'vitest'
import type { RunLogRow } from '../api'
import { logRows } from './log'

const at = (iso: string) => new Date(iso).toISOString()

test('logRows names syncs and model calls', () => {
  const runs: RunLogRow[] = [
    {
      ts: at('2026-12-06T20:14:00'),
      job: 'sync_gmail',
      feature_id: 'O1',
      model: null,
      tokens: 0,
      result: '3 threads changed',
      error: null,
      ok: true,
    },
    {
      ts: at('2026-12-06T20:02:00'),
      job: 'triage',
      feature_id: 'C1',
      model: 'claude-haiku-5-5',
      tokens: 1234,
      result: '25 labeled',
      error: null,
      ok: true,
    },
    {
      ts: at('2026-12-06T19:30:00'),
      job: 'triage',
      feature_id: 'C1',
      model: null,
      tokens: 0,
      result: null,
      error: 'Claude Pro at its limit',
      ok: false,
    },
    {
      ts: at('2026-12-06T19:00:00'),
      job: 'sync_calendar',
      feature_id: 'O1',
      model: null,
      tokens: 0,
      result: '2 calendars, 9 events',
      error: null,
      ok: true,
    },
  ]
  expect(logRows(runs)).toEqual([
    { t: '8:14 PM', a: 'SYNC', m: 'GMAIL · 3 threads changed', down: false },
    { t: '8:02 PM', a: 'TRIAGE', m: '1.2K tok · 25 labeled', down: false },
    { t: '7:30 PM', a: 'TRIAGE', m: 'Claude Pro at its limit', down: true },
    { t: '7:00 PM', a: 'SYNC', m: 'CALENDAR · 2 calendars, 9 events', down: false },
  ])
})

test('logRows names other jobs by their own name', () => {
  const runs: RunLogRow[] = [
    {
      ts: at('2026-12-06T09:05:00'),
      job: 'story_internships',
      feature_id: 'G7',
      model: null,
      tokens: 0,
      result: null,
      error: null,
      ok: true,
    },
  ]
  expect(logRows(runs)).toEqual([{ t: '9:05 AM', a: 'STORY INTERNSHIPS', m: 'done', down: false }])
})

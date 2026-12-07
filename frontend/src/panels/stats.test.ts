import { expect, test } from 'vitest'
import type { Task, Today } from '../api'
import { statRows } from './stats'

test('statRows reads free time, done, replies and tokens', () => {
  const today = {
    day: {
      date: '2026-12-06',
      events: [],
      free: [
        { start: '2026-12-06T08:00:00', end: '2026-12-06T10:00:00' },
        { start: '2026-12-06T18:00:00', end: '2026-12-06T20:30:00' },
      ],
    },
    done_today: [{} as Task, {} as Task, {} as Task],
    needs_reply: 5,
  } as unknown as Today
  expect(statRows(today, 12_345, new Date('2026-12-06T19:00:00'))).toEqual([
    { k: 'Free time', v: '1h 30m', u: 'left' },
    { k: 'Done', v: '3', u: 'today' },
    { k: 'Inbox', v: '5', u: 'reply' },
    { k: 'Tokens', v: '12.3', u: 'K' },
  ])
})

test('statRows shows dashes before the day loads', () => {
  expect(statRows(null, null, new Date()).map((r) => r.v)).toEqual(['—', '—', '—', '—'])
})

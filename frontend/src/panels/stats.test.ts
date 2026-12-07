import { expect, test } from 'vitest'
import type { Task, Today } from '../api'
import { statRows } from './stats'

test('statRows reads events left, done, replies and tokens', () => {
  const ev = (start: string, end: string, all_day = false) => ({ start, end, all_day })
  const today = {
    day: {
      date: '2026-12-06',
      events: [
        ev('2026-12-06', '2026-12-07', true), // all day: not counted
        ev('2026-12-06T09:00:00', '2026-12-06T10:00:00'), // over
        ev('2026-12-06T18:30:00', '2026-12-06T19:30:00'), // on now
        ev('2026-12-06T20:00:00', '2026-12-06T21:00:00'),
      ],
    },
    done_today: [{} as Task, {} as Task, {} as Task],
    needs_reply: 5,
  } as unknown as Today
  expect(statRows(today, 12_345, new Date('2026-12-06T19:00:00'))).toEqual([
    { k: 'Events', v: '2', u: 'left' },
    { k: 'Done', v: '3', u: 'today' },
    { k: 'Inbox', v: '5', u: 'reply' },
    { k: 'Tokens', v: '12.3', u: 'K' },
  ])
})

test('statRows shows dashes before the day loads', () => {
  expect(statRows(null, null, new Date()).map((r) => r.v)).toEqual(['—', '—', '—', '—'])
})

import { expect, test } from 'vitest'
import type { Task, Today } from '../api'
import { statRows } from './stats'

test("statRows reads events left, done out of today's to dos, replies and tokens", () => {
  const ev = (start: string, end: string, all_day = false) => ({ start, end, all_day })
  const today = {
    date: '2026-12-06',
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
    // Open: due today and overdue count toward today's total; tomorrow and no date don't.
    tasks: [{ due: '2026-12-06' }, { due: '2026-12-05' }, { due: '2026-12-07' }, { due: null }],
    needs_reply: 5,
    priority: 4,
  } as unknown as Today
  expect(statRows(today, 12_345, new Date('2026-12-06T19:00:00'))).toEqual([
    { k: 'Events', v: '2', u: 'left' },
    { k: 'Done', v: '3/5', u: 'today' },
    { k: 'Inbox', v: '4', u: 'flagged' },
    { k: 'Tokens', v: '12.3', u: 'K' },
  ])
})

test('statRows shows dashes before the day loads', () => {
  expect(statRows(null, null, new Date()).map((r) => r.v)).toEqual(['—', '—', '—', '—'])
})

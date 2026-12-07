// O12 Stats (06): today's free time left, to dos done, mail that needs a reply, and tokens used.

import type { Today } from '../api'
import { freeLeft, freeMinutes, span } from '../calendar/week'

export type StatRow = { k: string; v: string; u: string }

const DASH = '—'

export function statRows(today: Today | null, tokensToday: number | null, now: Date): StatRow[] {
  return [
    { k: 'Free time', v: today ? span(freeMinutes(freeLeft(today.day.free, now))) : DASH, u: 'left' },
    { k: 'Done', v: today ? String(today.done_today.length) : DASH, u: 'today' },
    { k: 'Inbox', v: today ? String(today.needs_reply) : DASH, u: 'reply' },
    { k: 'Tokens', v: tokensToday === null ? DASH : (tokensToday / 1000).toFixed(1), u: 'K' },
  ]
}

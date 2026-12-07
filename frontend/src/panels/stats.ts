// O12 Stats (06): today's events still to come, to dos done, mail that needs a reply, and tokens used.

import type { Today } from '../api'

export type StatRow = { k: string; v: string; u: string }

const DASH = '—'

/** Today's timed events that haven't ended. */
function eventsLeft(today: Today, now: Date): number {
  return today.day.events.filter((e) => !e.all_day && new Date(e.end).getTime() > now.getTime()).length
}

export function statRows(today: Today | null, tokensToday: number | null, now: Date): StatRow[] {
  return [
    { k: 'Events', v: today ? String(eventsLeft(today, now)) : DASH, u: 'left' },
    { k: 'Done', v: today ? String(today.done_today.length) : DASH, u: 'today' },
    { k: 'Inbox', v: today ? String(today.needs_reply) : DASH, u: 'reply' },
    { k: 'Tokens', v: tokensToday === null ? DASH : (tokensToday / 1000).toFixed(1), u: 'K' },
  ]
}

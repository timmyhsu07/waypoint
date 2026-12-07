// O12 Stats (06): today's events still to come, to dos done today out of today's (done + open due today or
// earlier), mail that needs a reply, and tokens used today.

import type { Today } from '../api'

export type StatRow = { k: string; v: string; u: string }

const DASH = '—'

/** Today's timed events that haven't ended. */
function eventsLeft(today: Today, now: Date): number {
  return today.day.events.filter((e) => !e.all_day && new Date(e.end).getTime() > now.getTime()).length
}

/** "2/5": to dos done today, out of those plus the open ones due today or earlier. */
function doneOfToday(today: Today): string {
  const done = today.done_today.length
  const due = today.tasks.filter((t) => t.due !== null && t.due <= today.date).length
  return `${done}/${done + due}`
}

export function statRows(today: Today | null, tokensToday: number | null, now: Date): StatRow[] {
  return [
    { k: 'Events', v: today ? String(eventsLeft(today, now)) : DASH, u: 'left' },
    { k: 'Done', v: today ? doneOfToday(today) : DASH, u: 'today' },
    { k: 'Inbox', v: today ? String(today.needs_reply) : DASH, u: 'reply' },
    { k: 'Tokens', v: tokensToday === null ? DASH : (tokensToday / 1000).toFixed(1), u: 'K' },
  ]
}

// P10: calendar events in the palette's Calendar tab (and in a search of everything). Events from 2 weeks back to
// 6 ahead; nothing typed lists the next ones. Enter shows the event's week in the Calendar with it picked.

import type { CalEvent } from '../api'
import { dayLabel, eventTime, isoDate } from '../calendar/week'
import { score } from '../search/fuzzy'
import type { Action, Item, Provider } from './types'

type Deps = {
  fetchEvents: () => Promise<CalEvent[]>
  now: () => Date
  open: (e: CalEvent) => void
}

const MAX_ROWS = 20
const NEXT_ROWS = 10

/** The event's own date: an all-day event's start is already a date. */
export function eventDate(e: CalEvent): string {
  return e.all_day ? e.start.slice(0, 10) : isoDate(new Date(e.start))
}

function keyOf(e: CalEvent): string {
  return `event:${e.calendar_id}/${e.id}`
}

function toItem(e: CalEvent): Item {
  return {
    key: keyOf(e),
    kind: 'event',
    code: 'EVENT',
    title: e.summary.trim() === '' ? '(no title)' : e.summary,
    sub: `${dayLabel(eventDate(e))} · ${eventTime(e)}`,
  }
}

export function calendarProvider(deps: Deps): Provider {
  let rows: CalEvent[] = []
  let byKey = new Map<string, CalEvent>()

  return {
    id: 'calendar',
    label: 'CALENDAR',

    async refresh() {
      const events = await deps.fetchEvents()
      byKey = new Map(events.map((e) => [keyOf(e), e]))
      rows = [...byKey.values()]
    },

    search(query, scope) {
      if (scope !== null) return []
      const now = deps.now().getTime()
      const away = (e: CalEvent) => Math.abs(Date.parse(e.start) - now)
      if (query.trim() === '') {
        return rows
          .filter((e) => Date.parse(e.end) > now)
          .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
          .slice(0, NEXT_ROWS)
          .map(toItem)
      }
      return rows
        .map((e) => ({ e, s: score(query, `${e.summary} ${e.location}`) }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s || away(a.e) - away(b.e))
        .slice(0, MAX_ROWS)
        .map((x) => toItem(x.e))
    },

    actions(item): Action[] {
      const e = byKey.get(item.key)
      if (!e) return []
      return [{ id: 'show', label: 'Show in Calendar', key: '↵', run: () => deps.open(e) }]
    },
  }
}

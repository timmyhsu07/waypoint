import { expect, test } from 'vitest'
import type { CalEvent } from '../api'
import { calendarProvider } from './calendar'

const NOW = new Date(2026, 11, 7, 12, 0) // Mon 12.07, noon

const ev = (id: string, summary: string, start: Date, hours = 1, over: Partial<CalEvent> = {}): CalEvent => ({
  id,
  calendar_id: 'c',
  calendar: 'Me',
  color: '#fff',
  summary,
  location: '',
  start: start.toISOString(),
  end: new Date(start.getTime() + hours * 3_600_000).toISOString(),
  all_day: false,
  status: 'confirmed',
  transparent: false,
  declined: false,
  ...over,
})

async function provider(events: CalEvent[], opened: CalEvent[] = []) {
  const p = calendarProvider({ fetchEvents: async () => events, now: () => NOW, open: (e) => opened.push(e) })
  await p.refresh()
  return p
}

test('calendar rows: the next events for nothing typed, else matching ones', async () => {
  const past = ev('a', 'Lab sync', new Date(2026, 11, 3, 13, 0))
  const soon = ev('b', 'Lab sync', new Date(2026, 11, 8, 13, 0))
  const later = ev('c', 'Dentist', new Date(2026, 11, 9, 9, 0), 1, { location: 'Main St' })
  const p = await provider([later, past, soon])
  expect(p.search('', null).map((r) => r.key)).toEqual(['event:c/b', 'event:c/c'])
  expect(p.search('lab', null).map((r) => [r.code, r.title, r.sub])).toEqual([
    ['EVENT', 'Lab sync', 'TUE 12.08 · 1:00–2:00 PM'],
    ['EVENT', 'Lab sync', 'THU 12.03 · 1:00–2:00 PM'],
  ])
  expect(p.search('main st', null).map((r) => r.title)).toEqual(['Dentist'])
  expect(p.search('lab', { node: 1 })).toEqual([])
})

test('Enter shows the event in the Calendar', async () => {
  const opened: CalEvent[] = []
  const e = ev('b', 'Lab sync', new Date(2026, 11, 8, 13, 0))
  const p = await provider([e], opened)
  const [row] = p.search('lab', null)
  const [show] = p.actions(row)
  expect([show.id, show.label, show.key]).toEqual(['show', 'Show in Calendar', '↵'])
  await show.run()
  expect(opened).toEqual([e])
})

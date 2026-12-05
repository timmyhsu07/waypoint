import { expect, test } from 'vitest'
import type { CalDay, CalEvent } from '../api'
import { layout } from './layout'

const SPAN = 14 * 60 // 08:00 to 22:00, in minutes
const pct = (min: number) => (min / SPAN) * 100

/** An instant on 2026-12-03 (or another day) in local time, as the API sends it. */
const at = (h: number, m = 0, day = 3) => new Date(2026, 11, day, h, m).toISOString()

function ev(id: string, start: string, end: string, over: Partial<CalEvent> = {}): CalEvent {
  return {
    id,
    calendar_id: 'c',
    calendar: 'Me',
    color: '#4a90d9',
    summary: id,
    location: '',
    start,
    end,
    all_day: false,
    status: 'confirmed',
    transparent: false,
    declined: false,
    ...over,
  }
}

const day = (events: CalEvent[], free: { start: string; end: string }[] = []): CalDay => ({
  date: '2026-12-03',
  events,
  free,
})

test('events are placed by start and length', () => {
  const { items } = layout(day([ev('a', at(9), at(10, 30))]))
  expect(items).toHaveLength(1)
  const [a] = items
  expect([a.kind, a.lane, a.lanes, a.edge]).toEqual(['event', 0, 1, undefined])
  expect(a.top).toBeCloseTo(pct(60))
  expect(a.height).toBeCloseTo(pct(90))
  expect(a.event?.id).toBe('a')
})

test('overlaps split into lanes', () => {
  const { items } = layout(
    day([
      ev('b', at(10), at(12)),
      ev('a', at(9), at(11)),
      ev('c', at(11, 30), at(12, 30)),
      ev('d', at(13), at(14)),
    ]),
  )
  const by = Object.fromEntries(items.map((i) => [i.event?.id, [i.lane, i.lanes]]))
  expect(by).toEqual({ a: [0, 2], b: [1, 2], c: [0, 2], d: [0, 1] })
})

test('events before 08:00 or after 22:00 are clipped', () => {
  const { items } = layout(
    day([
      ev('early', at(7), at(9)),
      ev('late', at(21), at(23, 30)),
      ev('dawn', at(6), at(7)),
      ev('night', at(22, 30), at(23)),
      ev('overnight', at(21, 0, 2), at(0, 30, 3)),
    ]),
  )
  const by = Object.fromEntries(items.map((i) => [i.event?.id, i]))
  expect(by.early.top).toBe(0)
  expect(by.early.height).toBeCloseTo(pct(60))
  expect(by.late.top).toBeCloseTo(pct(13 * 60))
  expect(by.late.top + by.late.height).toBeCloseTo(100)
  // Wholly outside the hours shown: a marker at that edge, still clickable.
  expect([by.dawn.edge, by.dawn.top]).toEqual(['before', 0])
  expect(by.night.edge).toBe('after')
  expect(by.night.top + by.night.height).toBeCloseTo(100)
  expect(by.overnight.edge).toBe('before')
  for (const i of items) {
    expect(i.top).toBeGreaterThanOrEqual(0)
    expect(i.top + i.height).toBeLessThanOrEqual(100.0001)
  }
})

test('all-day events go to the top row', () => {
  const holiday = ev('holiday', '2026-12-03', '2026-12-04', { all_day: true })
  const { allDay, items } = layout(day([holiday, ev('a', at(9), at(10))]))
  expect(allDay.map((e) => e.id)).toEqual(['holiday'])
  expect(items.map((i) => i.event?.id)).toEqual(['a'])
})

test('free blocks are placed like events', () => {
  const { items } = layout(day([ev('a', at(9), at(10))], [{ start: at(14), end: at(15, 30) }]))
  const free = items.find((i) => i.kind === 'free')
  expect(free).toBeDefined()
  expect(free?.top).toBeCloseTo(pct(6 * 60))
  expect(free?.height).toBeCloseTo(pct(90))
  expect([free?.lane, free?.lanes, free?.event]).toEqual([0, 1, undefined])
})

test('free time stays behind events at full width', () => {
  // A transparent (shown as free) event lies inside a free block: it keeps the whole width.
  const { items } = layout(day([ev('maybe', at(14), at(15), { transparent: true })], [{ start: at(13), end: at(17) }]))
  expect(items.map((i) => [i.kind, i.lane, i.lanes])).toEqual([
    ['free', 0, 1],
    ['event', 0, 1],
  ])
})

// V7-T5 (DEC1): the day bar. Time is the main loading bar: the share of waking hours (08:00 to 24:00) gone;
// each of today's events that has ended pushes it on by 20%, up to 100%. Pure, so it is tested without a page.

import type { CalEvent } from '../api'

const WAKE_H = 8
const WAKING_MS = 16 * 3_600_000
const PER_EVENT = 0.2

export type DayProgress = { base: number; boost: number; total: number }

const clamp = (x: number) => Math.min(1, Math.max(0, x))

export function dayProgress(now: Date, events: CalEvent[]): DayProgress {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const wake = new Date(now.getFullYear(), now.getMonth(), now.getDate(), WAKE_H)
  const base = clamp((now.getTime() - wake.getTime()) / WAKING_MS)
  const ended = events.filter((e) => {
    if (e.all_day || e.declined) return false
    const start = new Date(e.start).getTime()
    const end = new Date(e.end).getTime()
    return start >= midnight.getTime() && start < next.getTime() && end <= now.getTime()
  }).length
  const boost = Math.min(1 - base, ended * PER_EVENT)
  return { base, boost, total: clamp(base + boost) }
}

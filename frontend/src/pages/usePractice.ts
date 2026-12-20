import { useEffect, useMemo, useState } from 'react'
import { getPractice, type PracticeSession } from '../api'
import { addDays } from '../calendar/week'

export type WeekPractice = { sessions: PracticeSession[]; minutes: number; target: number; started: number | null }

type Data = { start: string; sessions: PracticeSession[]; started: number | null; minutes: number; target: number }

/** The shown week's practice sessions (a running one grows with the clock); re-read every minute while active. */
export function usePractice(start: string, active: boolean, now: Date): WeekPractice | null {
  const [data, setData] = useState<Data | null>(null)
  useEffect(() => {
    if (!active) return
    let live = true
    const load = () =>
      getPractice({
        from_ms: new Date(`${start}T00:00:00`).getTime(),
        to_ms: new Date(`${addDays(start, 7)}T00:00:00`).getTime(),
      })
        .then(
          (p) =>
            live &&
            setData({
              start,
              sessions: p.sessions,
              started: p.running ? p.started_ms : null,
              minutes: p.week.minutes,
              target: p.week.target[0] / 60,
            }),
        )
        .catch(() => undefined)
    load()
    const timer = window.setInterval(load, 60_000)
    return () => {
      live = false
      window.clearInterval(timer)
    }
  }, [start, active])
  return useMemo(() => {
    if (!data || data.start !== start) return null
    const sessions = [...data.sessions]
    const t = now.getTime()
    const lo = new Date(`${start}T00:00:00`).getTime()
    const hi = new Date(`${addDays(start, 7)}T00:00:00`).getTime()
    const s = data.started
    // The clock ticks once a minute, so a session started since the last tick shows as 0m until the next.
    if (s != null && s >= lo && s < hi && !sessions.some((x) => x.start_ms === s)) {
      const end = Math.max(t, s)
      sessions.push({ start_ms: s, end_ms: end, minutes: (end - s) / 60_000 })
    }
    return { sessions, minutes: data.minutes, target: data.target, started: s }
  }, [data, now, start])
}

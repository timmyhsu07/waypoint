import { useEffect, useMemo, useState } from 'react'
import { getWeek, type CalEvent } from '../api'
import { dateKey, miniMonth, nextMonth, prevMonth } from '../panels/sidepanels'
import { clock } from '../time'
import type { WeekPractice } from './usePractice'

const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

/** DEC5: the month at a glance; a click on a day shows that day's week. */
export function MiniMonth({
  now,
  lastSync,
  pickedDay,
  onDay,
}: {
  now: Date
  lastSync: number | null
  pickedDay: string | null
  onDay: (date: string) => void
}) {
  const [shown, setShown] = useState({ year: now.getFullYear(), month0: now.getMonth() })
  const [events, setEvents] = useState<CalEvent[]>([])
  const first = new Date(shown.year, shown.month0, 1)
  const gridStart = dateKey(new Date(shown.year, shown.month0, 1 - ((first.getDay() + 6) % 7)))

  useEffect(() => {
    let live = true
    getWeek(gridStart, 42)
      .then((w) => live && setEvents(w.days.flatMap((d) => d.events)))
      .catch(() => live && setEvents([]))
    return () => {
      live = false
    }
  }, [gridStart, lastSync])

  const rows = useMemo(() => miniMonth(shown.year, shown.month0, now, events), [shown, now, events])

  return (
    <div className="cal-mini">
      <div className="cal-mini-head">
        <button className="chip" onClick={() => setShown((s) => prevMonth(s.year, s.month0))} aria-label="Previous month">
          ‹
        </button>
        <span className="k">
          {MONTHS[shown.month0]} {shown.year}
        </span>
        <button className="chip" onClick={() => setShown((s) => nextMonth(s.year, s.month0))} aria-label="Next month">
          ›
        </button>
      </div>
      <div className="cal-mini-grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => (
          <span key={i} className="k cal-mini-dow">
            {l}
          </span>
        ))}
        {rows.flat().map((c) => (
          <button
            key={c.date}
            className={[
              'cal-mini-day',
              c.inMonth ? '' : 'out',
              c.today ? 'today' : '',
              pickedDay === c.date ? 'on' : '',
            ]
              .join(' ')
              .trim()}
            onClick={() => onDay(c.date)}
          >
            <span>{Number(c.date.slice(8))}</span>
            <i>{c.heavy ? '▪' : c.dot ? '·' : ''}</i>
          </button>
        ))}
      </div>
    </div>
  )
}

function hours(min: number): string {
  return `${Math.round(min / 6) / 10}h`
}

/** DEC3: the week's practice sessions, oldest first, then the hours against the target. */
export function PracticeList({ practice }: { practice: WeekPractice | null }) {
  if (!practice) return <div className="k">Nothing yet</div>
  return (
    <>
      {practice.sessions.length === 0 ? <div className="k">No practice this week</div> : null}
      {practice.sessions.map((s) => {
        const d = new Date(s.start_ms)
        const live = practice.started === s.start_ms
        return (
          <div key={s.start_ms} className="tr cal-prow">
            <span className="k">
              {DOW[d.getDay()]} {clock(d)}
            </span>
            <span>{live ? 'now ' : ''}{Math.round(s.minutes)}m</span>
          </div>
        )
      })}
      <div className="k">
        Week {hours(practice.minutes)} / {practice.target}h
      </div>
    </>
  )
}

// The Calendar's picker (0.19), the one way to turn it with the mouse: a small month in which a row is a week and the
// month's name opens the year. A week opens the week page, "Open" the month page. Colors come from the design (--wk-*).

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { dayEvents } from '../demo'
import type { Demo } from '../useDemo'
import { januaryOf, mondayIso, monthName, monthOfWeek, weekOfMonth, weeksOf, yearOf } from './turn'
import { addDays } from './rules'
import { usePopupIn } from './motion'
import './weekPick.css'

/** The Calendar's own moves, for its buttons, its keys and the command lines. */
export function turner(d: Demo) {
  const { now } = d.view
  const { weekOffset, miniMonth } = d.state
  const toWeek = (week: number) => {
    d.thisWeek(weekOffset - week)
    d.moveMiniMonth(monthOfWeek(now.iso, now.day, week) - miniMonth)
    d.setCalView('week')
  }
  const toMonth = (month: number) => {
    d.moveMiniMonth(month - miniMonth)
    d.setCalView('month')
  }
  /** Week or Month, staying where the other one was. */
  const view = (v: 'week' | 'month') => (v === d.state.calView ? undefined : v === 'month' ? toMonth(monthOfWeek(now.iso, now.day, weekOffset)) : toWeek(weekOfMonth(now.iso, now.day, miniMonth, weekOffset)))
  return { toWeek, toMonth, view }
}

/** `go`: the design's own way there, given a week's Monday (2027-01-04) or a month (2027-01). */
type PopProps = { d: Demo; go?: (iso: string) => void; onClose: () => void; style?: CSSProperties; className?: string }
export function WeekPop({ d, go, onClose, style, className = '' }: PopProps) {
  const { iso, day } = d.view.now
  const { weekOffset, miniMonth, calView } = d.state
  const turn = turner(d)
  const iso10 = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  const toWeek = (week: number) => (go ? go(iso10(addDays(mondayIso(iso, day), week * 7))) : turn.toWeek(week))
  const toMonth = (to: number) => (go ? go(`${yearOf(iso, to)}-${String(to - januaryOf(iso, to) + 1).padStart(2, '0')}`) : turn.toMonth(to))
  const [month, setMonth] = useState(calView === 'month' ? miniMonth : monthOfWeek(iso, day, weekOffset))
  const [year, setYear] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  usePopupIn(box)
  // Near the right edge it moves left, so all of it can be read.
  useLayoutEffect(() => {
    const el = box.current
    const over = el ? el.getBoundingClientRect().right - (document.documentElement.clientWidth - 8) : 0
    if (el && over > 0) el.style.marginLeft = `${-Math.ceil(over)}px`
  }, [])
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('[aria-current="true"], .wk-name')?.focus({ preventScroll: true })
    const away = (e: PointerEvent) => {
      const t = e.target as Element
      if (!box.current?.contains(t) && !t.closest?.('[data-weekpick]')) onClose()
    }
    window.addEventListener('pointerdown', away)
    return () => window.removeEventListener('pointerdown', away)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const done = (run: () => void) => () => (run(), onClose())
  const jan = januaryOf(iso, month)
  const by = year ? 12 : 1
  const what = year ? 'year' : 'month'
  return (
    <div
      ref={box} className={`wk-pop ${className}`} style={style} role="dialog" aria-label="Pick a week or a month"
      onKeyDown={(e) => {
        const step = { PageUp: -1, PageDown: 1 }[e.key]
        if (e.key === 'Escape') onClose()
        else if (step) setMonth(month + step * by)
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          const all = [...(box.current?.querySelectorAll<HTMLElement>('.wk-row, .wk-months button') ?? [])]
          all[Math.max(0, Math.min(all.length - 1, all.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus()
        } else if (!e.key.startsWith('Arrow')) return
        // The page's own arrows turn the Calendar.
        e.stopPropagation()
        if (e.key !== 'Tab') e.preventDefault()
      }}
    >
      <div className="wk-head">
        <button type="button" aria-label={`Previous ${what}`} onClick={() => setMonth(month - by)}>‹</button>
        <button type="button" className="wk-name" aria-expanded={year} title={year ? 'Back to the weeks' : 'Pick another month'} onClick={() => setYear(!year)}>
          {year ? yearOf(iso, month) : `${monthName(iso, month)} ${yearOf(iso, month)}`} <i aria-hidden>{year ? '▴' : '▾'}</i>
        </button>
        <button type="button" aria-label={`Next ${what}`} onClick={() => setMonth(month + by)}>›</button>
      </div>
      {year ? (
        <div className="wk-months">
          {Array.from({ length: 12 }, (_, i) => (
            <button key={i} type="button" aria-current={jan + i === month ? 'true' : undefined} data-now={jan + i === 0 || undefined} onClick={() => (setMonth(jan + i), setYear(false))}>
              {monthName(iso, jan + i, 'short')}
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="wk-days" aria-hidden>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => (
              <span key={i}>{x}</span>
            ))}
          </div>
          {weeksOf(iso, day, month).map((r) => (
            <button
              key={r.week} type="button" className="wk-row" aria-current={calView === 'week' && r.week === weekOffset ? 'true' : undefined}
              aria-label={`${r.week === 0 ? 'This week' : 'Week'}, ${addDays(mondayIso(iso, day), r.week * 7).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`} onClick={done(() => toWeek(r.week))}
            >
              {r.days.map((x) => {
                const on = dayEvents(d.state, x.date)
                return (
                  <span key={x.n} data-out={x.out || undefined} data-today={x.today || undefined} data-busy={on.events.length + on.allDay.length > 0 || undefined}>
                    {x.n}
                  </span>
                )
              })}
            </button>
          ))}
        </>
      )}
      <div className="wk-foot">
        <button type="button" onClick={done(() => toWeek(0))}>This week</button>
        <button type="button" onClick={done(() => toMonth(month))}>Open {monthName(iso, month)}</button>
      </div>
    </div>
  )
}

/** The button that opens it: `label` is what the page shows now. */
export function WeekPick({ d, label, className, go }: { d: Demo; label: string; className: string; go?: (iso: string) => void }) {
  const [open, setOpen] = useState(false)
  const key = useRef<HTMLButtonElement>(null)
  return (
    <span className="wk-pick" data-weekpick>
      <button ref={key} type="button" className={className} aria-haspopup="dialog" aria-expanded={open} title="Pick a week or a month" onClick={() => setOpen(!open)}>
        {label} <i aria-hidden>▾</i>
      </button>
      {open && <WeekPop d={d} go={go} onClose={() => (setOpen(false), key.current?.focus())} />}
    </span>
  )
}

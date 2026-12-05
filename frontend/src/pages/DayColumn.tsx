import type { CSSProperties } from 'react'
import type { CalEvent } from '../api'
import type { Placed } from '../calendar/layout'
import { eventTime } from '../calendar/week'
import './calendar.css'

/** A calendar's own color, used only when it is a plain hex color. */
const HEX = /^#[0-9a-f]{3,8}$/i

function blockClass(p: Placed, picked: string | null): string {
  if (p.kind === 'free') return 'b ok'
  const e = p.event as CalEvent
  let cls = 'b ev'
  if (e.declined) cls += ' declined'
  else if (e.transparent || e.status === 'tentative') cls += ' maybe'
  if (p.edge) cls += ' edge'
  if (picked === `${e.calendar_id}/${e.id}`) cls += ' on'
  return cls
}

function blockStyle(p: Placed): CSSProperties {
  const color = p.event && HEX.test(p.event.color) ? p.event.color : undefined
  return {
    top: `${p.top}%`,
    height: `${p.height}%`,
    left: `calc(${(p.lane / p.lanes) * 100}% + 3px)`,
    width: `calc(${100 / p.lanes}% - 6px)`,
    borderLeftColor: color,
  }
}

/** B1: one day's blocks in a day column: free time hatched behind, events in lanes; a click picks one. */
export function DayBlocks({
  items,
  pickedKey,
  onPick,
}: {
  items: Placed[]
  /** `${calendar_id}/${id}` of the event shown in the right column. */
  pickedKey: string | null
  onPick: (e: CalEvent) => void
}) {
  return (
    <>
      {items.map((p, i) => (
        <button
          key={p.event ? `${p.event.calendar_id}/${p.event.id}` : `free${i}`}
          className={blockClass(p, pickedKey)}
          style={blockStyle(p)}
          onClick={p.event ? () => onPick(p.event as CalEvent) : undefined}
          tabIndex={p.event ? 0 : -1}
        >
          <i>{p.event ? eventTime(p.event) : 'Free'}</i>
          {p.event ? p.event.summary || '(no title)' : eventTime({ start: p.start, end: p.end, all_day: false })}
        </button>
      ))}
    </>
  )
}

/** The hour lines of a day grid, from `from` to `to` o'clock. */
export function HourLines({ from, to }: { from: number; to: number }) {
  return (
    <>
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((h) => (
        <div key={h} className="cal-hour" style={{ top: `${((h - from) / (to - from)) * 100}%` }}>
          <span className="k">{String(h).padStart(2, '0')}</span>
          <span className="cal-line" />
        </div>
      ))}
    </>
  )
}

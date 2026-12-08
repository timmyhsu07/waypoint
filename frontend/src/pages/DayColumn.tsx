import type { CSSProperties } from 'react'
import type { CalEvent } from '../api'
import { doneState } from '../calendar/done'
import type { Placed } from '../calendar/layout'
import { eventTime } from '../calendar/week'
import { hourLabel } from '../time'
import { useNow } from '../useNow'
import './calendar.css'

/** A calendar's own color, used only when it is a plain hex color. */
const HEX = /^#[0-9a-f]{3,8}$/i

function blockClass(p: Placed, picked: string | null, now: number): string {
  const e = p.event
  let cls = 'b ev'
  if (e.declined) cls += ' declined'
  else if (e.transparent || e.status === 'tentative') cls += ' maybe'
  if (p.edge) cls += ' edge'
  const state = doneState(e, now)
  if (state) cls += ` is-${state}`
  if (picked === `${e.calendar_id}/${e.id}`) cls += ' on'
  return cls
}

function blockStyle(p: Placed): CSSProperties {
  const color = HEX.test(p.event.color) ? p.event.color : undefined
  return {
    top: `${p.top}%`,
    height: `${p.height}%`,
    left: `calc(${(p.lane / p.lanes) * 100}% + 3px)`,
    width: `calc(${(p.span / p.lanes) * 100}% - 6px)`,
    borderLeftColor: color,
  }
}

/** B1: one day's events in a day column, in lanes; a click picks one. */
export function DayBlocks({
  items,
  pickedKey,
  onPick,
  now,
}: {
  items: Placed[]
  /** `${calendar_id}/${id}` of the event shown in the right column. */
  pickedKey: string | null
  onPick: (e: CalEvent) => void
  now?: number
}) {
  // Without a now from the page, the column keeps its own minute clock for the past overlay.
  const tick = useNow().getTime()
  const at = now ?? tick
  return (
    <>
      {items.map((p) => (
        <button
          key={`${p.event.calendar_id}/${p.event.id}`}
          className={blockClass(p, pickedKey, at)}
          style={blockStyle(p)}
          onClick={() => onPick(p.event)}
        >
          <i>
            {eventTime(p.event)}
            {p.event.done ? <b className="done-tag">DONE</b> : null}
          </i>
          <span className="t">{p.event.summary || '(no title)'}</span>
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
          <span className="k">{hourLabel(h)}</span>
          <span className="cal-line" />
        </div>
      ))}
    </>
  )
}

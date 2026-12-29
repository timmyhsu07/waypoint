import { useState } from 'react'
import type { CalEvent } from '../api'
import { dayLabel, eventTime, isoDate } from '../calendar/week'

/** B1: an event's details (the Calendar's and Today's right column): title, when, where, calendar, state. */
export function EventInfo({ e, onDone, onRemove }: { e: CalEvent; onDone?: (e: CalEvent, done: boolean) => void; onRemove?: (e: CalEvent, every: boolean) => void }) {
  const [asked, setAsked] = useState<string | null>(null)
  const asking = asked === e.id
  return (
    <>
      <div className="v cal-title">{e.summary || '(no title)'}</div>
      <div className="srow">
        <span className="k">When</span>
        <span>
          {dayLabel(isoDate(new Date(e.start)))} · {eventTime(e)}
        </span>
      </div>
      {e.location ? (
        <div className="srow">
          <span className="k">Where</span>
          <span>{e.location}</span>
        </div>
      ) : null}
      <div className="srow">
        <span className="k">Calendar</span>
        <span>{e.calendar}</span>
      </div>
      {e.declined || e.transparent || e.status === 'tentative' ? (
        <div className="k" style={{ marginTop: 4 }}>
          {e.declined ? 'Declined' : e.transparent ? 'Shown as free' : 'Tentative'}
        </div>
      ) : null}
      {onDone ? (
        <button
          className="tbtn cal-done-btn"
          aria-pressed={!!e.done}
          onClick={() => onDone(e, !e.done)}
          style={{ marginTop: 6, borderRadius: 0 }}
        >
          {e.done ? '[NOT DONE]' : '[DONE]'}
        </button>
      ) : null}
      {onRemove && !asking ? (
        <button className="tbtn cal-done-btn" title="Remove from Waypoint. Google keeps it." onClick={() => (e.repeats ? setAsked(e.id) : onRemove(e, false))} style={{ marginTop: 6, borderRadius: 0 }}>
          [REMOVE]
        </button>
      ) : null}
      {onRemove && asking ? (
        <div role="group" aria-label={`Remove ${e.summary}`} style={{ marginTop: 6 }}>
          <div className="k">It repeats. Remove</div>
          <button className="tbtn cal-done-btn" style={{ borderRadius: 0 }} onClick={() => onRemove(e, false)}>
            [ONLY THIS ONE]
          </button>
          <button className="tbtn cal-done-btn" style={{ borderRadius: 0 }} onClick={() => onRemove(e, true)}>
            [EVERY ONE]
          </button>
          <button className="tbtn cal-done-btn" style={{ borderRadius: 0 }} onClick={() => setAsked(null)}>
            [KEEP]
          </button>
        </div>
      ) : null}
    </>
  )
}

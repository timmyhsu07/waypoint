import type { CalEvent } from '../api'
import { dayLabel, eventTime, isoDate } from '../calendar/week'

/** B1: an event's details (the Calendar's and Today's right column): title, when, where, calendar, state. */
export function EventInfo({ e, onDone }: { e: CalEvent; onDone?: (e: CalEvent, done: boolean) => void }) {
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
    </>
  )
}

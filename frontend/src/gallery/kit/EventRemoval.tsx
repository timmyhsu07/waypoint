// Removing an event from Waypoint, the same words in every design: a repeating one is asked about (only this one, or every
// one), what was just removed can be undone, and the list has all of them to put back. Google keeps every event.

import { useState } from 'react'
import type { SampleAllDay, SampleEvent } from '../sample'
import type { Demo } from '../useDemo'
import './eventRemoval.css'

/** The cross on an event's corner: 28 px to hit, seen on hover, with the keyboard, and while the event is picked. */
export function RemoveCorner({ d, e, className, style }: { d: Demo; e: SampleEvent | SampleAllDay; className?: string; style?: React.CSSProperties }) {
  if ('due' in e && e.due) return null
  return (
    <button type="button" className={`kit-rmx ${className ?? ''}`} style={style} aria-label={`Remove ${e.title} from Waypoint`} title="Remove from Waypoint" onClick={() => d.removeEvent(e)}>
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden>
        <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
      </svg>
    </button>
  )
}

/** `btn` and `quiet` are the design's own classes. `list` shows what can be put back. */
export function EventRemoval({ d, btn, quiet, list = false }: { d: Demo; btn: string; quiet: string; list?: boolean }) {
  const [open, setOpen] = useState(false)
  const { removing, removedNow, data } = d.state
  const removed = data.removed ?? []
  if (!removing && !removedNow && !(list && removed.length)) return null
  return (
    <div className="kit-rm">
      {removing && (
        <div role="group" aria-label={`Remove ${removing.title}`}>
          <p>Remove {removing.title}? It repeats.</p>
          <span className="kit-rm-btns">
            <button type="button" className={btn} autoFocus onClick={() => d.removeEvent(removing, false)}>
              Only this one
            </button>
            <button type="button" className={btn} onClick={() => d.removeEvent(removing, true)}>
              Every one
            </button>
            <button type="button" className={btn} onClick={d.keepEvent}>
              Keep
            </button>
          </span>
        </div>
      )}
      {removedNow && (
        <p role="status">
          Removed {removedNow.title}
          {removedNow.every && ', every one'}.{' '}
          <button type="button" className={btn} onClick={() => d.putBackEvent(removedNow.id)}>
            Undo
          </button>
        </p>
      )}
      {list && removed.length > 0 && (
        <>
          <button type="button" className={btn} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Close' : `${removed.length} removed`}
          </button>
          {open && (
            <ul>
              {removed.map((x) => (
                <li key={x.id}>
                  <span>
                    {x.title} <em className={quiet}>{x.every ? 'every one' : x.when}</em>
                  </span>
                  <button type="button" className={btn} aria-label={`Put back ${x.title}`} onClick={() => d.putBackEvent(x.id)}>
                    Put back
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

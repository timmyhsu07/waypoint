import { useCallback, useEffect, useMemo, useState } from 'react'
import { getWeek, openGoogleCalendar, type CalEvent, type FreeBlock, type Week } from '../api'
import { layout } from '../calendar/layout'
import { addDays, dayLabel, freeLeft, freeMinutes, isoDate, mondayOf, span } from '../calendar/week'
import { handOff } from '../handoff'
import { isComposing } from '../keys'
import { clock } from '../time'
import { emit } from '../ui'
import { useNow } from '../useNow'
import { DayBlocks, HourLines } from './DayColumn'
import { EventInfo } from './EventInfo'
import { VRULE } from './rules'
import { SectionHead } from './SectionHead'

const FROM = 8
const TO = 22

type Props = {
  /** The Calendar is the page shown and the palette is closed, so its keys are live. */
  active: boolean
  /** Changes after each sync, so the week reloads. */
  lastSync: number | null
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/**
 * B1: the Calendar. A week (Mon-Sun, 08-22) from the synced calendars, with free time hatched, and at the
 * right the free time left today and the next event (or the event clicked). B4: Google Calendar shows it in
 * Chrome. ← and → move a week.
 */
export default function Calendar({ active, lastSync }: Props) {
  const now = useNow()
  const today = isoDate(now)
  const thisMonday = mondayOf(now)
  const [offset, setOffset] = useState(0)
  const start = addDays(thisMonday, offset * 7)
  const [weeks, setWeeks] = useState<Record<string, Week>>({})
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<CalEvent | null>(null)

  // The week shown, and this week too (for today's free time) when another one is shown.
  useEffect(() => {
    let live = true
    const starts = start === thisMonday ? [start] : [thisMonday, start]
    Promise.all(starts.map((s) => getWeek(s)))
      .then((got) => {
        if (!live) return
        setWeeks(Object.fromEntries(got.map((w) => [w.start, w])))
        setError(null)
      })
      .catch((e: unknown) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [start, thisMonday, lastSync])

  const shown = weeks[start]
  const current = weeks[thisMonday]
  const days = useMemo(() => (shown ? shown.days.map((d) => ({ day: d, ...layout(d, FROM, TO) })) : []), [shown])
  const anyAllDay = days.some((d) => d.allDay.length > 0)
  const empty = shown !== undefined && shown.days.every((d) => d.events.length === 0)

  // Free time left today: today's blocks from now on.
  const left: FreeBlock[] = useMemo(
    () => freeLeft(current?.days.find((d) => d.date === today)?.free ?? [], now),
    [current, today, now],
  )
  const next = current?.next_event ?? shown?.next_event ?? null

  const googleCalendar = useCallback(() => {
    handOff(openGoogleCalendar, 'Google Calendar is open').catch((e: unknown) =>
      emit({ type: 'status', text: errorText(e) }),
    )
  }, [])

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        setOffset((o) => o + (e.key === 'ArrowRight' ? 1 : -1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  const pickedKey = picked ? `${picked.calendar_id}/${picked.id}` : null

  return (
    <>
      <div className="pane" style={{ flex: 1 }}>
        <SectionHead ix="01" title="Week" meta={`${dayLabel(start).slice(4)} – ${dayLabel(addDays(start, 6)).slice(4)}`} />
        <div className="sb" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button className="chip" onClick={() => setOffset((o) => o - 1)}>
            ‹ Prev
          </button>
          <button className={offset === 0 ? 'chip on' : 'chip'} onClick={() => setOffset(0)}>
            This week
          </button>
          <button className="chip" onClick={() => setOffset((o) => o + 1)}>
            Next ›
          </button>
          <span className="k" style={{ marginLeft: 'auto' }}>
            read only
          </span>
          <button className="chip" onClick={googleCalendar}>
            Google Calendar
          </button>
        </div>
        <div className="cal-head">
          <span />
          {Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((date) => (
            <div key={date} className={date === today ? 'cal-day inv' : 'cal-day k'}>
              {dayLabel(date)}
            </div>
          ))}
        </div>
        {anyAllDay ? (
          <div className="cal-head cal-allday">
            <span className="k">All day</span>
            {days.map(({ day, allDay }) => (
              <div key={day.date} className="cal-allday-cell">
                {allDay.map((e) => (
                  <button
                    key={`${e.calendar_id}/${e.id}`}
                    className={pickedKey === `${e.calendar_id}/${e.id}` ? 'b ev all on' : 'b ev all'}
                    onClick={() => setPicked(e)}
                  >
                    {e.summary || '(no title)'}
                  </button>
                ))}
              </div>
            ))}
          </div>
        ) : null}
        <div className="cal-grid">
          <HourLines from={FROM} to={TO} />
          {days.map(({ day, items }) => (
            <div key={day.date} className={day.date === today ? 'cal-col today' : 'cal-col'}>
              <DayBlocks items={items} pickedKey={pickedKey} onPick={setPicked} />
            </div>
          ))}
          {error ? <div className="k cal-empty">{error}</div> : null}
          {!error && empty ? <div className="k cal-empty">No events synced for this week</div> : null}
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane" style={{ flex: '0 0 340px' }}>
        <SectionHead ix="02" title="Free time" meta="left today" />
        <div className="sb">
          <div className="big" style={{ fontSize: 34, margin: '2px 0 8px' }}>
            {current ? span(freeMinutes(left)) : '—'}
          </div>
          {left.map((b) => (
            <div key={b.end} className="srow">
              <span>
                {clock(new Date(b.start))}–{clock(new Date(b.end))}
              </span>
              <span className="k">{span(freeMinutes([b]))}</span>
            </div>
          ))}
          {current && left.length === 0 ? <div className="k">No free block of 30 min left today</div> : null}
        </div>
        <SectionHead ix="03" title="Next event" />
        <div className="sb">{next ? <EventInfo e={next} /> : <div className="k">Nothing coming up</div>}</div>
        {picked ? (
          <>
            <SectionHead ix="04" title="Event" />
            <div className="sb">
              <EventInfo e={picked} />
            </div>
          </>
        ) : null}
      </div>
    </>
  )
}

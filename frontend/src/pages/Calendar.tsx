import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { getWeek, openGoogleCalendar, type CalEvent, type FreeBlock, type Week } from '../api'
import { layout, type Placed } from '../calendar/layout'
import { addDays, dayLabel, eventTime, freeMinutes, isoDate, mondayOf, span } from '../calendar/week'
import { handOff } from '../handoff'
import { isComposing } from '../keys'
import { clock } from '../time'
import { emit } from '../ui'
import { useNow } from '../useNow'
import { VRULE } from './rules'
import { SectionHead } from './SectionHead'
import './calendar.css'

const FROM = 8
const TO = 22
const HOURS = Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i)
/** A calendar's own color, used only when it is a plain hex color. */
const HEX = /^#[0-9a-f]{3,8}$/i

type Props = {
  /** The Calendar is the page shown and the palette is closed, so its keys are live. */
  active: boolean
  /** Changes after each sync, so the week reloads. */
  lastSync: number | null
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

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

function EventInfo({ e }: { e: CalEvent }) {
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
    </>
  )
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
  const freeLeft: FreeBlock[] = useMemo(() => {
    const blocks = current?.days.find((d) => d.date === today)?.free ?? []
    const t = now.getTime()
    return blocks
      .filter((b) => new Date(b.end).getTime() > t)
      .map((b) => (new Date(b.start).getTime() < t ? { start: now.toISOString(), end: b.end } : b))
  }, [current, today, now])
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
          {HOURS.map((h) => (
            <div key={h} className="cal-hour" style={{ top: `${((h - FROM) / (TO - FROM)) * 100}%` }}>
              <span className="k">{String(h).padStart(2, '0')}</span>
              <span className="cal-line" />
            </div>
          ))}
          {days.map(({ day, items }) => (
            <div key={day.date} className={day.date === today ? 'cal-col today' : 'cal-col'}>
              {items.map((p, i) => (
                <button
                  key={p.event ? `${p.event.calendar_id}/${p.event.id}` : `free${i}`}
                  className={blockClass(p, pickedKey)}
                  style={blockStyle(p)}
                  onClick={p.event ? () => setPicked(p.event as CalEvent) : undefined}
                  tabIndex={p.event ? 0 : -1}
                >
                  <i>{p.event ? eventTime(p.event) : 'Free'}</i>
                  {p.event ? p.event.summary || '(no title)' : eventTime({ start: p.start, end: p.end, all_day: false })}
                </button>
              ))}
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
            {current ? span(freeMinutes(freeLeft)) : '—'}
          </div>
          {freeLeft.map((b) => (
            <div key={b.end} className="srow">
              <span>
                {clock(new Date(b.start))}–{clock(new Date(b.end))}
              </span>
              <span className="k">{span(freeMinutes([b]))}</span>
            </div>
          ))}
          {current && freeLeft.length === 0 ? <div className="k">No free block of 30 min left today</div> : null}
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

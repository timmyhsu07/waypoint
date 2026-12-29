import { useCallback, useEffect, useMemo, useState } from 'react'
import { getWeek, hideEvent, openGoogleCalendar, putBackEvent, setEventDone, type CalEvent, type Week } from '../api'
import { doneState } from '../calendar/done'
import { layout } from '../calendar/layout'
import { chips, monthGrid, monthLabel, monthStart } from '../calendar/month'
import { addDays, dayLabel, eventTime, isoDate, mondayOf } from '../calendar/week'
import { handOff } from '../handoff'
import { inField, isComposing } from '../keys'
import { eventDate } from '../providers/calendar'
import { emit, onUi } from '../ui'
import { useNow } from '../useNow'
import { DayBlocks, HourLines } from './DayColumn'
import { MiniMonth, PracticeList } from './CalendarPanels'
import { EventInfo } from './EventInfo'
import { MonthGrid } from './MonthGrid'
import { PracticeLane } from './PracticeLane'
import { usePractice } from './usePractice'
import { VRULE } from './rules'
import { SectionHead } from './SectionHead'

const FROM = 8
const TO = 22

type View = 'week' | 'month'

type Props = {
  /** The Calendar is the page shown and the palette is closed, so its keys are live. */
  active: boolean
  /** Changes after each sync, so the week reloads. */
  lastSync: number | null
}

/** Whole weeks from one Monday to the week holding `date`. */
function weeksFrom(monday: string, date: string): number {
  const target = mondayOf(new Date(`${date}T12:00:00`))
  return Math.round((Date.parse(target) - Date.parse(monday)) / (7 * 86_400_000))
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/**
 * B1, B7: the Calendar, by week (Mon-Sun, 8 AM to 10 PM) or by month (Google Calendar's grid: a few events a day,
 * then "+N more"), from the synced calendars; at the right the next event, the day picked in the month and the
 * event clicked. B4: Google Calendar shows it in Chrome. W and M switch the view; ← and → move a week or a month.
 */
export default function Calendar({ active, lastSync }: Props) {
  const now = useNow()
  const today = isoDate(now)
  const thisMonday = mondayOf(now)
  const [view, setView] = useState<View>('week')
  const [weekOffset, setWeekOffset] = useState(0)
  const [monthOffset, setMonthOffset] = useState(0)
  const [data, setData] = useState<{ key: string; week: Week } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<CalEvent | null>(null)
  const [pickedDay, setPickedDay] = useState<string | null>(null)
  // A day clicked in the mini month, shown only for the week it opened.
  const [miniPick, setMiniPick] = useState<{ date: string; offset: number } | null>(null)
  // Moves after an event is marked done, so the week reloads.
  const [version, setVersion] = useState(0)

  const start = addDays(thisMonday, weekOffset * 7)
  const practice = usePractice(start, active, now)
  const month = monthStart(now, monthOffset)
  const grid = useMemo(() => monthGrid(month), [month])
  const range = view === 'week' ? { start, days: 7 } : { start: grid[0], days: grid.length }
  const key = `${range.start}/${range.days}`

  useEffect(() => {
    let live = true
    getWeek(range.start, range.days)
      .then((week) => {
        if (!live) return
        setData({ key: `${range.start}/${range.days}`, week })
        setError(null)
      })
      .catch((e: unknown) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [range.start, range.days, lastSync, version])

  const shown = data?.key === key ? data.week : undefined
  const byDate = useMemo(() => new Map((shown?.days ?? []).map((d) => [d.date, d])), [shown])
  const days = useMemo(
    () => (view === 'week' && shown ? shown.days.map((d) => ({ day: d, ...layout(d, FROM, TO) })) : []),
    [view, shown],
  )
  const anyAllDay = days.some((d) => d.allDay.length > 0)
  const empty = shown !== undefined && shown.days.every((d) => d.events.length === 0)
  const next = data?.week.next_event ?? null

  /** C3: marks an event done (Waypoint only) at once; a failed call puts back that one event. */
  const markDone = useCallback((e: CalEvent, done: boolean) => {
    const same = (x: CalEvent) => x.calendar_id === e.calendar_id && x.id === e.id
    const apply = (value: boolean) => {
      const fix = (x: CalEvent) => (same(x) ? { ...x, done: value } : x)
      setData((d) =>
        d
          ? {
              key: d.key,
              week: {
                ...d.week,
                days: d.week.days.map((day) => ({ ...day, events: day.events.map(fix) })),
                next_event: d.week.next_event ? fix(d.week.next_event) : null,
              },
            }
          : d,
      )
      setPicked((p) => (p ? fix(p) : p))
    }
    apply(done)
    setEventDone(e, done)
      .then(() => setVersion((v) => v + 1))
      .catch((err: unknown) => {
        apply(!done)
        emit({ type: 'status', text: errorText(err) })
      })
  }, [setData, setPicked, setVersion])

  /** C2: the event just removed from Waypoint, for Undo. The designs' Calendar has the whole list. */
  const [gone, setGone] = useState<{ id: number; title: string } | null>(null)
  const remove = useCallback((e: CalEvent, every: boolean) => {
    hideEvent(e, every)
      .then((id) => {
        setGone({ id, title: e.summary })
        setPicked(null)
        setVersion((v) => v + 1)
      })
      .catch((err: unknown) => emit({ type: 'status', text: errorText(err) }))
  }, [setPicked, setVersion])
  const undo = () => {
    if (!gone) return
    putBackEvent(gone.id)
      .then(() => {
        setGone(null)
        setVersion((v) => v + 1)
      })
      .catch((err: unknown) => emit({ type: 'status', text: errorText(err) }))
  }

  const googleCalendar = useCallback(() => {
    handOff(openGoogleCalendar, 'Google Calendar is open').catch((e: unknown) =>
      emit({ type: 'status', text: errorText(e) }),
    )
  }, [])

  const move = useCallback(
    (by: number) => {
      if (view === 'week') setWeekOffset((o) => o + by)
      else setMonthOffset((o) => o + by)
    },
    [view, setWeekOffset, setMonthOffset],
  )
  const openWeek = (date: string) => {
    setWeekOffset(weeksFrom(thisMonday, date))
    setView('week')
  }

  // P10: an event found in the search shows its week, picked.
  useEffect(
    () =>
      onUi((ev) => {
        if (ev.type !== 'page' || ev.page !== 'calendar' || !ev.event) return
        setWeekOffset(weeksFrom(thisMonday, eventDate(ev.event)))
        setView('week')
        setPicked(ev.event)
      }),
    [thisMonday],
  )

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e) || inField(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        move(e.key === 'ArrowRight' ? 1 : -1)
      } else if (e.key === 'w' || e.key === 'W') setView('week')
      else if (e.key === 'm' || e.key === 'M') setView('month')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, move])

  const pickedKey = picked ? `${picked.calendar_id}/${picked.id}` : null
  const dayList = view === 'month' && pickedDay ? byDate.get(pickedDay) : undefined
  const title =
    view === 'week'
      ? `${dayLabel(start).slice(4)} – ${dayLabel(addDays(start, 6)).slice(4)}`
      : monthLabel(month)
  const isNow = view === 'week' ? weekOffset === 0 : monthOffset === 0

  return (
    <>
      <div className="pane" style={{ flex: 1 }}>
        <SectionHead ix="01" title={view === 'week' ? 'Week' : 'Month'} meta={title} />
        <div className="sb" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button className={view === 'week' ? 'chip on' : 'chip'} onClick={() => setView('week')} title="W">
            Week
          </button>
          <button className={view === 'month' ? 'chip on' : 'chip'} onClick={() => setView('month')} title="M">
            Month
          </button>
          <span style={{ width: 10 }} />
          <button className="chip" onClick={() => move(-1)}>
            ‹ Prev
          </button>
          <button
            className={isNow ? 'chip on' : 'chip'}
            onClick={() => (view === 'week' ? setWeekOffset(0) : setMonthOffset(0))}
          >
            {view === 'week' ? 'This week' : 'This month'}
          </button>
          <button className="chip" onClick={() => move(1)}>
            Next ›
          </button>
          <span className="k" style={{ marginLeft: 'auto' }}>
            read only
          </span>
          <button className="chip" onClick={googleCalendar}>
            Google Calendar
          </button>
        </div>
        {view === 'month' ? (
          <MonthGrid
            month={month}
            days={grid.map((date) => ({ date, day: byDate.get(date) }))}
            today={today}
            pickedKey={pickedKey}
            pickedDay={pickedDay}
            onPick={setPicked}
            onDay={setPickedDay}
            onWeek={openWeek}
          />
        ) : (
          <>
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
                        className={[
                          'b ev all',
                          pickedKey === `${e.calendar_id}/${e.id}` ? 'on' : '',
                          doneState(e, now.getTime()) ? `is-${doneState(e, now.getTime())}` : '',
                        ]
                          .join(' ')
                          .trim()}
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
                <div
                  key={day.date}
                  className={['cal-col', day.date === today ? 'today' : '', miniPick && miniPick.offset === weekOffset && day.date === miniPick.date ? 'pick' : ''].join(' ').trim()}
                >
                  <PracticeLane sessions={practice?.sessions ?? []} date={day.date} from={FROM} to={TO} />
                  <DayBlocks items={items} pickedKey={pickedKey} onPick={setPicked} now={now.getTime()} />
                </div>
              ))}
              {error ? <div className="k cal-empty">{error}</div> : null}
              {!error && empty ? <div className="k cal-empty">No events synced for this week</div> : null}
            </div>
          </>
        )}
        {view === 'month' && error ? <div className="k sb">{error}</div> : null}
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane" style={{ flex: '0 0 340px' }}>
        <SectionHead ix="02" title="Next event" />
        <div className="sb">
          {next ? <EventInfo e={next} onDone={markDone} /> : <div className="k">Nothing coming up</div>}
          {gone ? (
            <div className="k" role="status">
              Removed {gone.title}{' '}
              <button className="tbtn cal-done-btn" style={{ borderRadius: 0 }} onClick={undo}>
                [UNDO]
              </button>
            </div>
          ) : null}
        </div>
        {dayList ? (
          <>
            <SectionHead ix="03" title={dayLabel(dayList.date)} meta={`${chips(dayList, 99).shown.length} events`} />
            <div className="sb">
              {chips(dayList, 99).shown.map((e) => (
                <button
                  key={`${e.calendar_id}/${e.id}`}
                  className={pickedKey === `${e.calendar_id}/${e.id}` ? 'tr cal-dayrow on' : 'tr cal-dayrow'}
                  onClick={() => setPicked(e)}
                >
                  <span className="k">{eventTime(e)}</span>
                  <span>{e.summary || '(no title)'}</span>
                </button>
              ))}
              {chips(dayList, 99).shown.length === 0 ? <div className="k">No events</div> : null}
            </div>
          </>
        ) : null}
        <SectionHead ix={dayList ? '04' : '03'} title="Mini month" />
        <div className="sb">
          <MiniMonth
            now={now}
            lastSync={lastSync}
            pickedDay={miniPick && miniPick.offset === weekOffset ? miniPick.date : null}
            onDay={(date) => {
              const offset = weeksFrom(thisMonday, date)
              setWeekOffset(offset)
              setMiniPick({ date, offset })
              setView('week')
            }}
          />
        </div>
        <SectionHead ix={dayList ? '05' : '04'} title="Practice" />
        <div className="sb">
          <PracticeList practice={practice} />
        </div>
        {picked ? (
          <>
            <SectionHead ix={dayList ? '06' : '05'} title="Event" />
            <div className="sb">
              <EventInfo e={picked} onDone={markDone} onRemove={remove} />
            </div>
          </>
        ) : null}
      </div>
    </>
  )
}

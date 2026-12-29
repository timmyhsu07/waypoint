// Contour: Calendar. The week as seven stacked profiles (or as an hour grid), the month, a mini month, the next
// event, the picked day, event details with Done, and the practice lane under the events. Read only.

import { useState } from 'react'
import { clockOf, eventKey, wsName } from '../../demo'
import { wholeText } from '../../kit/dues'
import { EventRemoval } from '../../kit/EventRemoval'
import { DAY_END, DAY_START, hourLabel12, type SampleEvent } from '../../sample'
import { nowOf } from './now'
import { Choice, Label } from './parts'
import { WeekRidges } from './profiles'
import { nextEvent } from './profile'
import type { ScreenProps } from './screens'

const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const HOUR_PX = 26
const ALL_DAY: Record<number, string> = { 0: 'Finals week', 1: 'Finals week', 2: 'Finals week', 3: 'Finals week', 4: 'Finals week' }
const DEC14 = new Date(2026, 11, 14).getTime()
const DAY_MS = 864e5

export function CalendarScreen({ d, o }: ScreenProps) {
  const wk = d.view.week
  const state = d.state
  const NOW = nowOf(state.data.now)
  const WEEK_DAYS = state.data.weekDays
  const clock = clockOf(state.data.now)
  const monday = clock.monday.getTime()
  // The all-day line belongs to the week of 14 December 2026 only.
  const allDay = !d.live && monday === DEC14 && wk.sample
  const [look, setLook] = useState<'ridges' | 'grid'>('ridges')
  const [dayPick, setDayPick] = useState<number>(0)
  const upcoming = wk.sample ? nextEvent(wk.events.filter((e) => e.day === 0), NOW.hour) : null
  const picked = d.view.pickedEvent
  const sel: (SampleEvent & { key: string; done: boolean }) | null = picked ?? (upcoming ? { ...upcoming, key: eventKey(upcoming), done: !!state.eventDone[eventKey(upcoming)] } : null)
  const mm = d.view.miniMonth
  const month = state.calView === 'month'
  const p = d.view.practice
  const hours = Array.from({ length: DAY_END - DAY_START }, (_, i) => DAY_START + i)
  const dayEvents = wk.events.filter((e) => e.day === dayPick).sort((a, b) => a.start - b.start)

  const gotoWeekOf = (date: Date) => {
    const target = Math.floor((date.getTime() - monday) / (7 * DAY_MS))
    const by = target - state.weekOffset
    for (let i = 0; i < Math.abs(by); i++) (by > 0 ? d.nextWeek : d.prevWeek)()
    d.setCalView('week')
    setDayPick(Math.max(0, Math.min(6, (date.getDay() + 6) % 7)))
  }
  const dateOf = (day: number) => new Date(clock.year, clock.month + state.miniMonth, day)
  const dayIdx = (day: number) => Math.round((dateOf(day).getTime() - monday) / DAY_MS)
  const busy = (day: number) => {
    const idx = dayIdx(day)
    if (state.miniMonth !== 0 || idx < 0 || idx > 6) return 0
    return d.view.week.events.filter((e) => e.day === idx && e.kind === 'event').reduce((n, e) => n + e.end - e.start, 0)
  }
  const prev = () => (month ? d.moveMiniMonth(-1) : d.prevWeek())
  const next = () => (month ? d.moveMiniMonth(1) : d.nextWeek())
  const today = () => (month ? d.moveMiniMonth(-state.miniMonth) : d.thisWeek(state.weekOffset))
  const title = month ? mm.label : wk.label
  const range = month ? '' : wk.range
  const isPast = (e: SampleEvent) => wk.sample && e.day === 0 && e.end <= NOW.hour

  return (
    <div className="ct-cols ct-cols-2r ct-cal">
      <section className="ct-center" aria-label={`${title} ${range}`}>
        <div className="ct-cal-head">
          <div>
            <h2 className="ct-display ct-cal-title">{title}</h2>
            {range ? <p className="ct-serif">{range}</p> : null}
          </div>
          <div className="ct-actions">
            <Choice label="Calendar view" value={state.calView} options={[['week', 'Week'], ['month', 'Month']]} onChange={d.setCalView} />
            {!month ? <Choice label="Week drawn as" value={look} options={[['ridges', 'Ridges'], ['grid', 'Grid']]} onChange={setLook} /> : null}
            <button type="button" className="ct-btn" onClick={prev}>
              Previous
            </button>
            <button type="button" className="ct-btn" aria-pressed={month ? state.miniMonth === 0 : state.weekOffset === 0} onClick={today}>
              {month ? 'This month' : 'This week'}
            </button>
            <button type="button" className="ct-btn" onClick={next}>
              Next
            </button>
            {!d.live && <button type="button" className="ct-btn" onClick={() => d.doAct('Opened', 'Google Calendar in Chrome')}>
              Google Calendar
            </button>}
          </div>
        </div>

        {month ? (
          <div className="ct-month" role="grid" aria-label={mm.label}>
            {DAY_SHORT.map((n) => (
              <span key={n} className="ct-month-h ct-meta" role="columnheader">
                {n}
              </span>
            ))}
            {Array.from({ length: mm.lead }, (_, i) => (
              <span key={`l${i}`} />
            ))}
            {mm.cells.map((c) => {
              const evs = state.miniMonth === 0 && dayIdx(c.day) >= 0 && dayIdx(c.day) <= 6 ? wk.events.filter((e) => e.day === dayIdx(c.day)) : []
              return (
                <div key={c.day} className="ct-month-cell" data-today={c.today || undefined} role="gridcell">
                  <button type="button" className="ct-month-d ct-num" onClick={() => gotoWeekOf(dateOf(c.day))} aria-label={`Open the week of ${mm.label.split(' ')[0]} ${c.day}`}>
                    {c.day}
                  </button>
                  {evs.slice(0, 2).map((e) => (
                    <button key={eventKey(e)} type="button" className="ct-chip" data-deadline={e.kind === 'deadline' || undefined} onClick={() => { d.pickEvent(eventKey(e)) }}>
                      {e.title}
                    </button>
                  ))}
                  {evs.length > 2 ? <span className="ct-more ct-meta">+{evs.length - 2} more</span> : null}
                </div>
              )
            })}
          </div>
        ) : look === 'ridges' || o.narrow ? (
          <WeekRidges events={wk.events} sample={wk.sample} days={WEEK_DAYS} nowH={NOW.hour} selected={sel} onSelect={(e) => d.pickEvent(eventKey(e))} narrow={o.narrow} />
        ) : (
          <div className="ct-wgrid" role="group" aria-label="Week grid">
            <div className="ct-wg-heads">
              <span />
              {WEEK_DAYS.map((l, i) => (
                <button key={l} type="button" className="ct-wg-head" data-today={(wk.sample && i === 0) || undefined} aria-pressed={dayPick === i} onClick={() => setDayPick(i)}>
                  {l}
                </button>
              ))}
            </div>
            <div className="ct-wg-allday">
              <span className="ct-meta">All day</span>
              {WEEK_DAYS.map((_, i) => (
                <span key={i} className="ct-meta">
                  {[allDay && ALL_DAY[i], ...wk.allDay.filter((e) => e.day === i).map(wholeText)].filter(Boolean).join(', ')}
                </span>
              ))}
            </div>
            <div className="ct-wg-body" style={{ height: hours.length * HOUR_PX }}>
              {hours.map((h) => (
                <span key={h} className="ct-hline" style={{ top: (h - DAY_START) * HOUR_PX }}>
                  <i className="ct-num">{hourLabel12(h, true)}</i>
                </span>
              ))}
              {wk.events.map((e) => {
                const key = eventKey(e)
                return (
                  <button
                    key={key}
                    type="button"
                    className="ct-wg-block"
                    data-past={isPast(e) || undefined}
                    data-done={state.eventDone[key] || undefined}
                    data-deadline={e.kind === 'deadline' || undefined}
                    aria-pressed={sel?.key === key}
                    style={{ left: `calc(52px + (100% - 52px) * ${e.day} / 7 + 2px)`, width: 'calc((100% - 52px) / 7 - 4px)', top: (e.start - DAY_START) * HOUR_PX, height: Math.max(20, (e.end - e.start) * HOUR_PX - 2) }}
                    onClick={() => d.pickEvent(key)}
                  >
                    <span className="ct-num">{hourLabel12(e.start, true)}</span> {e.title}
                  </button>
                )
              })}
              {wk.sample ? <span className="ct-nowline" style={{ top: (NOW.hour - DAY_START) * HOUR_PX }} aria-hidden="true" /> : null}
            </div>
          </div>
        )}

        <Label as="h3" aside={`${p.hours} of 12 h`}>
          Practice
        </Label>
        <div className="ct-lane" role="img" aria-label="Practice sessions this week">
          {DAY_SHORT.map((n, i) => (
            <span key={n} className="ct-lane-day">
              <span className="ct-meta">{n}</span>
              {p.sessions
                .filter((s) => s.day === i)
                .map((s, k) => (
                  <i key={k} style={{ width: `${Math.min(100, (s.minutes / 180) * 100)}%` }} title={`${s.minutes} min`} />
                ))}
              {i === 0 && p.running ? <i className="is-run" style={{ width: `${Math.min(100, (Math.max(1, Number(p.elapsed.split(':')[0]) + 1) / 180) * 100)}%` }} title="Running" /> : null}
            </span>
          ))}
        </div>
        <ul className="ct-rows ct-rows-tight">
          {p.sessions.map((s, i) => (
            <li key={i} className="ct-row">
              <span className="ct-row-time ct-num">{DAY_SHORT[s.day]}</span>
              <span className="ct-row-main">{hourLabel12(s.start)}</span>
              <span className="ct-row-meta ct-num">{s.minutes} min</span>
            </li>
          ))}
          <li className="ct-row">
            <span className="ct-row-main">Week total</span>
            <span className="ct-row-meta ct-num">
              {p.hours} of 12 h
            </span>
          </li>
        </ul>
        <button type="button" className={p.running ? 'ct-btn is-stop' : 'ct-btn is-go'} onClick={p.running ? d.practiceStop : d.practiceStart}>
          {p.running ? `Stop ${p.elapsed}` : 'Start practice'}
        </button>
      </section>

      <aside className="ct-side ct-right" aria-label="Month, next event and details">
        <Label as="h2" aside={
          <span className="ct-actions">
            <button type="button" className="ct-btn is-small" aria-label="Previous month" onClick={() => d.moveMiniMonth(-1)}>‹</button>
            <button type="button" className="ct-btn is-small" aria-label="Next month" onClick={() => d.moveMiniMonth(1)}>›</button>
          </span>
        }>
          {mm.label}
        </Label>
        <div className="ct-mini" role="grid" aria-label={`${mm.label}, mini month`}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((n, i) => (
            <span key={i} className="ct-meta" role="columnheader">
              {n}
            </span>
          ))}
          {Array.from({ length: mm.lead }, (_, i) => (
            <span key={`l${i}`} />
          ))}
          {mm.cells.map((c) => (
            <button key={c.day} type="button" role="gridcell" className="ct-mini-d ct-num" data-today={c.today || undefined} data-dot={c.dot || undefined} onClick={() => gotoWeekOf(dateOf(c.day))} aria-label={`${mm.label.split(' ')[0]} ${c.day}${c.today ? ', today' : ''}`}>
              {c.day}
              {busy(c.day) > 8 ? <b aria-hidden="true">▪</b> : c.dot ? <i aria-hidden="true" /> : null}
            </button>
          ))}
        </div>

        <Label as="h2">Next event</Label>
        {upcoming ? (
          <button type="button" className="ct-evcard ct-evcard-btn" onClick={() => d.pickEvent(eventKey(upcoming))}>
            <span className="ct-evcard-title">{upcoming.title}</span>
            <span className="ct-num ct-t2">
              {hourLabel12(upcoming.start)} to {hourLabel12(upcoming.end)}
            </span>
          </button>
        ) : (
          <p className="ct-quiet">Nothing coming up.</p>
        )}

        <Label as="h2" aside={DAY_SHORT[dayPick]}>
          Events that day
        </Label>
        {dayEvents.length ? (
          <ul className="ct-rows">
            {dayEvents.map((e) => (
              <li key={eventKey(e)}>
                <button type="button" className="ct-row ct-row-btn" aria-pressed={sel?.key === eventKey(e)} onClick={() => d.pickEvent(eventKey(e))}>
                  <span className="ct-row-main">{e.title}</span>
                  <span className="ct-row-meta ct-num">{hourLabel12(e.start)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ct-quiet">Nothing that day.</p>
        )}

        <Label as="h2">Details</Label>
        {sel ? (
          <div className="ct-evcard">
            <p className="ct-evcard-title">{sel.title}</p>
            <p className="ct-num ct-t2">
              {DAY_SHORT[sel.day]} {WEEK_DAYS[sel.day]?.split(' ')[1]}, {hourLabel12(sel.start)} to {hourLabel12(sel.end)}
            </p>
            <p className="ct-meta">
              {wsName(sel.ws, state.data.workspaces)}
              {sel.kind === 'deadline' ? ', deadline' : ''}
            </p>
            <button type="button" className="ct-btn is-small" aria-pressed={sel.done} onClick={() => d.toggleEventDone(sel.key)}>
              {sel.done ? '[NOT DONE]' : '[DONE]'}
            </button>{' '}
            <button type="button" className="ct-btn is-small" onClick={() => d.removeEvent(sel)}>
              Remove
            </button>
          </div>
        ) : (
          <p className="ct-quiet">Pick an event.</p>
        )}
        <EventRemoval d={d} btn="ct-btn is-small" quiet="ct-meta" list />
      </aside>
    </div>
  )
}

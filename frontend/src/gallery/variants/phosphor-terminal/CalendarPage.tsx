// Calendar: the week as blocks on the ground, over the same week as a flat grid of hours. Read only: Google
// Calendar opens in Chrome.

import { Fragment } from 'react'
import { dayEvents, eventKey, type WeekView } from '../../demo'
import type { Hub } from '../../kit/hub'
import { loadOf } from '../../kit/hubLive'
import { wholeText, wholeWord } from '../../kit/dues'
import { useKeys } from '../../kit/keys'
import { RemoveCorner } from '../../kit/EventRemoval'
import { WeekPick, turner } from '../../kit/WeekPick'
import { openUrl } from '../../../shell'
import { DAY, addDays, sideBySide, weekOf } from '../../kit/rules'
import type { SampleEvent } from '../../sample'
import type { Demo } from '../../useDemo'
import { WeekBlocks } from './art'
import { END, START, clock12, duration, frac } from './levels'
import { GOOGLE_CALENDAR, waiting } from './live'
import { EventPanel, IconBtn, PracticeTimer, Sec, Seg } from './parts'

const HOURS = Array.from({ length: END - START }, (_, i) => START + i)
const short = (h: number) => clock12(h).replace(':00', '')
/** This week's Monday, which the weeks here are counted from (weekOf counts from the day it is given). */
const mondayOf = (v: Hub['v']) => {
  const x = addDays(v.now.iso, -v.now.day)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

export function CalendarPage({ d, hub }: { d: Demo; hub: Hub }) {
  const { v } = hub
  const { calView, weekOffset, miniMonth } = d.state
  const month = calView === 'month'
  const step = (by: number) => (month ? d.moveMiniMonth(by) : by < 0 ? d.prevWeek() : d.nextWeek())
  const { view } = turner(d)
  useKeys(d, { w: () => view('week'), m: () => view('month'), ArrowLeft: () => step(-1), ArrowRight: () => step(1) })

  const now = v.now.hour
  const events = v.week.events
  const here = weekOffset === 0
  const today = v.now.day
  const monday = mondayOf(v)
  const wait = waiting(d, 'week')
  /** One date's events. This week's state is the app's own load; another week's is that week's. */
  const dayOn = (date: Date) => {
    const x = dayEvents(d.state, date)
    return weekOf(monday, date) === 0 ? { ...x, state: loadOf(d, 'week') } : x
  }
  const base = addDays(v.now.iso, 0)
  const monthStates = v.miniMonth.cells.map((x) => dayOn(new Date(base.getFullYear(), base.getMonth() + miniMonth, x.day, 12)).state)
  const shownState = month ? ((['failed', 'loading'] as const).find((s) => monthStates.includes(s)) ?? 'ready') : here ? loadOf(d, 'week') : v.week.state
  const allDay = v.week.allDay
  const goTo = (date: Date) => {
    d.thisWeek(weekOffset - weekOf(monday, date))
    d.setCalView('week')
  }
  const sessions = [...v.practice.sessions, ...(v.prep.running ? [{ day: today, start: now, minutes: Math.max(4, (d.state.practice.startedS ?? 0) / 60) }] : [])]
  const pickedDay = v.pickedEvent?.day ?? today
  const sideDate = addDays(v.pickedEvent?.week ?? monday, pickedDay)
  const side = dayOn(sideDate)
  const isToday = sideDate.getTime() === addDays(monday, today).getTime()
  const sideWait = weekOf(monday, sideDate) === 0 ? wait : side.state === 'loading' ? 'Loading…' : side.state === 'failed' ? 'Couldn’t load this week' : null
  const over = (e: SampleEvent) => !!d.state.eventDone[eventKey(e)] || (here && (e.day < today || (e.day === today && e.end <= now)))
  const pick = (key: string) => d.pickEvent(d.state.pickedEvent === key ? null : key)

  return (
    <div className="pt-cal">
      <div className="pt-cal-main">
        <header className="pt-cal-head">
          <h1 className="pt-neon">{month ? v.miniMonth.label : v.week.label}</h1>
          <WeekPick d={d} label={month ? 'Pick a month' : v.week.range} className="pt-btn" />
          <span className="pt-gap" />
          <Seg label="View" value={calView} options={[{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }]} onPick={view} />
          {shownState === 'loading' && <span className="pt-dim">Loading…</span>}
          {shownState === 'failed' && (
            <span className="pt-dim">
              Couldn’t load this week{' '}
              <button type="button" className="pt-tb" onClick={() => void d.reload?.(['week'])}>
                Retry
              </button>
            </span>
          )}
          <button type="button" className="pt-btn" onClick={() => (d.live ? openUrl(GOOGLE_CALENDAR) : d.doAct('Opened', 'Google Calendar in Chrome'))}>
            Google Calendar ↗
          </button>
        </header>

        {month ? (
          <Month d={d} hub={hub} goTo={goTo} dayOn={dayOn} />
        ) : (
          <>
            <WeekBlocks events={events} sessions={here ? sessions : []} now={here ? now : null} today={today} picked={d.state.pickedEvent} done={d.state.eventDone} onPick={pick} />
            <div className="pt-week">
              <div className="pt-week-heads">
                <span />
                {DAY.map((name, i) => (
                  <p key={name} data-today={(here && i === today) || undefined}>
                    <b>
                      {name} {addDays(monday, weekOffset * 7 + i).getDate()}
                    </b>
                    {here && <span>{v.weekLoad[i].hours} h</span>}
                  </p>
                ))}
              </div>
              <div className="pt-allday" style={allDay.length ? { gridTemplateColumns: '50px repeat(7, minmax(0, 1fr))' } : undefined}>
                <span>All day</span>
                {allDay.length ? (
                  DAY.map((name, i) => (
                    <span key={name} title={name}>
                      {allDay
                        .filter((e) => e.day === i)
                        .map(wholeText)
                        .join(', ')}
                    </span>
                  ))
                ) : (
                  <span>{shownState === 'ready' && 'No all-day events'}</span>
                )}
              </div>
              <div className="pt-week-body">
                <div className="pt-hours" aria-hidden>
                  {HOURS.map((h) => (
                    <span key={h} style={{ top: `${frac(h) * 100}%` }}>
                      {short(h)}
                    </span>
                  ))}
                </div>
                {DAY.map((name, i) => {
                  const at = sideBySide(events.filter((e) => e.day === i))
                  const beside = (e: SampleEvent) => {
                    const { col, cols } = at.get(e)!
                    return cols > 1 ? { left: `calc(3px + (100% - 17px) * ${col / cols})`, right: 'auto', width: `calc((100% - 17px) / ${cols} - 2px)` } : {}
                  }
                  /** The block's right corner, 28 px in. */
                  const cornerOf = (e: SampleEvent) => ({ top: `${frac(e.start) * 100}%`, left: `calc((100% - 17px) * ${(at.get(e)!.col + 1) / at.get(e)!.cols} - 27px)` })
                  return (
                  <div key={name} className="pt-weekday" data-today={(here && i === today) || undefined}>
                    {events
                      .filter((e) => e.day === i)
                      .map((e) => (
                        <Fragment key={eventKey(e)}>
                        <button
                          type="button"
                          className="pt-block2"
                          data-ws={e.ws}
                          data-over={over(e) || undefined}
                          data-kind={e.kind}
                          aria-pressed={d.state.pickedEvent === eventKey(e)}
                          title={`${e.title}, ${clock12(e.start)} to ${clock12(e.end)}`}
                          style={{ top: `${frac(e.start) * 100}%`, height: `${(frac(e.end) - frac(e.start)) * 100}%`, ...beside(e) }}
                          onClick={() => pick(eventKey(e))}
                        >
                          <span>
                            {e.title} <em>{short(e.start)}</em>
                          </span>
                        </button>
                        <RemoveCorner d={d} e={e} className="on-block" style={cornerOf(e)} />
                        </Fragment>
                      ))}
                    {here &&
                      sessions
                        .filter((x) => x.day === i)
                        .map((x, k) => (
                          <span
                            key={k}
                            className="pt-lane"
                            data-on={(v.prep.running && x.start === now) || undefined}
                            role="img"
                            aria-label={`Practice, ${clock12(x.start)}, ${duration(x.minutes)}`}
                            title={`Practice, ${clock12(x.start)}, ${duration(x.minutes)}`}
                            style={{ top: `${frac(x.start) * 100}%`, height: `${(frac(x.start + x.minutes / 60) - frac(x.start)) * 100}%` }}
                          />
                        ))}
                    {here && i === today && <span className="pt-weeknow" style={{ top: `${frac(now) * 100}%` }} />}
                  </div>
                  )
                })}
              </div>
            </div>
          </>
        )}
      </div>

      <aside className="pt-cal-side pt-scroll">
        <Sec title={v.pickedEvent ? 'Event' : 'Next event'}>
          <EventPanel d={d} hub={hub} list />
        </Sec>
        <Sec title={isToday ? 'Today' : `${DAY[pickedDay]} ${sideDate.getDate()}`}>
          <ul className="pt-lines">
            {sideWait && <li className="pt-quiet">{sideWait}</li>}
            {side.allDay.map((e, i) => (
              <li key={`all${i}`} className="pt-line">
                <span>{e.title}</span>
                <i aria-hidden />
                <span>{e.due ? 'Due' : 'All day'}</span>
                <RemoveCorner d={d} e={e} />
              </li>
            ))}
            {side.events.map((e) => (
              <li key={eventKey(e)} data-done={d.state.eventDone[eventKey(e)] || undefined}>
                <button type="button" onClick={() => d.pickEvent(eventKey(e))}>
                  <span>{e.title}</span>
                  <i aria-hidden />
                  <span>{clock12(e.start)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Sec>
        <Sec
          title={v.miniMonth.label}
          aside={
            <span className="pt-btns">
              <IconBtn icon="left" label="Previous month" onClick={() => d.moveMiniMonth(-1)} />
              <IconBtn icon="right" label="Next month" onClick={() => d.moveMiniMonth(1)} />
            </span>
          }
        >
          <div className="pt-mini">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => (
              <span key={i}>{x}</span>
            ))}
            {Array.from({ length: v.miniMonth.lead }, (_, i) => (
              <span key={`l${i}`} />
            ))}
            {v.miniMonth.cells.map((x) => {
              const date = new Date(base.getFullYear(), base.getMonth() + miniMonth, x.day, 12)
              const off = weekOf(monday, date)
              const i = (date.getDay() + 6) % 7
              const on = dayOn(date)
              const busy = on.events.length + on.allDay.length > 0
              const full = off === 0 && v.weekLoad[i].hours > 8
              return (
                <button key={x.day} type="button" data-today={x.today || undefined} aria-current={off === weekOffset && !month ? 'true' : undefined} onClick={() => goTo(date)}>
                  {x.day}
                  {(busy || full) && <i data-full={full || undefined} aria-label={full ? 'over 8 hours' : 'busy'} />}
                </button>
              )
            })}
          </div>
        </Sec>
        <Sec title="Practice">
          <PracticeTimer d={d} />
          <ul className="pt-lines">
            {v.practice.sessions.map((x, i) => (
              <li key={i} className="pt-line">
                <span>
                  {DAY[x.day]} {clock12(x.start)}
                </span>
                <i aria-hidden />
                <span>{duration(x.minutes)}</span>
              </li>
            ))}
          </ul>
        </Sec>
      </aside>
    </div>
  )
}

function Month({ d, hub, goTo, dayOn }: { d: Demo; hub: Hub; goTo: (x: Date) => void; dayOn: (x: Date) => Pick<WeekView, 'events' | 'allDay'> }) {
  const { v } = hub
  const base = addDays(v.now.iso, 0)
  const { cells, lead } = v.miniMonth
  const rows = Math.ceil((lead + cells.length) / 7)
  return (
    <div className="pt-month">
      <div className="pt-month-names">
        {DAY.map((x) => (
          <span key={x}>{x}</span>
        ))}
      </div>
      <div className="pt-month-grid" style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {Array.from({ length: lead }, (_, i) => (
          <span key={`l${i}`} data-out />
        ))}
        {cells.map((x) => {
          const date = new Date(base.getFullYear(), base.getMonth() + d.state.miniMonth, x.day, 12)
          const { events: list, allDay } = dayOn(date)
          const whole = allDay.slice(0, 3)
          const more = list.length + allDay.length - 3
          return (
            <div key={x.day} data-today={x.today || undefined}>
              <button type="button" className="pt-month-day" aria-label={`Open the week of ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`} onClick={() => goTo(date)}>
                {x.day}
              </button>
              {whole.map((e, k) => (
                <span key={`all${k}`} className="pt-mchip" title={`${e.title}, ${wholeWord(e)}`}>
                  {wholeText(e)}
                </span>
              ))}
              {list.slice(0, 3 - whole.length).map((e) => (
                <button key={eventKey(e)} type="button" className="pt-mchip" data-ws={e.ws} data-over={d.state.eventDone[eventKey(e)] || undefined} aria-pressed={d.state.pickedEvent === eventKey(e)} title={`${e.title}, ${clock12(e.start)}`} onClick={() => d.pickEvent(eventKey(e))}>
                  {e.title}
                </button>
              ))}
              {more > 0 && (
                <button type="button" className="pt-tb" onClick={() => goTo(date)}>
                  +{more} more
                </button>
              )}
            </div>
          )
        })}
        {Array.from({ length: rows * 7 - lead - cells.length }, (_, i) => (
          <span key={`t${i}`} data-out />
        ))}
      </div>
    </div>
  )
}

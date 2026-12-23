// Topo drift, Calendar: the week as seven profiles. Each day is the land walked from 8 AM to 10 PM, rising where
// its hours are taken; under each lies that day's column of hours. Read only: Google Calendar opens in Chrome.

import { useMemo } from 'react'
import { eventKey } from '../../demo'
import type { SampleEvent } from '../../sample'
import type { Demo } from '../../useDemo'
import type { Hub } from '../../kit/hub'
import { DAY_END, DAY_START, hour12, span } from './model'
import type { Palette } from './palette'
import { EventPanel, PracticeTimer, Profile, Sec } from './parts'
import { useKeys } from '../../kit/keys'
import { DAY, addDays, dayFrac, dayMarks, weekOf } from './rules'
import type { Opts } from './settings'

const HOURS = Array.from({ length: DAY_END - DAY_START + 1 }, (_, i) => DAY_START + i)
export function CalendarPage({ d, hub }: { d: Demo; hub: Hub; p: Palette; opts: Opts }) {
  const { v } = hub
  const { calView, weekOffset, miniMonth } = d.state
  const month = calView === 'month'
  const step = (by: number) => (month ? d.moveMiniMonth(by) : by < 0 ? d.prevWeek() : d.nextWeek())
  const home = () => (month ? d.moveMiniMonth(-miniMonth) : d.thisWeek(weekOffset))
  useKeys(d, { w: () => d.setCalView('week'), m: () => d.setCalView('month'), ArrowLeft: () => step(-1), ArrowRight: () => step(1) })

  const now = v.now.hour
  const events = v.week.events
  const here = weekOffset === 0
  const goTo = (date: Date) => {
    d.thisWeek(weekOffset - weekOf(v.now.iso, date))
    d.setCalView('week')
  }
  const busy = v.weekLoad.map((x, i) => ({ hours: x.hours, any: hub.events.some((e) => e.day === i) }))
  const running = v.prep.running
  const sessions = [...v.practice.sessions, ...(running ? [{ day: 0, start: now, minutes: Math.max(4, (d.state.practice.startedS ?? 0) / 60) }] : [])]
  const pickedDay = v.pickedEvent?.day ?? 0
  const dayList = hub.events.filter((e) => e.day === pickedDay).sort((a, b) => a.start - b.start)
  const isDone = (e: SampleEvent) => !!d.state.eventDone[eventKey(e)]
  const isPast = (e: SampleEvent) => here && e.day === 0 && e.end <= now
  const days = useMemo(() => DAY.map((_, i) => ({ date: addDays(v.now.iso, weekOffset * 7 + i), marks: dayMarks(events.filter((e) => e.day === i)) })), [v.now.iso, weekOffset, events])

  return (
    <div className="td-page td-cal">
      <div className="td-cal-main">
        <header className="td-cal-head">
          <h1 className="td-h1">{month ? v.miniMonth.label : v.week.label}</h1>
          <span className="td-quiet">{month ? '' : v.week.range}</span>
          <span className="td-foot-gap" />
          <span className="td-segs" role="group" aria-label="View">
            <button type="button" aria-pressed={!month} onClick={() => d.setCalView('week')}>
              Week
            </button>
            <button type="button" aria-pressed={month} onClick={() => d.setCalView('month')}>
              Month
            </button>
          </span>
          <span className="td-segs" role="group" aria-label="Move">
            <button type="button" onClick={() => step(-1)} aria-label={month ? 'Previous month' : 'Previous week'}>
              ←
            </button>
            <button type="button" onClick={home}>
              This {month ? 'month' : 'week'}
            </button>
            <button type="button" onClick={() => step(1)} aria-label={month ? 'Next month' : 'Next week'}>
              →
            </button>
          </span>
          <button type="button" className="td-btn" onClick={() => d.doAct('Opened', 'Google Calendar in Chrome')}>
            Google Calendar ↗
          </button>
        </header>

        {month ? (
          <Month d={d} hub={hub} goTo={goTo} />
        ) : (
          <div className="td-week-grid">
            <div className="td-wg-heads">
              <span />
              {days.map((x, i) => (
                <div key={i} className={`td-wg-head${here && i === 0 ? ' is-today' : ''}`}>
                  <p>
                    <b>
                      {DAY[i]} {x.date.getDate()}
                    </b>
                    {here && <span className="td-num">{v.weekLoad[i].hours} h</span>}
                  </p>
                  <Profile marks={x.marks} height={78} w={420} seed={i * 7 + 3} strata={7} label={`${DAY[i]}, 8 AM to 10 PM`} />
                </div>
              ))}
            </div>
            <div className="td-wg-allday">
              <span className="td-small">All day</span>
              <span className="td-small">No all-day events</span>
            </div>
            <div className="td-wg-body">
              <div className="td-wg-hours" aria-hidden="true">
                {HOURS.slice(0, -1).map((h) => (
                  <span key={h} className="td-num" style={{ top: `${dayFrac(h) * 100}%` }}>
                    {hour12(h)}
                  </span>
                ))}
              </div>
              {DAY.map((name, i) => (
                <div key={name} className={`td-wg-day${here && i === 0 ? ' is-today' : ''}`}>
                  {events
                    .filter((e) => e.day === i)
                    .map((e) => {
                      const key = eventKey(e)
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`td-block${isPast(e) || isDone(e) ? ' is-past' : ''}${e.kind === 'deadline' ? ' is-deadline' : ''}`}
                          aria-pressed={d.state.pickedEvent === key}
                          style={{ top: `${dayFrac(e.start) * 100}%`, height: `${(dayFrac(e.end) - dayFrac(e.start)) * 100}%` }}
                          onClick={() => d.pickEvent(d.state.pickedEvent === key ? null : key)}
                        >
                          <span>
                            <em>{hour12(e.start)}</em> <b>{e.title}</b>
                          </span>
                        </button>
                      )
                    })}
                  {here &&
                    sessions
                      .filter((x) => x.day === i)
                      .map((x, k) => (
                        <span
                          key={k}
                          className={`td-lane${running && x.start === now ? ' is-on' : ''}`}
                          role="img"
                          aria-label={`Practice, ${hour12(x.start)}, ${span(x.minutes)}`}
                          title={`Practice, ${hour12(x.start)}, ${span(x.minutes)}`}
                          style={{ top: `${dayFrac(x.start) * 100}%`, height: `${(dayFrac(x.start + x.minutes / 60) - dayFrac(x.start)) * 100}%` }}
                        />
                      ))}
                  {here && i === 0 && (
                    <span className="td-wg-now" style={{ top: `${dayFrac(now) * 100}%` }}>
                      <b className="td-num">{v.now.time}</b>
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <aside className="td-cal-side">
        <Sec title={v.pickedEvent ? 'Event' : 'Next event'}>
          <EventPanel d={d} hub={hub} />
        </Sec>
        <Sec title={pickedDay === 0 ? 'Today' : `${DAY[pickedDay]} ${addDays(v.now.iso, pickedDay).getDate()}`}>
          <ul className="td-pairs">
            {dayList.map((e) => (
              <li key={eventKey(e)} className={`td-pair${isDone(e) ? ' is-done' : ''}`}>
                <button type="button" className="td-side-btn td-check-text" onClick={() => d.pickEvent(eventKey(e))}>
                  {e.title}
                </button>
                <span className="td-small">{hour12(e.start)}</span>
              </li>
            ))}
          </ul>
        </Sec>
        <Sec
          title={v.miniMonth.label}
          aside={
            <span className="td-pairbtns">
              <button type="button" className="td-plus" aria-label="Previous month" onClick={() => d.moveMiniMonth(-1)}>
                ←
              </button>
              <button type="button" className="td-plus" aria-label="Next month" onClick={() => d.moveMiniMonth(1)}>
                →
              </button>
            </span>
          }
        >
          <div className="td-mini">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => (
              <span key={i} className="td-small">
                {x}
              </span>
            ))}
            {Array.from({ length: v.miniMonth.lead }, (_, i) => (
              <span key={`l${i}`} />
            ))}
            {v.miniMonth.cells.map((x) => {
              const date = new Date(addDays(v.now.iso, 0).getFullYear(), addDays(v.now.iso, 0).getMonth() + miniMonth, x.day, 12)
              const off = weekOf(v.now.iso, date)
              const b = off === 0 ? busy[(date.getDay() + 6) % 7] : null
              return (
                <button key={x.day} type="button" className={x.today ? 'is-today' : undefined} aria-current={off === weekOffset && !month ? 'true' : undefined} onClick={() => goTo(date)}>
                  {x.day}
                  {b?.any && <i className={b.hours > 8 ? 'is-full' : undefined} aria-label={b.hours > 8 ? 'over 8 hours' : 'busy'} />}
                </button>
              )
            })}
          </div>
        </Sec>
        <Sec title="Practice">
          <PracticeTimer d={d} />
          <ul className="td-pairs td-gap">
            {v.practice.sessions.map((x, i) => (
              <li key={i} className="td-pair">
                <span>
                  <i className="td-lane-key" aria-hidden="true" /> {DAY[x.day]} {hour12(x.start)}
                </span>
                <span className="td-num">{span(x.minutes)}</span>
              </li>
            ))}
          </ul>
        </Sec>
      </aside>
    </div>
  )
}

function Month({ d, hub, goTo }: { d: Demo; hub: Hub; goTo: (x: Date) => void }) {
  const { v } = hub
  const base = addDays(v.now.iso, 0)
  const cells = v.miniMonth.cells
  const rows = Math.ceil((v.miniMonth.lead + cells.length) / 7)
  return (
    <div className="td-month">
      <div className="td-month-names">
        {DAY.map((x) => (
          <span key={x} className="td-small">
            {x}
          </span>
        ))}
      </div>
      <div className="td-month-grid" style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {Array.from({ length: v.miniMonth.lead }, (_, i) => (
          <span key={`l${i}`} className="td-month-cell is-out" />
        ))}
        {cells.map((c) => {
          const date = new Date(base.getFullYear(), base.getMonth() + d.state.miniMonth, c.day, 12)
          const i = weekOf(v.now.iso, date) === 0 ? (date.getDay() + 6) % 7 : -1
          const list = hub.events.filter((e) => e.day === i).sort((a, b) => a.start - b.start)
          return (
            <div key={c.day} className={`td-month-cell${c.today ? ' is-today' : ''}`}>
              <button type="button" className="td-month-day" aria-label={`Open the week of ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`} onClick={() => goTo(date)}>
                {c.day}
              </button>
              {list.slice(0, 3).map((e) => (
                <button key={eventKey(e)} type="button" className={`td-mchip${d.state.eventDone[eventKey(e)] ? ' is-past' : ''}`} aria-pressed={d.state.pickedEvent === eventKey(e)} onClick={() => d.pickEvent(eventKey(e))}>
                  {hour12(e.start)} {e.title}
                </button>
              ))}
              {list.length > 3 && (
                <button type="button" className="td-mchip td-more-chip" onClick={() => goTo(date)}>
                  +{list.length - 3} more
                </button>
              )}
            </div>
          )
        })}
        {Array.from({ length: rows * 7 - v.miniMonth.lead - cells.length }, (_, i) => (
          <span key={`t${i}`} className="td-month-cell is-out" />
        ))}
      </div>
    </div>
  )
}

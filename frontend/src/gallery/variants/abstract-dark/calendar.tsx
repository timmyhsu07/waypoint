// Abstract, white on black: the Calendar, read only. A week or a month in the center; the next event, the picked
// day, event details, the mini month and practice at the right.

import { eventKey, mmss } from '../../demo'
import { ALL_DAY } from './data'
import { DAY_END, DAY_START, hourLabel12, type SampleEvent } from '../../sample'
import type { Demo } from '../../useDemo'
import { dayHead, daysFromMonday, nowOf } from './helpers'
import { Head, Seg, useKeys } from './parts'
import { useLocal } from './store'

const DAY_COUNT = DAY_END - DAY_START
/** The week offset (0 is the shown week) that holds a date. */
const weekOf = (now: number, y: number, m: number, day: number) => Math.floor(daysFromMonday(now, y, m, day) / 7)

function dayHeads(now: number, offset: number): string[] {
  return Array.from({ length: 7 }, (_, i) => dayHead(now, 7 * offset + i))
}

const isPast = (e: SampleEvent, off: number, now: { hour: number; dayIdx: number }) =>
  off < 0 || (off === 0 && (e.day < now.dayIdx || (e.day === now.dayIdx && e.end <= now.hour)))

export function CalendarScreen({ d }: { d: Demo }) {
  const { s, up } = useLocal()
  const view = d.state.calView
  const off = d.state.weekOffset
  const mo = s.monthOffset
  const step = (by: number) => (view === 'week' ? (by < 0 ? d.prevWeek() : d.nextWeek()) : up({ monthOffset: mo + by }))
  const today = () => (view === 'week' ? d.thisWeek(off) : up({ monthOffset: 0 }))
  useKeys({ w: () => d.setCalView('week'), m: () => d.setCalView('month'), ArrowLeft: () => step(-1), ArrowRight: () => step(1) })

  const wk = d.view.week
  const nowAt = new Date(d.state.data.now)
  const monthFirst = new Date(nowAt.getFullYear(), nowAt.getMonth() + mo, 1)
  const title = view === 'week' ? wk.label : `${monthFirst.toLocaleString('en-US', { month: 'long' })} ${monthFirst.getFullYear()}`
  const sub = view === 'week' ? wk.range : 'Read only'

  return (
    <div className="ad-screen">
      <section className="ad-center" aria-label={view === 'week' ? 'The week' : 'The month'}>
        <div className="ad-cal-head">
          <div className="ad-cal-title">
            <h2 className="ad-display ad-cal-week">{title}</h2>
            <p className="ad-serif" style={{ fontSize: 20 }}>
              {sub}
            </p>
          </div>
          <div className="ad-cal-weeknav" role="group" aria-label="Change period">
            <Seg label="View" value={view} options={[['week', 'Week'], ['month', 'Month']]} onPick={d.setCalView} />
            <button type="button" className="ad-btn" onClick={() => step(-1)} aria-label={`Previous ${view}`}>
              Previous
            </button>
            <button type="button" className="ad-btn" onClick={today} disabled={view === 'week' ? off === 0 : mo === 0}>
              This {view}
            </button>
            <button type="button" className="ad-btn" onClick={() => step(1)} aria-label={`Next ${view}`}>
              Next
            </button>
            {!d.live && <button type="button" className="ad-btn" onClick={() => d.doAct('Opened', 'Google Calendar in Chrome')}>
              Google Calendar
            </button>}
          </div>
        </div>

        {view === 'week' ? <Week d={d} /> : <Month d={d} />}
      </section>

      <Side d={d} />
    </div>
  )
}

function Week({ d }: { d: Demo }) {
  const wk = d.view.week
  const off = d.state.weekOffset
  const NOW = nowOf(d.state.data.now)
  const heads = dayHeads(d.state.data.now, off)
  const added = new Set(d.state.addedEvents)
  const p = d.view.practice
  return (
    <>
      <div className="ad-allday-row" style={{ marginTop: 18 }}>
        <span className="ad-meta">All day</span>
        {!d.live && off === 0 ? ALL_DAY.map((a) => <span key={a.title} className="ad-chip" style={{ gridColumn: a.day + 2 }}>{a.title}</span>) : null}
      </div>
      <div className="ad-week" style={{ position: 'relative', marginTop: 6 }}>
        <div className="ad-week-gutter" aria-hidden="true">
          {Array.from({ length: DAY_COUNT }, (_, i) => (
            <span key={i}>{hourLabel12(DAY_START + i, true)}</span>
          ))}
        </div>
        {heads.map((h, day) => (
          <div key={h}>
            <div className={`ad-day-head${off === 0 && day === NOW.dayIdx ? ' is-today' : ''}`} aria-current={off === 0 && day === NOW.dayIdx ? 'date' : undefined}>
              {h}
            </div>
            <div className="ad-day-col">
              {wk.events
                .filter((e) => e.day === day)
                .map((e) => {
                  const k = eventKey(e)
                  const done = !!d.state.eventDone[k]
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={d.state.pickedEvent === k}
                      onClick={() => d.pickEvent(d.state.pickedEvent === k ? null : k)}
                      className={`ad-ev${e.kind === 'deadline' ? ' is-deadline' : ''}${added.has(e) ? ' is-added' : ''}${e.end - e.start < 1 ? ' is-short' : ''}${isPast(e, off, NOW) || done ? ' is-striped' : ''}${d.state.pickedEvent === k ? ' is-picked' : ''}`}
                      style={{ top: `calc(${e.start - DAY_START} * var(--hh) + 1px)`, height: `calc(${Math.max(0.55, e.end - e.start)} * var(--hh) - 2px)` }}
                    >
                      {e.end - e.start < 1 ? (
                        <>
                          {e.title}
                          <span className="ad-ev-time">{hourLabel12(e.start)}</span>
                        </>
                      ) : (
                        <>
                          <div>
                            {e.kind === 'deadline' ? 'Due: ' : ''}
                            {e.title}
                          </div>
                          <div className="ad-ev-time">
                            {hourLabel12(e.start)}
                            {done ? ', done' : ''}
                          </div>
                        </>
                      )}
                    </button>
                  )
                })}
              {off === 0 && day === NOW.dayIdx ? <span className="ad-cal-now" style={{ top: `calc(${NOW.hour - DAY_START} * var(--hh))` }} aria-label={`Now, ${NOW.time}`} role="img" /> : null}
            </div>
          </div>
        ))}
        {!wk.sample ? (
          <div className="ad-cal-empty">
            <p>Nothing here.</p>
          </div>
        ) : null}
      </div>

      <div className="ad-lane" aria-label="Practice lane">
        <span className="ad-meta">Practice</span>
        {off === 0
          ? Array.from({ length: 7 }, (_, day) => (
              <span key={day} className="ad-lane-cell">
                {p.sessions
                  .filter((x) => x.day === day)
                  .map((x, i) => (
                    <span key={i} className="ad-lane-bar" style={{ width: `${Math.min(100, (x.minutes / 180) * 100)}%` }} title={`${hourLabel12(x.start)}, ${x.minutes} min`}>
                      {x.minutes / 60} h
                    </span>
                  ))}
                {p.running && day === NOW.dayIdx ? (
                  <span className="ad-lane-bar is-running" style={{ width: `${Math.min(100, 12 + (d.state.practice.startedS ?? 0) / 6)}%` }}>
                    {p.elapsed}
                  </span>
                ) : null}
              </span>
            ))
          : null}
      </div>

      <div className="ad-weeklist">
        {heads.map((h, day) => {
          const evs = wk.events.filter((e) => e.day === day).sort((a, b) => a.start - b.start)
          if (evs.length === 0) return null
          return (
            <div key={h}>
              <h3 className="ad-label">{h}</h3>
              <ul className="ad-rows">
                {evs.map((e) => (
                  <li key={eventKey(e)} className="ad-kv">
                    <span>
                      {e.kind === 'deadline' ? 'Due: ' : ''}
                      {e.title}
                    </span>
                    <span>{hourLabel12(e.start)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </>
  )
}

function Month({ d }: { d: Demo }) {
  const { s } = useLocal()
  const week = d.state.data.week
  const mo = s.monthOffset
  const nowD = new Date(d.state.data.now)
  const first = new Date(nowD.getFullYear(), nowD.getMonth() + mo, 1)
  const days = new Date(nowD.getFullYear(), nowD.getMonth() + mo + 1, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  const goWeek = (day: number) => {
    d.thisWeek(d.state.weekOffset - weekOf(nowD.getTime(), first.getFullYear(), first.getMonth(), day))
    d.setCalView('week')
  }
  const events = (day: number) => {
    const idx = daysFromMonday(nowD.getTime(), first.getFullYear(), first.getMonth(), day)
    return mo === 0 && idx >= 0 && idx <= 6 ? week.filter((e) => e.day === idx) : []
  }
  return (
    <div className="ad-month" role="grid" aria-label="Month">
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((n) => (
        <span key={n} className="ad-meta ad-month-head" role="columnheader">
          {n}
        </span>
      ))}
      {Array.from({ length: lead }, (_, i) => (
        <span key={`b${i}`} />
      ))}
      {Array.from({ length: days }, (_, i) => {
        const day = i + 1
        const ev = events(day)
        const isToday = mo === 0 && day === nowD.getDate()
        return (
          <div key={day} className={`ad-month-cell${isToday ? ' is-today' : ''}`} role="gridcell">
            <button type="button" className="ad-month-date" onClick={() => goWeek(day)} aria-label={`Open the week of ${first.toLocaleString('en-US', { month: 'long' })} ${day}`}>
              {day}
            </button>
            {ev.slice(0, 2).map((e) => (
              <button key={eventKey(e)} type="button" className={`ad-chip${e.kind === 'deadline' ? ' is-deadline' : ''}`} onClick={() => { d.pickEvent(eventKey(e)) }}>
                {e.title}
              </button>
            ))}
            {ev.length > 2 ? (
              <button type="button" className="ad-meta ad-more-btn" onClick={() => goWeek(day)}>
                +{ev.length - 2} more
              </button>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

function Side({ d }: { d: Demo }) {
  const v = d.view
  const picked = v.pickedEvent
  const mm = v.miniMonth
  const p = v.practice
  const NOW = nowOf(d.state.data.now)
  const WEEK = d.state.data.week
  const now = WEEK.filter((e) => e.day === NOW.dayIdx && e.start > NOW.hour).sort((a, b) => a.start - b.start)[0]
  const dayIdx = picked ? picked.day : NOW.dayIdx
  const dayEvents = WEEK.filter((e) => e.day === dayIdx).sort((a, b) => a.start - b.start)
  const goDay = (day: number) => {
    d.thisWeek(d.state.weekOffset - weekOf(d.state.data.now, NOW.year, new Date(d.state.data.now).getMonth() + d.state.miniMonth, day))
    d.setCalView('week')
  }
  return (
    <section className="ad-side" aria-label="Calendar details">
      <div>
        <Head>Next event</Head>
        {now ? (
          <>
            <p>{now.title}</p>
            <p className="ad-meta">
              Today, {hourLabel12(now.start)} to {hourLabel12(now.end)}
            </p>
          </>
        ) : (
          <p className="ad-t3">Nothing more today.</p>
        )}
      </div>

      <div>
        <Head aside={dayHead(d.state.data.now, dayIdx)}>{picked ? "Picked day's events" : "Today's events"}</Head>
        <ul className="ad-rows">
          {dayEvents.map((e) => (
            <li key={eventKey(e)} className="ad-kv">
              <span>{e.title}</span>
              <span>{hourLabel12(e.start)}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <Head>Event details</Head>
        {picked ? (
          <>
            <p>{picked.title}</p>
            <p className="ad-meta">
              {dayHead(d.state.data.now, picked.day)}, {hourLabel12(picked.start)} to {hourLabel12(picked.end)}
            </p>
            <button type="button" className={`ad-btn${picked.done ? ' is-primary' : ''}`} style={{ marginTop: 8 }} aria-pressed={picked.done} onClick={() => d.toggleEventDone(picked.key)}>
              {picked.done ? '[DONE]' : '[NOT DONE]'}
            </button>
          </>
        ) : (
          <p className="ad-t3">Pick an event.</p>
        )}
      </div>

      <div>
        <Head aside={
          <span className="ad-minimonth-nav">
            <button type="button" className="ad-link" onClick={() => d.moveMiniMonth(-1)} aria-label="Previous month">‹</button>
            <button type="button" className="ad-link" onClick={() => d.moveMiniMonth(1)} aria-label="Next month">›</button>
          </span>
        }>
          {mm.label}
        </Head>
        <div className="ad-mini" role="grid" aria-label={mm.label}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((n, i) => (
            <span key={i} className="ad-meta">{n}</span>
          ))}
          {Array.from({ length: mm.lead }, (_, i) => <span key={`b${i}`} />)}
          {mm.cells.map((c) => {
            const idx = daysFromMonday(d.state.data.now, NOW.year, new Date(d.state.data.now).getMonth(), c.day)
            const heavy = d.state.miniMonth === 0 && idx >= 0 && idx < 7 && (v.weekLoad[idx]?.hours ?? 0) > 8
            return (
              <button key={c.day} type="button" className={`ad-mini-day${c.today ? ' is-today' : ''}`} onClick={() => goDay(c.day)} aria-label={`Show the week of ${mm.label} ${c.day}${c.dot ? ', busy' : ''}${heavy ? ', over 8 hours' : ''}`}>
                {c.day}
                {heavy ? <b aria-hidden="true">▪</b> : c.dot ? <i aria-hidden="true" /> : null}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <Head aside={`${p.hours} of 12 h`}>Practice</Head>
        <ul className="ad-rows">
          {p.sessions.map((x, i) => (
            <li key={i} className="ad-kv">
              <span>{dayHead(d.state.data.now, x.day)}, {hourLabel12(x.start)}</span>
              <span>{x.minutes / 60} h</span>
            </li>
          ))}
        </ul>
        <div className="ad-practice" style={{ marginTop: 8 }}>
          <span className="ad-num">{p.running ? p.elapsed : mmss(0)}</span>
          <button type="button" className={`ad-btn${p.running ? '' : ' is-primary'}`} onClick={p.running ? d.practiceStop : d.practiceStart}>
            {p.running ? 'STOP' : 'START'}
          </button>
        </div>
      </div>
    </section>
  )
}

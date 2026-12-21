// Topo drift, Today: the day as one ridge, 8 AM to 10 PM. Events are raised ground with their names on the
// flat tops, to dos due today are planned into the free time after now as low rises, the rest of the free time
// is calm water, and now is a light line. Below: the to dos, the next event and the week's load in profile.

import { useMemo, useRef, useState } from 'react'
import type { Demo } from '../../useDemo'
import { sourcesKey } from './field'
import type { Opts } from './index'
import { DAY_END, DAY_START, calmSpans, daySources, eventHeight, freeBlocks, freeLabelAt, hour12, hourX, plan, span, todayEvents } from './model'
import type { Palette } from './palette'
import { useGaps } from './gaps'
import Terrain, { type Lit } from './Terrain'

function AddTodo({ d }: { d: Demo }) {
  // Kept local: typing never re-renders the page or the land.
  const [text, setText] = useState('')
  const add = () => {
    if (!text.trim()) return
    d.addTodo(text)
    setText('')
  }
  return (
    <form
      className="td-add"
      onSubmit={(e) => {
        e.preventDefault()
        add()
      }}
    >
      <label className="td-label" htmlFor="td-add">
        Add a to do
      </label>
      <div className="td-add-row">
        <input id="td-add" className="td-input" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" spellCheck={false} />
        <button type="submit" className="td-btn" disabled={!text.trim()}>
          Add
        </button>
      </div>
    </form>
  )
}

function WeekProfile({ d }: { d: Demo }) {
  const load = d.view.weekLoad
  const max = Math.max(8, ...load.map((x) => x.hours))
  const W = 300
  const H = 84
  const xs = load.map((_, i) => 12 + (i * (W - 24)) / (load.length - 1))
  const ys = load.map((x) => H - 8 - (x.hours / max) * (H - 24))
  const line = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join(' ')
  return (
    <figure className="td-week">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Hours busy each day this week">
        <path d={`${line} L${xs[xs.length - 1]} ${H - 8} L${xs[0]} ${H - 8} Z`} className="td-week-fill" />
        <path d={line} className="td-week-line" />
        <line x1={0} x2={W} y1={H - 8} y2={H - 8} className="td-week-base" />
        {xs.map((x, i) => (
          <circle key={i} cx={x} cy={ys[i]} r={i === 0 ? 3.5 : 2} className={i === 0 ? 'td-week-now' : 'td-week-dot'} />
        ))}
      </svg>
      <figcaption className="td-week-days">
        {load.map((x, i) => (
          <span key={x.label} className={i === 0 ? 'is-today' : undefined}>
            <b>{x.label}</b>
            <span>{x.text}</span>
          </span>
        ))}
      </figcaption>
    </figure>
  )
}

export function TodayPage({ d, p, opts }: { d: Demo; p: Palette; opts: Opts }) {
  const v = d.view
  const CLOCK = { hour: v.now.hour, time: v.now.time, date: v.now.dateLong, week: v.now.weekLabel }
  const events = todayEvents(v)
  const free = freeBlocks(events)
  const planned = plan(v.todos, free, CLOCK.hour)
  const sources = daySources(events, planned, v.todos)
  const sig = sourcesKey(sources)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useMemo(() => sources, [sig])
  const calmAll = calmSpans(free, planned)
  const calm = calmAll.map(({ x0, x1, y0, y1 }) => ({ x0, x1, y0, y1 }))
  const [lit, setLit] = useState<Lit>(null)
  const next = events.find((e) => e.start > CLOCK.hour)
  const done = v.doneCount
  const urgent = v.todos.filter((t) => t.urgent && !t.done).length
  const plannedAt = new Map(planned.map((x) => [x.todo.id, x]))
  const over = useRef<HTMLDivElement>(null)
  const gaps = useGaps(over, `${sig}|${calmAll.length}`)
  const rest = next ? { name: next.title, detail: `next, ${hour12(next.start)} to ${hour12(next.end)}`, z: eventHeight(next, v.todos) } : null
  const hours = Array.from({ length: (DAY_END - DAY_START) / 2 + 1 }, (_, i) => DAY_START + i * 2)

  return (
    <div className="td-page td-day">
      <div className="td-day-head">
        <div className="td-mono">{CLOCK.week}</div>
        <h1 className="td-h1 td-big">{CLOCK.date}</h1>
        <p className="td-quiet">
          {v.freeTime.text}. {done.done} of {done.total} to dos done, {urgent} urgent.
        </p>
      </div>

      <div className="td-band">
        <Terrain sources={stable} sig={sig} palette={p} step={opts.fine ? 0.065 : 0.1} rough={0.1} drift={opts.drift} calm={calm} gaps={gaps} rest={rest} lit={lit} />
        <div className="td-over" ref={over}>
          {events.map((e) => {
            const id = `ev:${e.start}:${e.title}`
            return (
              <div
                key={id}
                className={`td-ev${e.start + 0.01 < CLOCK.hour ? ' is-past' : ''}`}
                style={{ left: `${hourX((e.start + e.end) / 2) * 100}%`, width: `${(hourX(e.end) - hourX(e.start)) * 100}%` }}
                tabIndex={0}
                onFocus={() => setLit({ id })}
                onBlur={() => setLit(null)}
                onPointerEnter={() => setLit({ id })}
                onPointerLeave={() => setLit(null)}
              >
                <b data-gap>{e.title}</b>
                <span className="td-mono" data-gap>
                  {hour12(e.start)}
                </span>
              </div>
            )
          })}
          {free.map((b) => (
            <div key={b.start} className="td-free td-mono" data-gap style={{ left: `${freeLabelAt(b, calmAll) * 100}%` }}>
              {span((b.end - b.start) * 60)} free
            </div>
          ))}
          {planned
            .filter((x) => !x.todo.done)
            .map((x) => (
              <div key={x.todo.id} className="td-planned td-mono" data-gap style={{ left: `${hourX(x.end) * 100}%` }}>
                {x.todo.text}
              </div>
            ))}
          <div className="td-now" style={{ left: `${hourX(CLOCK.hour) * 100}%` }}>
            <span className="td-now-tag" data-gap>Now {CLOCK.time}</span>
          </div>
        </div>
      </div>
      <div className="td-hours td-mono" aria-hidden="true">
        {hours.map((h) => (
          <span key={h} style={{ left: `${hourX(h) * 100}%` }}>
            {hour12(h)}
          </span>
        ))}
      </div>

      <div className="td-day-grid">
        <section className="td-todos" aria-label="To dos">
          <div className="td-sec-head">
            <h2 className="td-h2">To dos</h2>
            <span className="td-mono">
              {done.done} of {done.total} done
            </span>
          </div>
          <AddTodo d={d} />
          <ul className="td-list td-todo-list">
            {v.todos.map((t) => {
              const at = plannedAt.get(t.id)
              const id = `todo:${t.id}`
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={t.done}
                    className={`td-check td-todo${t.done ? ' is-done' : ''}`}
                    onClick={() => d.toggleTodo(t.id)}
                    onFocus={() => at && setLit({ id })}
                    onBlur={() => setLit(null)}
                    onPointerEnter={() => at && setLit({ id })}
                    onPointerLeave={() => setLit(null)}
                  >
                    <span className="td-box" aria-hidden="true" />
                    <span className="td-check-text">{t.text}</span>
                    <span className="td-todo-ws">{t.wsName}</span>
                    <span className={`td-mono${t.urgent && !t.done ? ' td-urgent' : ''}`}>{at && !t.done ? `${hour12(at.start)}` : t.when}</span>
                    <span className="td-mono td-len">{t.length}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
        <aside className="td-side">
          <section>
            <h2 className="td-h2">Next</h2>
            {next ? (
              <div
                className="td-next"
                tabIndex={0}
                onFocus={() => setLit({ id: `ev:${next.start}:${next.title}` })}
                onBlur={() => setLit(null)}
              >
                <div className="td-next-time">{hour12(next.start)}</div>
                <div className="td-next-title">{next.title}</div>
                <div className="td-quiet">
                  In {span((next.start - CLOCK.hour) * 60)}, until {hour12(next.end)}
                </div>
              </div>
            ) : (
              <p className="td-quiet">No more events today.</p>
            )}
          </section>
          <section>
            <h2 className="td-h2">This week</h2>
            <WeekProfile d={d} />
          </section>
        </aside>
      </div>
    </div>
  )
}

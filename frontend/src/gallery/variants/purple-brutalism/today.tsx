// Purple brutalism, Today: the clock and the next event as the page's one yellow block, the day as a ruled
// strip of hours with events as slabs and a now line, then the to dos as a numbered ruled list beside the
// week's load and this week's practice.

import { useState, type FormEvent } from 'react'
import type { Demo } from '../../useDemo'
import { cells, hourText, pad, span } from './util'

const START = 8
const END = 22
const HOURS = Array.from({ length: END - START }, (_, i) => START + i)
const pct = (h: number) => `${((Math.min(END, Math.max(START, h)) - START) / (END - START)) * 100}%`

function AddTodo({ d }: { d: Demo }) {
  const [text, setText] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    d.addTodo(text)
    setText('')
  }
  return (
    <form className="pb-add" onSubmit={submit}>
      <label className="pb-k2" htmlFor="pb-add-todo">
        Add to do
      </label>
      <input id="pb-add-todo" className="pb-input" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="pb-btn" disabled={!text.trim()}>
        Add
      </button>
    </form>
  )
}

export function TodayPage({ d }: { d: Demo }) {
  const v = d.view
  const now = v.now
  const events = v.week.events.filter((e) => e.day === 0).sort((a, b) => a.start - b.start)
  const next = events.find((e) => e.start > now.hour)
  const current = events.find((e) => e.start <= now.hour && e.end > now.hour)
  const dc = v.doneCount
  const p = v.prep
  const focus = v.focus
  const coming = v.week.events.filter((e) => e.day > 0).sort((a, b) => a.day - b.day || a.start - b.start)
  return (
    <div className="pb-today">
      <section className="pb-focal pb-grain pb-today-focal" aria-label="Now">
        <div className="pb-now">
          <span className="pb-k2">Now · {now.dateLong}</span>
          <span className="pb-now-time">{now.time}</span>
          <span className="pb-focal-sub">{now.place}</span>
        </div>
        <div className="pb-next">
          <span className="pb-k2">{current ? 'In progress' : 'Next'}</span>
          {current || next ? (
            <>
              <span className="pb-next-title">{(current ?? next)?.title}</span>
              <span className="pb-mono">
                {hourText((current ?? next)!.start)} to {hourText((current ?? next)!.end)}
                {!current && next && ` · in ${span((next.start - now.hour) * 60)}`}
              </span>
            </>
          ) : (
            <span className="pb-next-title">Nothing else today</span>
          )}
          <span>{v.freeTime.text}</span>
          <div className="pb-focal-actions">
            <button type="button" className="pb-btn-focal" onClick={d.toggleFocus}>
              {focus.running ? `Stop focus ${focus.left}` : 'Start focus, 25 min'}
            </button>
          </div>
          {focus.what && <span>On: {focus.what}</span>}
        </div>
      </section>

      <section className="pb-cell pb-side-stats" aria-label="Progress">
        <div className="pb-big-count">
          <span className="pb-strip-n">
            {pad(dc.done)}/{pad(dc.total)}
          </span>
          <span className="pb-k2">To dos done</span>
        </div>
        <div className="pb-practice">
          <span className="pb-k2">
            Practice this week · {p.hours} h of {p.target} to {p.targetHigh} h
          </span>
          <span className="pb-cells" role="img" aria-label={`${p.hours} of ${p.target} hours`}>
            {cells(p.share, 12).map((on, i) => (
              <span key={i} className={on ? 'pb-c pb-c-on' : 'pb-c'} />
            ))}
          </span>
          <button type="button" className={p.running ? 'pb-btn pb-btn-on' : 'pb-btn'} onClick={d.togglePrepTimer}>
            {p.running ? `Stop practice ${p.run}` : 'Start practice'}
          </button>
        </div>
      </section>

      <section className="pb-cell pb-day" aria-label="Today's hours">
        <div className="pb-day-scale">
          {HOURS.map((h) => (
            <span key={h} className="pb-day-h" style={{ left: pct(h) }}>
              {hourText(h).replace(':00', '')}
            </span>
          ))}
        </div>
        <div className="pb-day-track">
          {HOURS.map((h) => (
            <span key={h} className="pb-day-tick" style={{ left: pct(h) }} />
          ))}
          <span className="pb-day-past" style={{ width: pct(now.hour) }} />
          {events.map((e) => (
            <div
              key={`${e.start}-${e.title}`}
              className={e.kind === 'deadline' ? 'pb-ev pb-ev-dl' : 'pb-ev'}
              style={{ left: pct(e.start), width: `calc(${pct(e.end)} - ${pct(e.start)})` }}
            >
              <span className="pb-ev-t">{e.title}</span>
              <span className="pb-mono">{hourText(e.start)}</span>
            </div>
          ))}
          <span className="pb-day-now" style={{ left: pct(now.hour) }}>
            <span className="pb-day-now-k">{now.time}</span>
          </span>
        </div>
      </section>

      <section className="pb-cell pb-todos" aria-label="To dos">
        <div className="pb-cell-head">
          <h2 className="pb-display pb-h2">To dos</h2>
          <span className="pb-mono pb-dim">{pad(v.todos.filter((t) => !t.done).length)} open</span>
        </div>
        <AddTodo d={d} />
        <ol className="pb-rows">
          {v.todos.map((t, i) => (
            <li key={t.id} className={t.done ? 'pb-row pb-row-todo-full pb-row-done' : 'pb-row pb-row-todo-full'}>
              <span className="pb-mono pb-dim">{pad(i + 1)}</span>
              <label className="pb-check">
                <input type="checkbox" checked={t.done} onChange={() => d.toggleTodo(t.id)} />
                <span className={t.done ? 'pb-done' : undefined}>{t.text}</span>
              </label>
              <span className="pb-dim">{t.wsName}</span>
              <span className="pb-mono">{t.length || '·'}</span>
              <span className={t.done ? 'pb-mono pb-dim' : t.urgent || t.when === 'Today' ? 'pb-due' : 'pb-mono'}>
                {t.urgent && !t.done ? `Due ${t.when}` : t.when}
              </span>
              <button type="button" className="pb-mini" disabled={t.done} onClick={() => d.startTodo(t.id)} aria-label={`Start timer on ${t.text}`}>
                Start
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className="pb-cell pb-week" aria-label="This week">
        <div className="pb-cell-head">
          <h2 className="pb-display pb-h2">{v.week.label}</h2>
          <span className="pb-dim">Hours booked</span>
        </div>
        <ul className="pb-rows">
          {v.weekLoad.map((day, i) => (
            <li key={day.label} className={i === 0 ? 'pb-row pb-row-week pb-row-today' : 'pb-row pb-row-week'}>
              <span className="pb-k2">{day.label}</span>
              <span className="pb-cells" aria-hidden="true">
                {cells(day.hours / 10, 10).map((on, j) => (
                  <span key={j} className={on ? (day.hot ? 'pb-c pb-c-hot' : 'pb-c pb-c-on') : 'pb-c'} />
                ))}
              </span>
              <span className="pb-mono">{day.text}</span>
            </li>
          ))}
        </ul>
        <h3 className="pb-k2 pb-sub-h pb-coming-h">Coming up · {pad(coming.length)}</h3>
        <ul className="pb-rows">
          {coming.map((e) => (
            <li key={`${e.day}-${e.start}-${e.title}`} className="pb-row pb-row-coming">
              <span className="pb-k2">{v.weekLoad[e.day]?.label}</span>
              <span className="pb-ell">{e.title}</span>
              <span className={e.kind === 'deadline' ? 'pb-due' : 'pb-mono'}>{e.kind === 'deadline' ? `Due ${hourText(e.start)}` : hourText(e.start)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

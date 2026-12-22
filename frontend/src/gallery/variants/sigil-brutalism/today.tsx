// Sigil brutalism, Today: the clock and the next event as the page's one yellow block, the day as a ruled
// strip of hours with events as slabs and a now line, then the to dos as a numbered ruled list beside the
// week's load and this week's practice.

import { Sigil } from './frame'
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
    <form className="sb-add" onSubmit={submit}>
      <label className="sb-k2" htmlFor="sb-add-todo">
        Add to do
      </label>
      <input id="sb-add-todo" className="sb-input" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="sb-btn" disabled={!text.trim()}>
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
    <div className="sb-today">
      <section className="sb-focal sb-today-focal" aria-label="Now">
        <Sigil pulse={`${(current ?? next)?.title ?? ""}:${dc.done}`} />
        <div className="sb-now">
          <span className="sb-k2">Now · {now.dateLong}</span>
          <span className="sb-now-time">{now.time}</span>
          <span className="sb-focal-sub">{now.place}</span>
        </div>
        <div className="sb-next">
          <span className="sb-k2">{current ? 'In progress' : 'Next'}</span>
          {current || next ? (
            <>
              <span className="sb-next-title">{(current ?? next)?.title}</span>
              <span className="sb-mono">
                {hourText((current ?? next)!.start)} to {hourText((current ?? next)!.end)}
                {!current && next && ` · in ${span((next.start - now.hour) * 60)}`}
              </span>
            </>
          ) : (
            <span className="sb-next-title">Nothing else today</span>
          )}
          <span>{v.freeTime.text}</span>
          <div className="sb-focal-actions">
            <button type="button" className="sb-btn-focal" onClick={d.toggleFocus}>
              {focus.running ? `Stop focus ${focus.left}` : 'Start focus, 25 min'}
            </button>
          </div>
          {focus.what && <span>On: {focus.what}</span>}
        </div>
      </section>

      <section className="sb-cell sb-side-stats" aria-label="Progress">
        <div className="sb-big-count">
          <span className="sb-strip-n">
            {pad(dc.done)}/{pad(dc.total)}
          </span>
          <span className="sb-k2">To dos done</span>
        </div>
        <div className="sb-practice">
          <span className="sb-k2">
            Practice this week · {p.hours} h of {p.target} to {p.targetHigh} h
          </span>
          <span className="sb-cells" role="img" aria-label={`${p.hours} of ${p.target} hours`}>
            {cells(p.share, 12).map((on, i) => (
              <span key={i} className={on ? 'sb-c sb-c-on' : 'sb-c'} />
            ))}
          </span>
          <button type="button" className={p.running ? 'sb-btn sb-btn-on' : 'sb-btn'} onClick={d.togglePrepTimer}>
            {p.running ? `Stop practice ${p.run}` : 'Start practice'}
          </button>
        </div>
      </section>

      <section className="sb-cell sb-day" aria-label="Today's hours">
        <div className="sb-day-scale">
          {HOURS.map((h) => (
            <span key={h} className="sb-day-h" style={{ left: pct(h) }}>
              {hourText(h).replace(':00', '')}
            </span>
          ))}
        </div>
        <div className="sb-day-track">
          {HOURS.map((h) => (
            <span key={h} className="sb-day-tick" style={{ left: pct(h) }} />
          ))}
          <span className="sb-day-past" style={{ width: pct(now.hour) }} />
          {events.map((e) => (
            <div
              key={`${e.start}-${e.title}`}
              className={e.kind === 'deadline' ? 'sb-ev sb-ev-dl' : 'sb-ev'}
              style={{ left: pct(e.start), width: `calc(${pct(e.end)} - ${pct(e.start)})` }}
            >
              <span className="sb-ev-t">{e.title}</span>
              <span className="sb-mono">{hourText(e.start)}</span>
            </div>
          ))}
          <span className="sb-day-now" style={{ left: pct(now.hour) }}>
            <span className="sb-day-now-k">{now.time}</span>
          </span>
        </div>
      </section>

      <section className="sb-cell sb-todos" aria-label="To dos">
        <div className="sb-cell-head">
          <h2 className="sb-display sb-h2">To dos</h2>
          <span className="sb-mono sb-dim">{pad(v.todos.filter((t) => !t.done).length)} open</span>
        </div>
        <AddTodo d={d} />
        <ol className="sb-rows">
          {v.todos.map((t, i) => (
            <li key={t.id} className={t.done ? 'sb-row sb-row-todo-full sb-row-done' : 'sb-row sb-row-todo-full'}>
              <span className="sb-mono sb-dim">{pad(i + 1)}</span>
              <label className="sb-check">
                <input type="checkbox" checked={t.done} onChange={() => d.toggleTodo(t.id)} />
                <span className={t.done ? 'sb-done' : undefined}>{t.text}</span>
              </label>
              <span className="sb-dim">{t.wsName}</span>
              <span className="sb-mono">{t.length || '·'}</span>
              <span className={t.done ? 'sb-mono sb-dim' : t.urgent || t.when === 'Today' ? 'sb-due' : 'sb-mono'}>
                {t.urgent && !t.done ? `Due ${t.when}` : t.when}
              </span>
              <button type="button" className="sb-mini" disabled={t.done} onClick={() => d.startTodo(t.id)} aria-label={`Start timer on ${t.text}`}>
                Start
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className="sb-cell sb-week" aria-label="This week">
        <div className="sb-cell-head">
          <h2 className="sb-display sb-h2">{v.week.label}</h2>
          <span className="sb-dim">Hours booked</span>
        </div>
        <ul className="sb-rows">
          {v.weekLoad.map((day, i) => (
            <li key={day.label} className={i === 0 ? 'sb-row sb-row-week sb-row-today' : 'sb-row sb-row-week'}>
              <span className="sb-k2">{day.label}</span>
              <span className="sb-cells" aria-hidden="true">
                {cells(day.hours / 10, 10).map((on, j) => (
                  <span key={j} className={on ? (day.hot ? 'sb-c sb-c-hot' : 'sb-c sb-c-on') : 'sb-c'} />
                ))}
              </span>
              <span className="sb-mono">{day.text}</span>
            </li>
          ))}
        </ul>
        <h3 className="sb-k2 sb-sub-h sb-coming-h">Coming up · {pad(coming.length)}</h3>
        <ul className="sb-rows">
          {coming.map((e) => (
            <li key={`${e.day}-${e.start}-${e.title}`} className="sb-row sb-row-coming">
              <span className="sb-k2">{v.weekLoad[e.day]?.label}</span>
              <span className="sb-ell">{e.title}</span>
              <span className={e.kind === 'deadline' ? 'sb-due' : 'sb-mono'}>{e.kind === 'deadline' ? `Due ${hourText(e.start)}` : hourText(e.start)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

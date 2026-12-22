// Cybersigil, Today: the day inside one tall frame. Its spine runs 8 AM to 10 PM; each event is a notch cut
// into it (a thorn at the start, a bracket for its length), a deadline a barbed notch; free stretches are
// measured between them; now is the one accent notch. To dos sit beside the spine.

import { useRef, type FormEvent } from 'react'
import { eventKey } from '../../demo'
import type { Demo } from '../../useDemo'
import { Divider, Frame } from './frame'
import { spineCap, spineNotch } from './sigil'
import { duration, hour12 } from './util'

const NOTCH = 14
const NOW_HALF = 30

const START = 8
const END = 22
const pct = (h: number) => `${((Math.min(END, Math.max(START, h)) - START) / (END - START)) * 100}%`

function AddTodo({ d }: { d: Demo }) {
  const ref = useRef<HTMLInputElement>(null)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = ref.current?.value.trim()
    if (!v) return
    d.addTodo(v)
    if (ref.current) ref.current.value = ''
  }
  return (
    <form className="cs-add" onSubmit={submit}>
      <label className="cs-label" htmlFor="cs-add-in">
        Add a to do
      </label>
      <input id="cs-add-in" ref={ref} className="cs-input" autoComplete="off" />
      <button type="submit" className="cs-btn">
        Add
      </button>
    </form>
  )
}

function Spine({ d }: { d: Demo }) {
  const v = d.view
  const now = v.now.hour
  const events = v.week.events.filter((e) => e.day === 0).sort((a, b) => a.start - b.start)
  const timed = events.filter((e) => e.kind === 'event')
  const free: { start: number; end: number }[] = []
  let at = START
  for (const e of timed) {
    if (e.start - at >= 0.75) free.push({ start: at, end: e.start })
    at = Math.max(at, e.end)
  }
  if (END - at >= 0.75) free.push({ start: at, end: END })
  const hours = Array.from({ length: END - START + 1 }, (_, i) => START + i)
  return (
    <div className="cs-spine-wrap" role="group" aria-label={`Today from ${hour12(START, true)} to ${hour12(END, true)}, ${events.length} events`}>
      <div className="cs-spine" aria-hidden="true">
        <span className="cs-spine-past" style={{ height: pct(now) }} />
      </div>
      {hours.map((h) => (
        <span key={h} className="cs-hour cs-num" style={{ top: pct(h) }} aria-hidden="true">
          {hour12(h, true)}
        </span>
      ))}
      {free.map((f) => (
        <span key={f.start} className="cs-free" style={{ top: pct(f.start), height: `calc(${pct(f.end)} - ${pct(f.start)})` }}>
          <span>Free {duration(f.end - f.start)}</span>
        </span>
      ))}
      {events.map((e) => {
        const key = eventKey(e)
        const done = !!d.state.eventDone[key]
        const deadline = e.kind === 'deadline'
        return (
          <div key={key} className="cs-notch" data-kind={e.kind} data-past={e.end <= now || undefined} style={{ top: pct(e.start), height: deadline ? undefined : `calc(${pct(e.end)} - ${pct(e.start)})` }}>
            {!deadline && <span className="cs-notch-len" aria-hidden="true" />}
            <svg className="cs-notch-mark" width={NOTCH * 2 + 8} height={24} aria-hidden="true">
              <path d={spineNotch(NOTCH + 4, 12, NOTCH)} />
            </svg>
            <span className="cs-notch-body">
              <span className={done ? 'cs-struck' : ''}>{e.title}</span>
              <span className="cs-t2 cs-num">
                {deadline ? `Due ${hour12(e.start)}` : `${hour12(e.start)} to ${hour12(e.end)}`}
                {done && ' · Done'}
              </span>
            </span>
            <button type="button" className="cs-btn cs-btn-s" aria-pressed={done} aria-label={`${done ? 'Reopen' : 'Mark done'}: ${e.title}`} onClick={() => d.toggleEventDone(key)}>
              {done ? 'Reopen' : 'Mark done'}
            </button>
          </div>
        )
      })}
      <svg className="cs-cap cs-cap-top" width={48} height={30} aria-hidden="true">
        <path d={spineCap(24, 28, -1)} />
      </svg>
      <svg className="cs-cap cs-cap-bot" width={48} height={30} aria-hidden="true">
        <path d={spineCap(24, 2, 1)} />
      </svg>
      <div className="cs-now" style={{ top: pct(now) }}>
        <svg width={NOW_HALF * 2 + 8} height={30} aria-hidden="true">
          <path d={spineNotch(NOW_HALF + 4, 15, NOW_HALF)} />
        </svg>
        <span className="cs-num">Now {v.now.time}</span>
      </div>
    </div>
  )
}

function TodoRow({ d, t }: { d: Demo; t: Demo['view']['todos'][number] }) {
  return (
    <li className="cs-todo">
      <label className="cs-check">
        <input type="checkbox" checked={t.done} onChange={() => d.toggleTodo(t.id)} />
        <span className={t.done ? 'cs-struck' : ''}>{t.text}</span>
      </label>
      <span className="cs-t2 cs-todo-meta">
        {t.wsName}
        {t.length && <span className="cs-num"> · {t.length}</span>} · <span className={t.when.startsWith('Stale') ? 'cs-alert' : ''}>{t.when}</span>
        {t.urgent && !t.done && <span className="cs-label cs-high"> High</span>}
      </span>
      {!t.done && (
        <button type="button" className="cs-btn cs-btn-s" onClick={() => d.startTodo(t.id)} aria-label={`Start a focus timer on ${t.text}`}>
          Start timer
        </button>
      )}
    </li>
  )
}

export function TodayPage({ d }: { d: Demo }) {
  const v = d.view
  const today = v.todos.filter((t) => t.when === 'Today')
  const later = v.todos.filter((t) => t.when !== 'Today')
  return (
    <div className="cs-today">
      <Frame className="cs-tall" labelledBy="cs-today-h">
        <div className="cs-today-head">
          <div>
            <span className="cs-label">Today</span>
            <h1 id="cs-today-h" className="cs-title">
              {v.now.dateLong}
            </h1>
          </div>
          <p className="cs-t2 cs-num cs-today-sum">
            {v.freeTime.text}
            <br />
            {v.doneCount.done} of {v.doneCount.total} to dos done · {v.now.weekLabel}
          </p>
        </div>
        <Divider />
        <div className="cs-today-body">
          <Spine d={d} />
          <div className="cs-today-side">
            <h2 className="cs-label">Due today</h2>
            <ul className="cs-todos">
              {today.map((t) => (
                <TodoRow key={t.id} d={d} t={t} />
              ))}
              {today.length === 0 && <li className="cs-t3">Nothing due today.</li>}
            </ul>
            <AddTodo d={d} />
            <Divider />
            <h2 className="cs-label">Later</h2>
            <ul className="cs-todos">
              {later.map((t) => (
                <TodoRow key={t.id} d={d} t={t} />
              ))}
            </ul>
          </div>
        </div>
      </Frame>
    </div>
  )
}

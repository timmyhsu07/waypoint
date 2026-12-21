// Topo survey, Today: the day as a measured cross-section from 8 AM to 10 PM. The ground rises one step for
// each thing happening (events, and today's to dos placed in the free time after now); free stretches are
// measured; the dashed transect is now. Below, the to dos off the section and the week's traverse.

import { memo, useMemo, useRef, type FormEvent } from 'react'
import type { Demo } from '../../useDemo'
import { duration, gaps, hour12, loadAt, minutesOf, placeTodos, sectionPath, type Span } from './field'

const W = 1360
const H = 270
const X0 = 70
const X1 = W - 40
const START = 8
const END = 22
const BASE = 190
const STEP = 50
const x = (h: number) => X0 + ((h - START) / (END - START)) * (X1 - X0)
const y = (load: number) => BASE - load * STEP

type Ev = { start: number; end: number; title: string; kind: 'event' | 'deadline' }
type Pt = { id: string; text: string; span: Span; done: boolean }

type Clock = { hour: number; time: string }

const Section = memo(function Section({ events, points, clock, onToggle }: { events: Ev[]; points: Pt[]; clock: Clock; onToggle: (id: string) => void }) {
  const spans: Span[] = [...events.filter((e) => e.kind === 'event'), ...points.filter((p) => !p.done).map((p) => p.span)]
  const d = sectionPath(spans, START, END, x, y)
  const free = gaps(spans, START, END).filter((g) => g.end - g.start >= 0.75)
  const hours = Array.from({ length: END - START + 1 }, (_, i) => START + i)
  const now = clock.hour
  return (
    <svg className="ts-section" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Cross-section of today, ${events.length} events, now ${clock.time}`}>
      <defs>
        <pattern id="ts-strata" width="8" height="7" patternUnits="userSpaceOnUse">
          <path d="M0 6.5h8" className="ts-strata-line" />
        </pattern>
        <clipPath id="ts-past">
          <rect x={0} y={0} width={x(now)} height={H} />
        </clipPath>
      </defs>
      {Array.from({ length: Math.max(2, ...spans.map((sp) => loadAt(spans, sp.start))) }, (_, i) => i + 1).map((l) => (
        <g key={l} aria-hidden="true">
          <line x1={X0} x2={X1} y1={y(l)} y2={y(l)} className="ts-datum" />
          <text x={X0 - 10} y={y(l) + 4} textAnchor="end" className="ts-tick">
            {l}
          </text>
        </g>
      ))}
      <text x={X0 - 10} y={y(0) + 4} textAnchor="end" className="ts-tick">
        0
      </text>
      <path d={`${d}L${X1} ${H - 50}L${X0} ${H - 50}Z`} fill="url(#ts-strata)" />
      <path d={d} className="ts-profile" />
      <rect x={X0} y={0} width={x(now) - X0} height={H - 50} className="ts-past" />
      <text x={X0 + 4} y={16} className="ts-tick">
        Before now
      </text>
      {free.map((g) => (
        <text key={g.start} x={(x(g.start) + x(g.end)) / 2} y={BASE - 10} textAnchor="middle" className="ts-free">
          Free {duration(g.end - g.start)}
        </text>
      ))}
      {events.map((e, i) =>
        e.kind === 'deadline' ? (
          <g key={i}>
            <path d={`M${x(e.start)} ${BASE - 14}l7 12h-14z`} className="ts-bench" />
            <text x={x(e.start) + 10} y={BASE - 18} className="ts-ev-t ts-due">
              {e.title}, due {hour12(e.start)}
            </text>
          </g>
        ) : (
          <g key={i}>
            <path d={`M${x(e.start)} ${y(loadAt(spans, (e.start + e.end) / 2)) - 8}v-6H${x(e.end)}v6`} className="ts-dim" />
            <text x={(x(e.start) + x(e.end)) / 2} y={y(loadAt(spans, (e.start + e.end) / 2)) - 34} textAnchor="middle" className="ts-ev-t">
              {e.title}
            </text>
            <text x={(x(e.start) + x(e.end)) / 2} y={y(loadAt(spans, (e.start + e.end) / 2)) - 20} textAnchor="middle" className="ts-tick ts-tick-n">
              {hour12(e.start)} to {hour12(e.end)}
            </text>
          </g>
        ),
      )}
      {points.map((p) => {
        const cx = (x(p.span.start) + x(p.span.end)) / 2
        const cy = p.done ? y(0) : y(loadAt(spans, (p.span.start + p.span.end) / 2))
        return (
          <g
            key={p.id}
            className="ts-point"
            role="button"
            tabIndex={0}
            aria-label={`${p.text}, ${hour12(p.span.start)}. ${p.done ? 'Reopen' : 'Mark done'}`}
            onClick={() => onToggle(p.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onToggle(p.id)
              }
            }}
          >
            <line x1={cx} x2={cx} y1={cy - 8} y2={cy - 52} className="ts-leader" />
            <circle cx={cx} cy={cy - 60} r={14} className="ts-hit" />
            <circle cx={cx} cy={cy - 60} r={6} className={p.done ? 'ts-pt ts-pt-done' : 'ts-pt'} />
            <path d={`M${cx - 10} ${cy - 60}h20M${cx} ${cy - 70}v20`} className="ts-pt-cross" />
            <text x={cx + 14} y={cy - 74} className={p.done ? 'ts-ev-t ts-struck' : 'ts-ev-t'}>
              {p.text}
            </text>
            <text x={cx + 14} y={cy - 88} className="ts-tick ts-tick-n">
              To do {hour12(p.span.start)}, {duration(p.span.end - p.span.start)}
            </text>
          </g>
        )
      })}
      <g className="ts-now" aria-hidden="true">
        <line x1={x(now)} x2={x(now)} y1={8} y2={H - 44} />
        <text x={x(now) + 6} y={20} className="ts-now-t">
          Now {clock.time}
        </text>
      </g>
      <g aria-hidden="true">
        <line x1={X0} x2={X1} y1={H - 38} y2={H - 38} className="ts-axis" />
        {hours.map((h) => (
          <g key={h}>
            <line x1={x(h)} x2={x(h)} y1={H - 38} y2={H - 32} className="ts-axis" />
            {h < END && <line x1={x(h + 0.5)} x2={x(h + 0.5)} y1={H - 38} y2={H - 35} className="ts-axis" />}
            <text x={x(h)} y={H - 18} textAnchor="middle" className="ts-tick">
              {hour12(h, true)}
            </text>
          </g>
        ))}
      </g>
    </svg>
  )
})

function ScaleBar() {
  const unit = (X1 - X0) / (END - START)
  return (
    <svg className="ts-scalebar" viewBox={`0 0 ${unit * 3 + 80} 30`} aria-label="Scale: 3 hours" role="img">
      {[0, 1, 2].map((i) => (
        <rect key={i} x={10 + i * unit} y={6} width={unit} height={6} className={i % 2 ? 'ts-sb-b' : 'ts-sb-a'} />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <text key={i} x={10 + i * unit} y={26} textAnchor="middle" className="ts-tick">
          {i}
        </text>
      ))}
      <text x={10 + 3 * unit + 14} y={26} className="ts-tick">
        hours
      </text>
    </svg>
  )
}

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
    <form className="ts-add" onSubmit={submit}>
      <label className="ts-label" htmlFor="ts-add-in">
        Add a to do
      </label>
      <input id="ts-add-in" ref={ref} className="ts-input" autoComplete="off" />
      <button type="submit" className="ts-btn">
        Add
      </button>
    </form>
  )
}

export function TodayPage({ d }: { d: Demo }) {
  const v = d.view
  const events: Ev[] = useMemo(
    () => (d.state.weekOffset === 0 ? v.week.events : []).filter((e) => e.day === 0).sort((a, b) => a.start - b.start),
    [v.week.events, d.state.weekOffset],
  )
  const todayTodos = v.todos.filter((t) => t.when === 'Today')
  const placedKey = todayTodos.map((t) => `${t.id}:${t.done}`).join(',')
  const points: Pt[] = useMemo(() => {
    const evSpans = events.filter((e) => e.kind === 'event')
    const open = todayTodos.filter((t) => !t.done)
    const spans = placeTodos(evSpans, open.map((t) => minutesOf(t.length) || 30), d.view.now.hour, END)
    const out: Pt[] = []
    open.forEach((t, i) => {
      const s = spans[i]
      if (s) out.push({ id: t.id, text: t.text, span: s, done: false })
    })
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, placedKey, d.view.now.hour])
  const off = v.todos.filter((t) => t.when !== 'Today' || t.done)
  const onSection = new Set(points.map((p) => p.id))
  const unplaced = todayTodos.filter((t) => !t.done && !onSection.has(t.id))
  return (
    <div className="ts-today">
      <div className="ts-today-head">
        <div>
          <h1 className="ts-h1">{d.view.now.dateLong}</h1>
          <p className="ts-p2">
            {v.freeTime.text}. {v.doneCount.done} of {v.doneCount.total} to dos done.
          </p>
        </div>
        <ScaleBar />
      </div>
      <section className="ts-panel ts-section-panel" aria-labelledby="ts-sec-h">
        <div className="ts-panel-head">
          <h2 id="ts-sec-h" className="ts-label">
            Section of the day, 8 AM to 10 PM
          </h2>
          <span className="ts-label">Height: things happening at once</span>
        </div>
        <Section events={events} points={points} clock={d.view.now} onToggle={d.toggleTodo} />
      </section>
      <div className="ts-today-cols">
        <section className="ts-panel" aria-labelledby="ts-off-h">
          <div className="ts-panel-head">
            <h2 id="ts-off-h" className="ts-label">
              To dos
            </h2>
            <span className="ts-label">{off.filter((t) => !t.done).length + todayTodos.filter((t) => !t.done).length} open</span>
          </div>
          <AddTodo d={d} />
          <ul className="ts-todos">
            {[...todayTodos.filter((t) => !t.done), ...off].map((t) => (
              <li key={t.id} className={t.done ? 'ts-todo ts-todo-done' : 'ts-todo'}>
                <input type="checkbox" checked={t.done} onChange={() => d.toggleTodo(t.id)} aria-label={`${t.text} done`} />
                <span className="ts-todo-t">
                  {t.urgent && !t.done && <span className="ts-flag" aria-label="urgent" />}
                  {t.text}
                </span>
                <span className="ts-mono-s">{t.wsName}</span>
                <span className="ts-mono-s">{t.length || '—'}</span>
                <span className={t.urgent && !t.done ? 'ts-mono-s ts-due-urgent' : 'ts-mono-s'}>{t.when}</span>
                <button type="button" className="ts-btn ts-btn-quiet" disabled={t.done} onClick={() => d.startTodo(t.id)}>
                  Focus
                </button>
              </li>
            ))}
          </ul>
          {unplaced.length > 0 && <p className="ts-p2">{unplaced.length} due today did not fit before 10 PM.</p>}
        </section>
        <section className="ts-panel" aria-labelledby="ts-week-h">
          <div className="ts-panel-head">
            <h2 id="ts-week-h" className="ts-label">
              Week traverse, {v.week.label}
            </h2>
            <span className="ts-label">Hours booked</span>
          </div>
          <Traverse days={v.weekLoad} />
          <ul className="ts-evlist">
            {events.map((e, i) => (
              <li key={i}>
                <span className="ts-mono-s">
                  {hour12(e.start)} to {hour12(e.end)}
                </span>
                <span>{e.title}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

function Traverse({ days }: { days: { label: string; hours: number; hot: boolean }[] }) {
  const w = 420
  const h = 130
  const max = Math.max(8, ...days.map((x) => x.hours))
  const px = (i: number) => 24 + (i * (w - 48)) / (days.length - 1)
  const py = (v: number) => h - 34 - (v / max) * (h - 64)
  const d = days.map((x, i) => `${i ? 'L' : 'M'}${px(i)} ${py(x.hours)}`).join('')
  return (
    <svg className="ts-traverse" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={days.map((x) => `${x.label} ${x.hours} hours`).join(', ')}>
      <line x1={24} x2={w - 24} y1={py(8)} y2={py(8)} className="ts-datum" />
      <text x={w - 24} y={py(8) - 4} textAnchor="end" className="ts-tick">
        8 h
      </text>
      <line x1={24} x2={w - 24} y1={py(0)} y2={py(0)} className="ts-axis" />
      <path d={d} className="ts-profile" />
      {days.map((x, i) => (
        <g key={x.label}>
          {x.hot ? (
            <path d={`M${px(i)} ${py(x.hours) - 6}l6 10h-12z`} className="ts-bench" />
          ) : (
            <path d={`M${px(i)} ${py(x.hours) - 5}l5 8h-10z`} className="ts-tri" />
          )}
          <text x={px(i)} y={py(x.hours) - 12} textAnchor="middle" className="ts-spot">
            {x.hours}
          </text>
          <text x={px(i)} y={h - 12} textAnchor="middle" className="ts-tick">
            {x.label}
          </text>
        </g>
      ))}
    </svg>
  )
}

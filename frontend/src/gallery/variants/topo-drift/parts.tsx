// Topo drift: pieces several pages share.

import { useEffect, useId, useMemo, useState, type ReactNode, type RefObject } from 'react'
import type { Demo } from '../../useDemo'
import type { Hub } from '../../kit/hub'
import { hour12, span } from './model'
import { profilePaths, type Mark } from './profile'
import { DAY } from './rules'
import { dueText, isLate, readLine, toLine, type Todo } from '../../kit/todo'

export function Sec({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  const id = useId()
  return (
    <section className={`td-sec${className ? ` ${className}` : ''}`} aria-labelledby={id}>
      <header className="td-sec-head">
        <h2 className="td-h2" id={id}>
          {title}
        </h2>
        {aside !== undefined && <span className="td-small">{aside}</span>}
      </header>
      {children}
    </section>
  )
}

const PATHS = { play: 'M4 2.5v9l7.5-4.5z', edit: 'M2.5 11.5l.6-2.6 6.3-6.3 2 2-6.3 6.3z', cross: 'M3.5 3.5l7 7m0-7l-7 7' }
export function IconBtn({ icon, label, onClick }: { icon: keyof typeof PATHS; label: string; onClick: () => void }) {
  return (
    <button type="button" className="td-icon" aria-label={label} title={label} onClick={onClick}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path d={PATHS[icon]} />
      </svg>
    </button>
  )
}

/** The one-line to do field, with what it will save read back underneath. Typing stays inside it. */
export function AddTodo({ hub, label = 'Add a to do', box, day, inputRef }: { hub: Hub; label?: string; box?: string; day?: string; inputRef?: RefObject<HTMLInputElement | null> }) {
  const [text, setText] = useState('')
  const id = useId()
  const r = text.trim() ? readLine(text, hub.boxes, hub.v.now.iso) : null
  const saved =
    r &&
    (r.ok
      ? [r.typed.title, r.typed.box ?? box ?? 'Prep', r.typed.when ? dueText(r.typed.when) : day ? dueText('Sun') : 'no date', r.typed.length, r.typed.urgent ? 'urgent' : r.typed.low ? 'low' : ''].filter(Boolean).join(', ')
      : r.error)
  return (
    <form
      className="td-add"
      onSubmit={(e) => {
        e.preventDefault()
        if (!r?.ok) return
        hub.addTodo(text, box, day)
        setText('')
      }}
    >
      <label htmlFor={id}>{label}</label>
      <div className="td-add-row">
        <input id={id} ref={inputRef} className="td-input" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setText('')} autoComplete="off" spellCheck={false} />
        <button type="submit" className="td-btn" disabled={!r?.ok}>
          Add
        </button>
      </div>
      {saved && (
        <p className="td-small td-preview" aria-live="polite">
          {saved}
        </p>
      )}
    </form>
  )
}

export function TodoRow({ d, hub, t, onLit, ws = true, at }: { d: Demo; hub: Hub; t: Todo; onLit?: (id: string | null) => void; ws?: boolean; at?: string }) {
  const [edit, setEdit] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (edit !== null)
    return (
      <li>
        <form
          className="td-add-row td-edit"
          onSubmit={(e) => {
            e.preventDefault()
            const bad = hub.editTodo(t, edit)
            setError(bad)
            if (!bad) setEdit(null)
          }}
        >
          <input className="td-input" aria-label={`Edit ${t.text}`} value={edit} autoFocus onChange={(e) => setEdit(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (setEdit(null), setError(null))} />
          <button type="submit" className="td-btn">
            Save
          </button>
        </form>
        {error && <p className="td-small td-urgent">{error}</p>}
      </li>
    )
  const urgent = !t.done && (t.urgent || isLate(t))
  return (
    <li className={`td-todo${t.done ? ' is-done' : ''}`} onPointerEnter={() => onLit?.(`todo:${t.id}`)} onPointerLeave={() => onLit?.(null)}>
      <button type="button" role="checkbox" aria-checked={t.done} className="td-check" onClick={() => d.toggleTodo(t.id)} onFocus={() => onLit?.(`todo:${t.id}`)} onBlur={() => onLit?.(null)}>
        <span className="td-box" aria-hidden="true" />
        <span className="td-check-text">{t.text}</span>
      </button>
      {ws && <span className="td-todo-ws">{t.wsName}</span>}
      <span className={`td-todo-due${urgent ? ' td-urgent' : ''}`}>{at ?? t.when}</span>
      <span className="td-num td-todo-len">{t.length}</span>
      <span className="td-todo-acts">
        {!t.done && <IconBtn icon="play" label={`Start timer on ${t.text}`} onClick={() => hub.focusOn(t)} />}
        <IconBtn icon="edit" label={`Edit ${t.text}`} onClick={() => setEdit(toLine(t))} />
        <IconBtn icon="cross" label={`Delete ${t.text}`} onClick={() => hub.deleteTodo(t)} />
      </span>
    </li>
  )
}

/** The next event, or the one picked. */
export function EventPanel({ d, hub }: { d: Demo; hub: Hub }) {
  const { v } = hub
  const now = v.now.hour
  const picked = v.pickedEvent
  const next = hub.events.find((e) => e.day === 0 && e.kind === 'event' && e.start > now)
  const e = picked ?? next
  if (!e) return <p className="td-quiet">No more events today.</p>
  const wait = e.day === 0 && e.start > now ? `in ${span((e.start - now) * 60)}` : e.day === 0 && e.end > now ? 'on now' : e.day === 0 ? 'over' : DAY[e.day]
  return (
    <div className="td-next">
      <p className="td-next-time">
        {hour12(e.start)} <span className="td-small">{wait}</span>
      </p>
      <p className="td-next-title">{e.title}</p>
      <p className="td-quiet">
        Until {hour12(e.end)}, {span((e.end - e.start) * 60)}. {v.workspaces.find((w) => w.id === e.ws)?.name} calendar, no place given.
      </p>
      {picked && (
        <div className="td-row-btns">
          <button type="button" className="td-btn" aria-pressed={picked.done} onClick={() => d.toggleEventDone(picked.key)}>
            {picked.done ? 'Mark not done' : 'Mark done'}
          </button>
          <button type="button" className="td-btn td-btn-quiet" onClick={() => d.pickEvent(null)}>
            Back to next
          </button>
        </div>
      )}
    </div>
  )
}

/** The one practice timer, shown on Today, Calendar and Prep. */
export function PracticeTimer({ d }: { d: Demo }) {
  const p = d.view.prep
  const pct = (n: number) => `${Math.min(100, (n / p.targetHigh) * 100)}%`
  return (
    <div className="td-practice">
      <div className="td-practice-row">
        <button type="button" className={`td-btn${p.running ? ' is-on' : ''}`} onClick={d.togglePrepTimer}>
          {p.running ? 'Stop' : 'Start'}
        </button>
        <span className="td-num td-practice-run">{p.run}</span>
        <span className="td-small">
          {p.hours} of {p.target} to {p.targetHigh} h
        </span>
      </div>
      <div className="td-meter td-goal" role="meter" aria-label="Practice this week" aria-valuemin={0} aria-valuemax={p.targetHigh} aria-valuenow={p.hours}>
        <i style={{ left: pct(p.target) }} />
        <span style={{ width: pct(p.hours) }} />
      </div>
    </div>
  )
}

/** The land cut along a line, stretched to its box; `children` are drawn over it by the page. */
export function Profile({ marks, height, seed = 1, strata = 6, w = 1000, rough, label }: { marks: Mark[]; height: number; seed?: number; strata?: number; w?: number; rough?: number; label: string }) {
  const id = useId()
  const p = useMemo(() => profilePaths(marks, w, height, { seed, strata, rough, samples: Math.round(w / 3.6) }), [marks, w, height, seed, strata, rough])
  return (
    <svg className="td-profile" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ height }} role="img" aria-label={label}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2={height} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--td-land1)" />
          <stop offset="1" stopColor="var(--td-land0)" />
        </linearGradient>
      </defs>
      <path d={p.fill} fill={`url(#${id})`} />
      {p.layers.map((l, i) => (
        <path key={i} d={l} className="td-stratum" style={{ opacity: 1 - i / (strata + 2) }} />
      ))}
      <path d={p.line} className="td-crest" />
    </svg>
  )
}

/** Runs `f` on a second click within 4 seconds; the label says so. */
export function Confirm({ label, sure, onYes, className = 'td-btn td-btn-quiet', disabled }: { label: string; sure: string; onYes: () => void; className?: string; disabled?: boolean }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = window.setTimeout(() => setArmed(false), 4000)
    return () => window.clearTimeout(t)
  }, [armed])
  return (
    <button
      type="button"
      className={`${className}${armed ? ' is-armed' : ''}`}
      disabled={disabled}
      onClick={() => {
        if (armed) onYes()
        setArmed(!armed)
      }}
      onBlur={() => setArmed(false)}
    >
      {armed ? sure : label}
    </button>
  )
}

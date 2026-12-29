// Pieces every page shares: line icons, section heads, readings on dotted leaders, bars, to dos, timers.

import { useEffect, useId, useState, type ReactNode, type RefObject } from 'react'
import { useAddLine } from '../../../styles/drafts'
import type { Group } from '../../../live/actions'
import { useAsk } from '../../kit/ask'
import { EventRemoval } from '../../kit/EventRemoval'
import type { Hub } from '../../kit/hub'
import { staleOf } from '../../kit/liveMore'
import { DAY, addDays } from '../../kit/rules'
import { FOCUS_S, useTimer } from '../../kit/timer'
import { dueText, isLate, readLine, toLine, whenWords, type Todo } from '../../kit/todo'
import type { Demo } from '../../useDemo'
import { clock12, duration, mmss, nextEvent, type Reading } from './levels'
import { waiting } from './live'

const ICONS = {
  map: 'M3 13l7-4 7 4-7 4zM7 11V5l3-2 3 2v6M10 3v6',
  today: 'M10 3a7 7 0 100 14 7 7 0 000-14zM10 6v4l3 2',
  workspaces: 'M2 16V6l1.500-2H8l1.500 2H18v10z',
  notes: 'M5 3h7l3 3v11H5zM12 3v3h3M7.5 10h5M7.5 13h5',
  inbox: 'M2 5h16v11H2zM2 5l8 6 8-6',
  calendar: 'M3 5h14v12H3zM3 9h14M7 3v4M13 3v4',
  prep: 'M3 17V11h4v6M7 17V7h4v10M11 17V3h5v14M2 17h16',
  models: 'M3 4h4v4H3zM13 3h4v4h-4zM13 12h4v4h-4zM7 6l6-1M7 7l6 7',
  search: 'M9 3a6 6 0 100 12A6 6 0 009 3zM13.5 13.5L18 18',
  tune: 'M3 6h8M15 6h2M13 4v4M3 14h2M9 14h8M7 12v4',
  tools: 'M3 5h2M8 5h9M3 10h2M8 10h9M3 15h2M8 15h9',
  close: 'M4 4l12 12M16 4L4 16',
  check: 'M4 10.500l4 4L16 5',
  trash: 'M3 6h14M8 6V3.500h4V6M5 6l.8 11h8.400L15 6M8.500 9v5M11.500 9v5',
  turnLeft: 'M4 3v5h5M4.500 8A6.500 6.500 0 113.700 12',
  turnRight: 'M16 3v5h-5M15.500 8a6.500 6.500 0 10.800 4',
  arrow: 'M4 4l12 12M16 7v9H7',
  play: 'M6 4l10 6-10 6z',
  pause: 'M7 4v12M13 4v12',
  stop: 'M5 5h10v10H5z',
  code: 'M7 5l-5 5 5 5M13 5l5 5-5 5',
  eye: 'M2 10c4-6 12-6 16 0-4 6-12 6-16 0zM10 8a2 2 0 100 4 2 2 0 000-4z',
  open: 'M4 17V6h5v11M9 17V3h7v14M11.5 6h2M11.5 9h2M11.5 12h2M2 17h16',
  asleep: 'M15.5 12.5A7 7 0 117.5 4a6 6 0 008 8.500z',
  closed: 'M3 15h14M5 15l2-3h6l2 3',
  left: 'M12 4l-6 6 6 6',
  right: 'M8 4l6 6-6 6',
  up: 'M4 12l6-6 6 6',
  edit: 'M4 16l1-4 8-8 3 3-8 8zM11 6l3 3',
  flag: 'M5 18V3h11l-3 4 3 4H5',
  alert: 'M10 2.500L18.500 17H1.500zM10 8v4.500M10 14.300v.4',
} as const
export type IconName = keyof typeof ICONS

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg className="pt-icon" viewBox="0 0 20 20" width={size} height={size} aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  )
}

export function IconBtn({ icon, label, onClick, pressed, disabled }: { icon: IconName; label: string; onClick: () => void; pressed?: boolean; disabled?: boolean }) {
  return (
    <button type="button" className="pt-ib" aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}>
      <Icon name={icon} size={16} />
    </button>
  )
}

/** What can't be undone: the first click asks, the second does it. A sign for what it deletes, `text` for what it only takes off a list. */
export function AskBtn({ text, label, onYes }: { text?: string; label: string; onYes: () => void }) {
  const { armed, ask, calm } = useAsk(onYes)
  return (
    <button type="button" className={text || armed ? 'pt-tb' : 'pt-ib'} data-armed={armed || undefined} aria-label={armed ? `${label}? Click again` : label} title={armed ? 'Click again' : label} onClick={ask} onBlur={calm}>
      {armed ? `${text ?? 'Delete'}?` : (text ?? <Icon name="trash" size={16} />)}
    </button>
  )
}

export function Sec({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  const id = useId()
  return (
    <section className={`pt-sec${className ? ` ${className}` : ''}`} aria-labelledby={id}>
      <header>
        <h2 id={id}>{title}</h2>
        {aside !== undefined && <span className="pt-dim">{aside}</span>}
      </header>
      {children}
    </section>
  )
}

export function Seg<T extends string | number>({ label, value, options, onPick }: { label: string; value: T; options: { id: T; label: ReactNode }[]; onPick: (id: T) => void }) {
  return (
    <span className="pt-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onPick(o.id)}>
          {o.label}
        </button>
      ))}
    </span>
  )
}

export function Leader({ r }: { r: Pick<Reading, 'label' | 'value'> & Partial<Reading> }) {
  return (
    <div className="pt-read" data-level={r.level}>
      <dt>{r.label}</dt>
      <dd>
        <span className="pt-read-v">{r.value}</span>
        {r.word && <span className="pt-read-w">{r.word}</span>}
      </dd>
    </div>
  )
}

export function Bar({ share, label, level = 'ok', goal }: { share: number; label: string; level?: string; goal?: number }) {
  return (
    <div className="pt-bar" data-level={level} role="img" aria-label={label}>
      <span style={{ width: `${Math.min(100, Math.max(0, share * 100 || 0))}%` }} />
      {goal !== undefined && Number.isFinite(goal) && <i style={{ left: `${goal * 100}%` }} />}
    </div>
  )
}

export function Square({ icon, label, onClick, disabled, pressed, name }: { icon: IconName; label: ReactNode; onClick: () => void; disabled?: boolean; pressed?: boolean; name?: string }) {
  return (
    <button type="button" className="pt-square" onClick={onClick} disabled={disabled} aria-pressed={pressed} aria-label={name}>
      <span className="pt-square-box">
        <Icon name={icon} size={24} />
      </span>
      <span>{label}</span>
    </button>
  )
}

/** One field and its button; Esc clears or cancels, Enter runs. */
export function Field({ label, button, onRun, onCancel, start = '', type = 'text', focus, keep, inputRef, hideLabel }: {
  label: string
  button: string
  onRun: (text: string) => void
  onCancel?: () => void
  start?: string
  type?: string
  focus?: boolean
  /** The text stays after it runs. */
  keep?: boolean
  inputRef?: RefObject<HTMLInputElement | null>
  hideLabel?: boolean
}) {
  const [text, setText] = useState(start)
  const id = useId()
  return (
    <form
      className="pt-field"
      onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) return
        onRun(text.trim())
        if (!keep) setText('')
      }}
    >
      {!hideLabel && <label htmlFor={id}>{label}</label>}
      <div>
        <input id={id} ref={inputRef} aria-label={hideLabel ? label : undefined} type={type} autoFocus={focus} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (onCancel ? onCancel() : setText(''))} autoComplete="off" spellCheck={false} />
        <button type="submit" className="pt-btn" disabled={!text.trim()}>
          {button}
        </button>
      </div>
    </form>
  )
}

/** The one-line to do field, with what it will save read back under it. Typing stays inside it. */
export function AddTodo({ d, hub, label = 'Add a to do', box, day, inputRef, showLabel }: { d: Demo; hub: Hub; label?: string; box?: string; day?: string; inputRef?: RefObject<HTMLInputElement | null>; showLabel?: boolean }) {
  const [text, setText] = useAddLine(d, box, !!day)
  const id = useId()
  const r = text.trim() ? readLine(text, hub.boxes, hub.v.now.iso) : null
  const saved =
    r &&
    (r.ok
      ? [r.typed.title, r.typed.box ?? box ?? (d.live ? '' : 'Prep'), r.typed.when ? dueText(r.typed.when) : day ? dueText('Sun') : 'no date', r.typed.length, r.typed.urgent ? 'urgent' : r.typed.low ? 'low' : ''].filter(Boolean).join(', ')
      : r.error)
  return (
    <form
      className="pt-field"
      onSubmit={(e) => {
        e.preventDefault()
        if (!r?.ok) return
        hub.addTodo(text, box, day)
        setText('')
      }}
    >
      {showLabel && <label htmlFor={id}>{label}</label>}
      <div>
        <input id={id} ref={inputRef} aria-label={showLabel ? undefined : label} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setText('')} autoComplete="off" spellCheck={false} />
        <button type="submit" className="pt-btn" disabled={!r?.ok}>
          Add
        </button>
      </div>
      {saved && (
        <p className="pt-preview" aria-live="polite">
          {saved}
        </p>
      )}
    </form>
  )
}

export function Check({ done, label, onClick }: { done: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={done} aria-label={label} className="pt-check" onClick={onClick}>
      {done && <Icon name="check" size={14} />}
    </button>
  )
}

/** A to do as the line that makes it: Enter saves, Esc cancels. */
export function EditTodo({ hub, t, onClose }: { hub: Hub; t: Todo; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="pt-todo-edit">
      <Field
        label={`Edit ${t.text}`}
        hideLabel
        button="Save"
        start={toLine(t)}
        focus
        keep
        onCancel={onClose}
        onRun={(line) => {
          const bad = hub.editTodo(t, line)
          setError(bad)
          if (!bad) onClose()
        }}
      />
      {error && <p className="pt-preview pt-warn">{error}</p>}
    </div>
  )
}

/** A to do with its tools: tick, timer, edit in place, delete. */
export function TodoRow({ d, hub, t }: { d: Demo; hub: Hub; t: Todo }) {
  const [edit, setEdit] = useState(false)
  if (edit)
    return (
      <li className="pt-todo-editing">
        <EditTodo hub={hub} t={t} onClose={() => setEdit(false)} />
      </li>
    )
  return (
    <li className="pt-todo-row" data-done={t.done || undefined}>
      <Check done={t.done} label={t.text} onClick={() => d.toggleTodo(t.id)} />
      <span className="pt-todo-text">{t.text}</span>
      <span className="pt-todo-ws" data-ws={t.ws}>
        {t.wsName}
      </span>
      <span className="pt-todo-len">{t.length}</span>
      <span className="pt-todo-when" data-stale={isLate(t) || undefined}>
        {whenWords(t.when)}
      </span>
      <span className="pt-todo-acts">
        {!t.done && <IconBtn icon="play" label={`Start focus on ${t.text}`} onClick={() => hub.focusOn(t)} />}
        <IconBtn icon="edit" label={`Edit ${t.text}`} onClick={() => setEdit(true)} />
        <AskBtn label={`Delete ${t.text}`} onYes={() => hub.deleteTodo(t)} />
      </span>
    </li>
  )
}

/** The next event, or the one picked. */
export function EventPanel({ d, hub, list }: { d: Demo; hub: Hub; list?: boolean }) {
  const { v } = hub
  const now = v.now.hour
  const picked = v.pickedEvent
  const e = picked ?? nextEvent(hub)
  const removal = <EventRemoval d={d} btn="pt-btn" quiet="pt-dim" list={list} />
  if (!e)
    return (
      <>
        <p className="pt-quiet">{waiting(d, 'week') ?? 'No more events today.'}</p>
        {removal}
      </>
    )
  // An event of another week says its date: its weekday alone would read as this week's.
  const wait = e.week ? `${DAY[e.day]} ${addDays(e.week, e.day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : e.day !== v.now.day ? DAY[e.day] : e.start > now ? `in ${duration((e.start - now) * 60)}` : e.end > now ? 'on now' : 'over'
  const about = [e.calendar && `${e.calendar} calendar`, e.place].filter(Boolean).join(', ')
  return (
    <div className="pt-event" data-ws={e.ws}>
      <p className="pt-event-time">
        {clock12(e.start)} <span>{wait}</span>
      </p>
      <p className="pt-event-title">{e.title}</p>
      <p className="pt-dim">
        Until {clock12(e.end)}, {duration((e.end - e.start) * 60)}.
        {d.live ? about && ` ${about}.` : ` ${v.workspaces.find((w) => w.id === e.ws)?.name} calendar, no place given.`}
      </p>
      {picked && (
        <div className="pt-btns">
          <button type="button" className="pt-btn" onClick={() => d.toggleEventDone(picked.key)}>
            {picked.done ? 'Mark not done' : 'Mark done'}
          </button>
          <button type="button" className="pt-btn" onClick={() => d.removeEvent(picked)}>
            Remove
          </button>
          <button type="button" className="pt-btn" onClick={() => d.pickEvent(null)}>
            Back to next
          </button>
        </div>
      )}
      {removal}
    </div>
  )
}

/** The one practice timer, on Calendar and Prep (Today has it as a square key). */
export function PracticeTimer({ d }: { d: Demo }) {
  const p = d.view.prep
  const wait = waiting(d, 'prep')
  if (wait) return <p className="pt-quiet">{wait}</p>
  return (
    <div className="pt-practice">
      <button type="button" className="pt-btn" data-on={p.running || undefined} onClick={d.togglePrepTimer}>
        {p.running ? 'Stop' : 'Start'}
      </button>
      <span className="pt-mono pt-practice-run" data-on={p.running || undefined}>
        {p.run}
      </span>
      <span className="pt-mono">
        {p.hours} of {p.target} to {p.targetHigh} h
      </span>
      <Bar share={p.targetHigh ? p.hours / p.targetHigh : 0} goal={p.targetHigh ? p.target / p.targetHigh : 0} label={`${p.hours} of ${p.target} to ${p.targetHigh} hours`} level={p.hours >= p.target ? 'ok' : 'warn'} />
    </div>
  )
}

export function FocusTimer({ hub }: { hub: Hub }) {
  const t = useTimer(hub.timer)
  const fresh = t.leftS === FOCUS_S && !t.running
  return (
    <div className="pt-timer" role="group" aria-label="Focus timer">
      <span>{t.what ?? 'Focus'}</span>
      <span className="pt-mono" data-on={t.running || undefined}>
        {mmss(t.leftS)}
      </span>
      <button type="button" className="pt-tb" onClick={() => (t.running ? hub.timer.pause() : hub.timer.start())}>
        {t.running ? 'Pause' : fresh ? 'Start' : 'Resume'}
      </button>
      {!fresh && (
        <button type="button" className="pt-tb" onClick={hub.timer.reset}>
          Reset
        </button>
      )}
    </div>
  )
}

/** Runs `onYes` on a second click within 4 seconds; the label says so. */
export function Confirm({ label, sure, onYes, className = 'pt-btn', disabled }: { label: string; sure: string; onYes: () => void; className?: string; disabled?: boolean }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = window.setTimeout(() => setArmed(false), 4000)
    return () => window.clearTimeout(t)
  }, [armed])
  return (
    <button
      type="button"
      className={className}
      data-armed={armed || undefined}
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

/** Said once on a page when a reload failed and what shows is older. */
export function Stale({ d, groups }: { d: Demo; groups: Group[] }) {
  const old = groups.filter((g) => staleOf(d, g))
  if (!old.length) return null
  return (
    <span>
      {staleOf(d, old[0])!.text}{' '}
      <button type="button" className="pt-tb" onClick={() => void d.reload?.(old)}>
        Retry
      </button>
    </span>
  )
}

/** "Mon 4 Jan" as this design says it: "Jan 4 Mon". */
export const dateWords = (short: string) => {
  const [day, n, month] = short.split(' ')
  return month ? `${month} ${n} ${day}` : short
}
/** The time, with a colon that blinks once a second, like a clock's. */
export function Clock({ time }: { time: string }) {
  const [hour, rest] = time.split(':')
  return rest === undefined ? <>{time}</> : <>{hour}<i className="pt-colon">:</i>{rest}</>
}

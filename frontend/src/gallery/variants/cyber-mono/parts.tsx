// Cyber mono: the pieces every page shares. A frame is the HUD's thin rounded outline; its vertical tag is a
// full-height spine that fills from the top with whatever the panel counts.

import { useEffect, useId, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { Group } from '../../../live/actions'
import { useAddLine } from '../../../styles/drafts'
import { useAsk } from '../../kit/ask'
import type { Hub } from '../../kit/hub'
import { loadOf } from '../../kit/hubLive'
import { CELLS, DAY, addDays, loadCells } from '../../kit/rules'
import { dueText, isLate, readLine, toLine, whenWords, type Todo } from '../../kit/todo'
import type { Demo } from '../../useDemo'
import { hour12, orWait, span } from './helpers'

export type PageProps = { d: Demo; hub: Hub }

/** What stands for a part until its data is there. */
export function Waiting({ d, group, what, children = null }: { d: Demo; group: Group; what: string; children?: ReactNode }) {
  return loadOf(d, group) === 'ready' ? children : <p className="cm-soft">{orWait(d, group, what, '')}</p>
}

/** The vertical tag. `share` (0 to 1) is how much of it is solid; the words flip where it is. */
export function Spine({ text, share }: { text: string; share: number }) {
  return (
    <div className="cm-spine" style={{ '--fill': `${Math.round((share || 0) * 100)}%` } as CSSProperties}>
      <span className="cm-spine-t">{text}</span>
      <span className="cm-spine-on" aria-hidden>
        <span className="cm-spine-t">{text}</span>
      </span>
    </div>
  )
}

export function Frame({ label, spine, share, focal, className, children }: { label: string; spine: string; share: number; focal?: boolean; className?: string; children: ReactNode }) {
  return (
    <section className={`cm-frame${className ? ` ${className}` : ''}`} data-focal={focal || undefined} aria-label={label}>
      <Spine text={spine} share={share} />
      <div className="cm-body">{children}</div>
    </section>
  )
}

/** A numbered section head on a hairline. */
export function Head({ n, title, children }: { n: string; title: string; children?: ReactNode }) {
  return (
    <div className="cm-head">
      <span className="cm-head-n">{n}</span>
      <h2>{title}</h2>
      <i aria-hidden />
      {children !== undefined && children !== null && <span className="cm-head-r">{children}</span>}
    </div>
  )
}

/** A block meter: solid cells, then dither. */
export function Meter({ share, label }: { share: number; label?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, share || 0)) * 100)
  const role = label ? { role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct } : { 'aria-hidden': true }
  return (
    <span className="cm-meter" {...role}>
      <i style={{ width: `${pct}%` }} />
    </span>
  )
}

/** When a to do is due: urgent is a solid block, late an outlined one. */
export function Due({ when, urgent }: { when: string; urgent: boolean }) {
  return (
    <span className="cm-due" data-urgent={urgent || undefined} data-late={(!urgent && isLate({ when })) || undefined}>
      {urgent && <span className="cm-sr">Urgent, </span>}
      {whenWords(when)}
    </span>
  )
}

const PATHS = { play: 'M4 2v10l8-5z', edit: 'M2 12h3l7-7-3-3-7 7z', cross: 'M3 3l8 8m0-8l-8 8', up: 'M7 12V3M3 7l4-4 4 4', flag: 'M3 13V2h8l-2 3 2 3H3', trash: 'M1.500 4h11M5 4V2h4v2M3 4l.6 8.500h6.800L11 4M5.700 6.500v4M8.300 6.500v4', search: 'M6 1.500a4.500 4.500 0 100 9 4.500 4.500 0 000-9zM9.300 9.300L13 13' }
export function IconBtn({ icon, label, onClick, disabled, on }: { icon: keyof typeof PATHS; label: string; onClick: () => void; disabled?: boolean; on?: boolean }) {
  return (
    <button type="button" className="cm-icon" data-icon={icon} aria-label={label} aria-pressed={on} title={label} disabled={disabled} onClick={onClick}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
        <path d={PATHS[icon]} />
      </svg>
    </button>
  )
}

/** Says that a name can be changed. */
export const Pencil = () => (
  <svg className="cm-pencil" width="12" height="12" viewBox="0 0 14 14" aria-hidden>
    <path d={PATHS.edit} />
  </svg>
)

/** What can't be undone: the first click asks, the second does it. A sign for what it deletes, `text` for what it only takes off a list. */
export function AskBtn({ text, label, onYes }: { text?: string; label: string; onYes: () => void }) {
  const { armed, ask, calm } = useAsk(onYes)
  return (
    <button type="button" className={text || armed ? 'cm-btn cm-btn-low cm-ask' : 'cm-icon'} data-icon={text || armed ? undefined : 'trash'} data-armed={armed || undefined} aria-label={armed ? `${label}? Click again` : label} title={armed ? 'Click again' : label} onClick={ask} onBlur={calm}>
      {armed ? (
        `${text ?? 'Delete'}?`
      ) : (
        text ?? (
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
            <path d={PATHS.trash} />
          </svg>
        )
      )}
    </button>
  )
}

/** A packet running along a wire; Control's Motion shows it. */
export const Pulse = ({ d, width }: { d: string; width: number }) => <path className="cm-pulse" d={d} pathLength={100} strokeWidth={Math.max(2, width - 1.5)} />

/** A dotted leader between two ends of a row. */
export const Lead = () => <i className="cm-lead" aria-hidden />

export function Check({ done, label, onClick }: { done: boolean; label: string; onClick: () => void }) {
  return <button type="button" className="cm-check" role="checkbox" aria-checked={done} aria-label={`Done: ${label}`} onClick={onClick} />
}

/** The one-line to do field, with what it will save read back underneath. */
export function AddTodo({ d, hub, label = 'New to do', box, day, inputRef }: PageProps & { label?: string; box?: string; day?: string; inputRef?: RefObject<HTMLInputElement | null> }) {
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
      className="cm-add"
      onSubmit={(e) => {
        e.preventDefault()
        if (!r?.ok) return
        hub.addTodo(text, box, day)
        setText('')
      }}
    >
      <label htmlFor={id}>{label}</label>
      <input id={id} ref={inputRef} className="cm-input" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setText('')} autoComplete="off" spellCheck={false} />
      <button type="submit" className="cm-btn" disabled={!r?.ok}>
        Add
      </button>
      {saved && (
        <p className="cm-preview" aria-live="polite">
          {saved}
        </p>
      )}
    </form>
  )
}

/** A to do that can be marked, timed, edited in place and deleted. */
export function TodoRow({ d, hub, t }: PageProps & { t: Todo }) {
  const [edit, setEdit] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (edit !== null)
    return (
      <li>
        <form
          className="cm-add cm-todo-edit"
          onSubmit={(e) => {
            e.preventDefault()
            const bad = hub.editTodo(t, edit)
            setError(bad)
            if (!bad) setEdit(null)
          }}
        >
          <input className="cm-input" aria-label={`Edit ${t.text}`} autoFocus value={edit} onChange={(e) => setEdit(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (setEdit(null), setError(null))} />
          <button type="submit" className="cm-btn">
            Save
          </button>
          {error && <p className="cm-preview cm-bad">{error}</p>}
        </form>
      </li>
    )
  return (
    <li className="cm-todo" data-done={t.done || undefined}>
      <Check done={t.done} label={t.text} onClick={() => d.toggleTodo(t.id)} />
      <span className="cm-todo-text">{t.text}</span>
      <Lead />
      <span className="cm-soft">{t.wsName}</span>
      <span className="cm-px cm-r">{t.length}</span>
      <span className="cm-r">
        <Due when={t.when} urgent={t.urgent && !t.done} />
      </span>
      <span className="cm-icons">
        <IconBtn icon="play" label={`Start timer on ${t.text}`} disabled={t.done} onClick={() => hub.focusOn(t)} />
        <IconBtn icon="edit" label={`Edit ${t.text}`} onClick={() => setEdit(toLine(t))} />
        <AskBtn label={`Delete ${t.text}`} onYes={() => hub.deleteTodo(t)} />
      </span>
    </li>
  )
}

/** The next event, or the one picked. */
export function EventPanel({ d, hub }: PageProps) {
  const { v } = hub
  const now = v.now.hour
  const picked = v.pickedEvent
  const today = v.now.day
  const e = picked ?? hub.events.filter((x) => x.day === today && x.start > now).sort((a, b) => a.start - b.start)[0]
  if (!e) return <p className="cm-soft">{orWait(d, 'week', 'events', 'No more events today')}</p>
  const wait = e.week ? `${DAY[e.day]} ${addDays(e.week, e.day).getDate()}` : e.day !== today ? DAY[e.day] : e.start > now ? `in ${span((e.start - now) * 60)}` : e.end > now ? 'on now' : 'over'
  // Live: the calendar and the place, when Google has them.
  const where = [e.calendar && `${e.calendar} calendar`, e.place].filter(Boolean).join(', ')
  return (
    <div className="cm-event">
      <p className="cm-event-when">
        <span className="cm-px cm-big">{hour12(e.start)}</span> <span>{wait}</span>
      </p>
      <p className="cm-event-title">{e.title}</p>
      <p className="cm-soft">
        Until {hour12(e.end)}, {span((e.end - e.start) * 60)}
        {d.live ? where && `. ${where}` : `. ${v.workspaces.find((w) => w.id === e.ws)?.name} calendar, no place given`}
      </p>
      {picked && (
        <div className="cm-row">
          <button type="button" className="cm-btn" aria-pressed={picked.done} onClick={() => d.toggleEventDone(picked.key)}>
            {picked.done ? 'Mark not done' : 'Mark done'}
          </button>
          <button type="button" className="cm-btn" onClick={() => d.pickEvent(null)}>
            Next event
          </button>
        </div>
      )}
    </div>
  )
}

/** The one practice timer, shown on Today, Calendar and Prep. */
export function Practice({ d }: { d: Demo }) {
  const p = d.view.prep
  if (loadOf(d, 'prep') !== 'ready') return <Waiting d={d} group="prep" what="practice" />
  return (
    <div className="cm-practice">
      <button type="button" className="cm-btn" data-on={p.running || undefined} onClick={d.togglePrepTimer}>
        {p.running ? 'Stop' : 'Start'}
      </button>
      <span className="cm-px">{p.run}</span>
      <Meter share={p.hours / p.targetHigh} label="Practice this week" />
      <span>
        <span className="cm-px">{p.hours}</span> of {p.target} to {p.targetHigh} h
      </span>
    </div>
  )
}

/** A day's load in 12 cells that never fill. */
export function Load({ hours }: { hours: number }) {
  return (
    <span className="cm-loadbar" aria-hidden>
      {Array.from({ length: CELLS }, (_, i) => (
        <i key={i} data-on={i < loadCells(hours) || undefined} />
      ))}
    </span>
  )
}

/** Runs on a second click within 4 seconds; the label says so. */
export function Confirm({ label, sure, onYes, disabled, low }: { label: string; sure: string; onYes: () => void; disabled?: boolean; low?: boolean }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = window.setTimeout(() => setArmed(false), 4000)
    return () => window.clearTimeout(t)
  }, [armed])
  return (
    <button
      type="button"
      className={low ? 'cm-btn cm-btn-low' : 'cm-btn'}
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

/** One choice of a few. */
export function Seg<T extends string | number>({ label, options, value, onPick }: { label: string; options: readonly { id: T; label: string }[]; value: T; onPick: (id: T) => void }) {
  return (
    <span className="cm-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} onClick={() => onPick(o.id)}>
          {o.label}
        </button>
      ))}
    </span>
  )
}

export function Switch({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="cm-switch" onClick={onClick}>
      {label}
    </button>
  )
}

/** A field with its button, on one line under a label. */
export function Field({ label, value, onChange, onSubmit, onCancel, go, disabled, autoFocus, type = 'text', children }: {
  label: string
  value: string
  onChange: (s: string) => void
  onSubmit: () => void
  onCancel?: () => void
  go: string
  disabled?: boolean
  autoFocus?: boolean
  type?: 'text' | 'password'
  children?: ReactNode
}) {
  const id = useId()
  return (
    <form
      className="cm-field2"
      onSubmit={(e) => {
        e.preventDefault()
        if (!disabled) onSubmit()
      }}
    >
      <label htmlFor={id}>{label}</label>
      <div className="cm-row">
        <input id={id} type={type} className="cm-input" autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (onCancel ? onCancel() : onChange(''))} autoComplete="off" spellCheck={false} />
        <button type="submit" className="cm-btn" disabled={disabled}>
          {go}
        </button>
        {children}
      </div>
    </form>
  )
}

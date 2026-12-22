// Contour: small shared pieces (a section label, a to do row, a segmented gauge, a segmented choice).

import { useState, type ReactNode } from 'react'
import type { DemoView } from '../../demo'
import type { Demo } from '../../useDemo'
import { useX } from './xstate'

export function Label({ children, aside, as = 'h2', id }: { children: ReactNode; aside?: ReactNode; as?: 'h2' | 'h3' | 'div'; id?: string }) {
  const Tag = as
  return (
    <div className="ct-label">
      <Tag id={id}>{children}</Tag>
      {aside !== undefined ? <span className="ct-label-aside">{aside}</span> : null}
    </div>
  )
}

type Todo = DemoView['todos'][number]

/** A to do: the row toggles done; Start runs the focus timer on it; `editable` adds Edit in place and Delete. */
export function TodoRow({ t, d, showWs = true, start = true, editable = false }: { t: Todo; d: Demo; showWs?: boolean; start?: boolean; editable?: boolean }) {
  const { x, set } = useX()
  const [editing, setEditing] = useState(false)
  const text = x.todoEdit[t.id] ?? t.text
  const [draft, setDraft] = useState(text)
  if (x.todoGone[t.id]) return null
  const save = () => {
    const v = draft.trim()
    if (v && v !== text) {
      set((c) => ({ todoEdit: { ...c.todoEdit, [t.id]: v } }))
      d.doAct('Edited', 'to do')
    }
    setEditing(false)
  }
  return (
    <li className="ct-todo" data-done={t.done || undefined} data-urgent={(t.urgent && !t.done) || undefined}>
      {editing ? (
        <label className="ct-todo-edit">
          <span className="ct-sr">Edit to do</span>
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') save()
              if (e.key === 'Escape') {
                e.stopPropagation()
                setEditing(false)
              }
            }}
            onBlur={save}
          />
        </label>
      ) : (
        <button type="button" className="ct-todo-main" aria-pressed={t.done} onClick={() => d.toggleTodo(t.id)}>
          <span className="ct-box" aria-hidden="true" />
          <span className="ct-todo-body">
            <span className="ct-todo-text">{text}</span>
            <span className="ct-todo-meta">
              {t.urgent && !t.done ? <b className="ct-urgent">Urgent</b> : null}
              <span>
                {t.when}
                {t.length ? `, ${t.length}` : ''}
                {showWs ? `, ${t.wsName}` : ''}
              </span>
            </span>
          </span>
          <span className="ct-sr">{t.done ? ', done' : ', open'}</span>
        </button>
      )}
      {editable && !d.live && !editing ? (
        <span className="ct-todo-tools">
          <button type="button" className="ct-start" onClick={() => { setDraft(text); setEditing(true) }} aria-label={`Edit ${text}`}>
            <span className="ct-start-word">Edit</span>
          </button>
          <button type="button" className="ct-start" onClick={() => { set((c) => ({ todoGone: { ...c.todoGone, [t.id]: true } })); d.doAct('Deleted', 'to do') }} aria-label={`Delete ${text}`}>
            <span className="ct-start-word">Delete</span>
          </button>
        </span>
      ) : null}
      {start && !t.done && !editing ? (
        <button type="button" className="ct-start" onClick={() => d.startTodo(t.id)} aria-label={`Start timer on ${text}`} title="Start the 25 minute timer on this to do">
          <span className="ct-start-mark" aria-hidden="true" />
          <span className="ct-start-word">Start</span>
        </button>
      ) : null}
    </li>
  )
}

/**
 * A segmented gauge, like a map's scale bar: `cells` segments from 0 to `max`; the first `value` filled, then
 * `outline` more drawn hollow (asleep memory), and an optional target band. Ticks label the scale.
 */
export function Gauge({
  value,
  max,
  cells = 20,
  outline = 0,
  band,
  ticks,
  label,
}: {
  value: number
  max: number
  cells?: number
  outline?: number
  band?: [number, number]
  ticks?: { at: number; text: string }[]
  label: string
}) {
  const per = max / cells
  return (
    <div className="ct-gauge" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(value * 100) / 100}>
      <div className="ct-gauge-cells">
        {Array.from({ length: cells }, (_, i) => {
          const lo = i * per
          const fill = Math.max(0, Math.min(1, (value - lo) / per))
          const hollow = fill < 1 && lo + per <= value + outline + 1e-9 && outline > 0
          const inBand = band ? lo + per / 2 >= band[0] && lo + per / 2 <= band[1] : false
          return (
            <span key={i} className="ct-cell" data-fill={fill >= 0.999 ? 'full' : fill > 0 ? 'part' : hollow ? 'hollow' : 'empty'} data-band={inBand || undefined}>
              {fill > 0 && fill < 0.999 ? <i style={{ width: `${fill * 100}%` }} /> : null}
            </span>
          )
        })}
      </div>
      {ticks ? (
        <div className="ct-gauge-ticks" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t.text} style={{ left: `${(t.at / max) * 100}%` }}>
              {t.text}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** A small choice of two or three, as pressed buttons. */
export function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="ct-choice" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

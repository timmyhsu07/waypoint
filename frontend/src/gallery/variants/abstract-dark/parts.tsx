// Abstract, white on black: parts the screens share (to do list, readouts, section heads, a segmented switch,
// and the keys that work only when no field has the focus).

import { useEffect, type ReactNode } from 'react'
import { WORKSPACES } from '../../sample'
import type { Demo } from '../../useDemo'
import { useLocal } from './store'

export type Todo = Demo['view']['todos'][number]

export const CHECK = (
  <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true" fill="none" stroke="#0e0e0d" strokeWidth="1.6">
    <path d="M1.2 4.2l1.8 1.8 3.8-4" />
  </svg>
)

export function TodoList({ todos, d, showWs = false }: { todos: Todo[]; d: Demo; showWs?: boolean }) {
  if (todos.length === 0) return <p className="ad-t3">Nothing to do here.</p>
  return (
    <ul className="ad-rows">
      {todos.map((t) => (
        <li key={t.id}>
          <button type="button" className={`ad-todo${t.done ? ' is-done' : ''}`} aria-pressed={t.done} onClick={() => d.toggleTodo(t.id)}>
            <span className="ad-check" aria-hidden="true">
              {CHECK}
            </span>
            <span className="ad-todo-text">{t.text}</span>
            <span className={`ad-todo-meta${t.when.startsWith('Stale') && !t.done ? ' is-late' : ''}`}>
              {t.urgent && !t.done ? <span className="ad-urgent">Urgent</span> : null}
              {t.length ? `${t.when}, ${t.length}` : t.when}
              {showWs ? `, ${t.wsName}` : ''}
              {t.done ? <span className="ad-sr">, done</span> : null}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function Readout({ n, label, onClick, hint }: { n: string; label: string; onClick?: () => void; hint?: string }) {
  const inner = (
    <>
      <span className="ad-readout-n">{n}</span>
      <span className="ad-meta">{label}</span>
    </>
  )
  return onClick ? (
    <button type="button" className="ad-readout" onClick={onClick} title={hint}>
      {inner}
    </button>
  ) : (
    <div className="ad-readout">{inner}</div>
  )
}

/** A section head: a label, an aside, and an optional close (✕). */
export function Head({ children, aside, onClose, id }: { children: ReactNode; aside?: ReactNode; onClose?: () => void; id?: string }) {
  return (
    <h2 className="ad-label ad-head" id={id}>
      <span>{children}</span>
      <span className="ad-head-end">
        {aside ? <b>{aside}</b> : null}
        {onClose ? (
          <button type="button" className="ad-x" onClick={onClose} aria-label={`Close ${typeof children === 'string' ? children : 'panel'}`}>
            ✕
          </button>
        ) : null}
      </span>
    </h2>
  )
}

/** A row of exclusive choices; the chosen one is pressed. */
export function Seg<T extends string | number>({
  value,
  options,
  onPick,
  label,
}: {
  value: T
  options: [T, string][]
  onPick: (v: T) => void
  label: string
}) {
  return (
    <div className="ad-filter" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onPick(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

export function inField(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

/** Run `fn` when `keys` is pressed with no modifier and no field focused (off inside gallery tiles). */
export function useKeys(keys: Record<string, () => void>, on = true) {
  const { embed } = useLocal()
  useEffect(() => {
    if (embed || !on) return
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || inField(e.target)) return
      const fn = keys[e.key] ?? keys[e.key.toLowerCase()]
      if (fn) {
        e.preventDefault()
        fn()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })
}

/** Open a workspace's page: fixed ones also move the shared selection. */
export function useOpenWs(d: Demo) {
  const { up } = useLocal()
  return (id: string) => {
    const i = WORKSPACES.findIndex((w) => w.id === id)
    up({ sel: id })
    if (i >= 0) d.selectWorkspace(i)
    d.go('workspaces')
  }
}

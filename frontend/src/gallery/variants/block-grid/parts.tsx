// Block grid: small shared pieces (icons, the logo, a to do row, the add field).

import { useState, type FormEvent } from 'react'
import type { Demo } from '../../useDemo'

export type IconName =
  | 'music'
  | 'tokens'
  | 'search'
  | 'log'
  | 'clock'
  | 'chip'
  | 'link'
  | 'pen'
  | 'plus'
  | 'hours'
  | 'gauge'
  | 'sliders'
  | 'prev'
  | 'next'
  | 'play'
  | 'pause'

const PATHS: Record<IconName, string> = {
  music: 'M8 17V5l11-2v12M5 15h3v4H5zM16 13h3v4h-3z',
  tokens: 'M4 20V12M10 20V5M16 20v-9M2 20h20',
  search: 'M4 4h11v11H4zM15 15l5 5',
  log: 'M4 6h16M4 12h16M4 18h10',
  clock: 'M4 4h16v16H4zM12 8v5h4',
  chip: 'M6 6h12v12H6zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4',
  link: 'M10 14l4-4M8 11l-3 3 5 5 3-3M16 13l3-3-5-5-3 3',
  pen: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  plus: 'M12 4v16M4 12h16',
  hours: 'M6 3h12M6 21h12M7 3c0 6 10 6 10 9s-10 3-10 9M17 3c0 6-10 6-10 9s10 3 10 9',
  gauge: 'M3 17a9 9 0 0 1 18 0M12 17l5-6M3 20h18',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 4v6h4V4zM7 14v6h4v-6z',
  prev: 'M7 5v14M19 5L9 12l10 7z',
  next: 'M17 5v14M5 5l10 7-10 7z',
  play: 'M7 5l12 7-12 7z',
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
}

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** Waypoint's mark: a chamfered block with a route through one waypoint. */
export function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M0 0h28v20l-8 8H0z" fill="currentColor" />
      <path d="M5 22l7-8 5 3 6-11" fill="none" stroke="#e4e4e4" strokeWidth="2" strokeLinecap="square" />
      <rect x="10" y="12" width="5" height="5" fill="#e4e4e4" />
    </svg>
  )
}

export function Check() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2 6.5l2.6 2.5L10 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
    </svg>
  )
}

type TodoView = Demo['view']['todos'][number]

export function TodoRow({ t, d, showWs = true }: { t: TodoView; d: Demo; showWs?: boolean }) {
  return (
    <li>
      <button type="button" role="checkbox" aria-checked={t.done} className={`bk-row${t.done ? ' is-done' : ''}`} onClick={() => d.toggleTodo(t.id)}>
        <span className="bk-box" aria-hidden="true">
          {t.done && <Check />}
        </span>
        <span className="bk-grow">{t.text}</span>
        {t.urgent && !t.done && <span className="bk-chip">Urgent</span>}
        {showWs && <span className="bk-mut bk-small bk-todo-ws">{t.wsName}</span>}
        <span className="bk-when bk-small">{t.when}</span>
      </button>
    </li>
  )
}

/** One line in the app's to do syntax; the orange Add is the screen's primary action where it appears. */
export function AddTodo({ d, placeholder = 'Title #research fri 90m !', primary = true }: { d: Demo; placeholder?: string; primary?: boolean }) {
  const [text, setText] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    d.addTodo(text)
    setText('')
  }
  return (
    <form className="bk-add" onSubmit={submit}>
      <input className="bk-input" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label="Add a to do" />
      <button type="submit" className={`bk-btn${primary ? ' bk-primary' : ''}`}>
        Add
      </button>
    </form>
  )
}

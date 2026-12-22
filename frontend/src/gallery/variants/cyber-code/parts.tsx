// Cyber code: the pieces every page is made of. `Ctx` carries the demo, the numbered to dos, the notes as edited
// here and `run`, the one door to every action: a button and a typed command go through it alike.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Demo } from '../../useDemo'

export type Todo = Demo['view']['todos'][number] & { n: number }
export type Ctx = {
  d: Demo
  run: (cmd: string) => void
  /** To dos in a fixed order, so a line keeps its number when it is marked done. */
  todos: Todo[]
  noteText: string
  setNoteText: (t: string) => void
}

/** A thin rounded frame with a vertical label in a hairline box on its left side. */
export function Frame({ tag, label, focal, className = '', style, children }: { tag: string; label: string; focal?: boolean; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <section className={`cc-frame ${className}`} data-focal={focal || undefined} aria-label={label} style={style}>
      <span className="cc-tag" aria-hidden>
        {tag}
      </span>
      <div className="cc-body">{children}</div>
    </section>
  )
}

/** An action, written as the command it runs. */
export function Cmd({ ctx, cmd, label, disabled }: { ctx: Ctx; cmd: string; label?: string; disabled?: boolean }) {
  return (
    <button type="button" className="cc-cmd" disabled={disabled} aria-label={label} onClick={() => ctx.run(cmd)}>
      <i aria-hidden>▸ </i>
      {cmd}
    </button>
  )
}

/** Plays a short tape tear when `value` changes (never on first draw, never for reduced motion). */
export function Tear({ value, className = '', children }: { value: string | number | boolean; className?: string; children: ReactNode }) {
  const last = useRef(value)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (last.current === value) return
    last.current = value
    setN((x) => x + 1)
  }, [value])
  return (
    <span key={n} className={`${className}${n ? ' cc-tear' : ''}`}>
      {children}
    </span>
  )
}

/** key: value, as a line of the buffer. */
export function KV({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="cc-kv">
      <span className="k">{k}</span>
      <span className="p">: </span>
      <span>{children}</span>
    </div>
  )
}

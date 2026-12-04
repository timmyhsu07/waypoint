// P2 action panel (Cmd-K): the selected row's actions, each with its single-key shortcut. While it is
// open, keyboard focus sits on the panel rather than the search box, so a letter runs an action and an
// input method never starts composing. App moves focus back to the box when it closes.

import { useEffect, useRef } from 'react'
import type { Action } from './providers/types'

type Props = {
  title: string
  actions: Action[]
  selected: number
  onRun: (action: Action) => void
  onRefuse: (reason: string) => void
}

export default function ActionPanel({ title, actions, selected, onRun, onRefuse }: Props) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.focus()
  }, [])

  return (
    <div ref={box} className="panel pn" tabIndex={-1} role="menu" aria-label={`Actions for ${title}`}>
      <div className="panel-head mono">ACTIONS · {title}</div>
      {actions.map((a, i) => (
        <button
          key={a.id}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={['act', i === selected ? 'on' : '', a.disabled ? 'off' : ''].filter(Boolean).join(' ')}
          aria-disabled={a.disabled ? true : undefined}
          title={a.disabled}
          // Keep focus on the panel while clicking.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => (a.disabled ? onRefuse(a.disabled) : onRun(a))}
        >
          <span className="act-label">{a.label}</span>
          <span className="act-key mono">{a.key}</span>
        </button>
      ))}
    </div>
  )
}

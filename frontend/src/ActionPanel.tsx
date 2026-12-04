// P2 action panel (Cmd-K): the selected row's actions as a chip row under the results (T-Switcher draft), each
// with its single-key shortcut. While it is open, keyboard focus sits on the panel rather than the search box,
// so a letter runs an action and an input method never starts composing. App moves focus back when it closes.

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
    <div ref={box} className="chips" tabIndex={-1} role="menu" aria-label={`Actions for ${title}`}>
      <span className="k chips-head">Actions · {title}</span>
      {actions.map((a, i) => (
        <button
          key={a.id}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={['chip', i === selected ? 'on' : '', a.disabled ? 'off' : ''].filter(Boolean).join(' ')}
          aria-disabled={a.disabled ? true : undefined}
          title={a.disabled}
          // Keep focus on the panel while clicking.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => (a.disabled ? onRefuse(a.disabled) : onRun(a))}
        >
          {a.label}
          <span className="chip-key">{a.key}</span>
        </button>
      ))}
    </div>
  )
}

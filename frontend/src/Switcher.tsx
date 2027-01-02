// The result list: one section per provider, each under a ruled header (T-Switcher draft, Terminal look).

import { useEffect, useRef } from 'react'
import type { Group } from './providers/registry'

type Props = {
  groups: Group[]
  selected: number
  /** Label of what Enter does on the selected row, shown at its right edge. */
  enterLabel?: string
  onPick: (index: number) => void
  /** What to say when there are no rows (P10: "Type to search mail threads ..."). */
  empty?: string
}

/** Clipped by CSS to whatever width is left after the group name and count. */
const RULE = '─'.repeat(120)

export default function Switcher({ groups, selected, enterLabel, onPick, empty = 'Nothing here.' }: Props) {
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    list.current?.querySelector('.hit.on')?.scrollIntoView({ block: 'nearest' })
  }, [selected, groups])

  if (groups.length === 0) return <div className="note empty">{empty}</div>

  // Each group's first row in the flat selection order.
  const starts = groups.map((_, gi) => groups.slice(0, gi).reduce((n, g) => n + g.items.length, 0))
  return (
    <div ref={list} className="results" role="listbox" aria-label="Results">
      {groups.map((g, gi) => (
        <section key={g.provider.id} aria-label={g.provider.label}>
          <div className="sh">
            <span>{g.provider.label}</span>
            <span className="rl" aria-hidden="true">
              {RULE}
            </span>
            <span className="meta">{g.items.length}</span>
          </div>
          {g.items.map((item, ii) => {
            const i = starts[gi] + ii
            const on = i === selected
            return (
              <button
                key={item.key}
                type="button"
                role="option"
                aria-selected={on}
                data-k={item.key}
                tabIndex={-1}
                className={on ? 'hit on' : 'hit'}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onPick(i)}
              >
                <span className="k">{item.code}</span>
                <span className="title">
                  {item.title}
                  {item.sub ? <span className="sub"> {item.sub}</span> : null}
                </span>
                <span className="k">{item.tag ?? ''}</span>
                <span className="k">{on && enterLabel ? `↵ ${enterLabel}` : (item.hint ?? '')}</span>
              </button>
            )
          })}
        </section>
      ))}
    </div>
  )
}

// The result list: one section per provider, Grid City rows (design board D, Switcher).

import { useEffect, useRef } from 'react'
import type { Group } from './providers/registry'
import type { Item } from './providers/types'

const CODE: Record<Item['kind'], string> = { window: 'WIN', command: 'CMD' }

type Props = {
  groups: Group[]
  selected: number
  /** Label of what Enter does on the selected row, shown at its right edge. */
  enterLabel?: string
  onPick: (index: number) => void
}

export default function Switcher({ groups, selected, enterLabel, onPick }: Props) {
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    list.current?.querySelector('.row.on')?.scrollIntoView({ block: 'nearest' })
  }, [selected, groups])

  if (groups.length === 0) return <div className="empty">Nothing here.</div>

  // Each group's first row in the flat selection order.
  const starts = groups.map((_, gi) => groups.slice(0, gi).reduce((n, g) => n + g.items.length, 0))
  return (
    <div ref={list} className="results" role="listbox" aria-label="Results">
      {groups.map((g, gi) => (
        <section key={g.provider.id} aria-label={g.provider.label}>
          <div className="mono group">{g.provider.label}</div>
          {g.items.map((item, ii) => {
            const i = starts[gi] + ii
            const on = i === selected
            return (
              <button
                key={item.key}
                type="button"
                role="option"
                aria-selected={on}
                tabIndex={-1}
                className={on ? 'row on' : 'row'}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onPick(i)}
              >
                <span className="code">{CODE[item.kind]}</span>
                <span className="label">
                  {item.title}
                  {item.sub ? <span className="sub"> {item.sub}</span> : null}
                </span>
                {item.tag ? <span className="tag">{item.tag}</span> : null}
                <span className={on ? 'mono hint on' : 'mono hint'}>
                  {on && enterLabel ? `↵ ${enterLabel}` : (item.hint ?? '')}
                </span>
              </button>
            )
          })}
        </section>
      ))}
    </div>
  )
}

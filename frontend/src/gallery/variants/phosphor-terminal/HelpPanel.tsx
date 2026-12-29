// What `help` opens over the command line: every command, what it does and what each part of it can be. Typing in its field
// narrows it; clicking a command puts it on the line.

import { useEffect, useMemo, useRef, useState } from 'react'
import { helpFor } from '../../kit/help'
import { usePopupIn } from '../../kit/motion'
import { ROWS } from './commands'

export function HelpPanel({ of, onClose, onUse }: { of: string; onClose: () => void; onUse: (cmd: string) => void }) {
  const [find, setFind] = useState(of)
  const box = useRef<HTMLDivElement>(null)
  usePopupIn(box)
  const rows = useMemo(() => (find.trim() ? helpFor(ROWS, find) : ROWS), [find])
  useEffect(() => {
    box.current?.querySelector('input')?.focus()
    const away = (e: PointerEvent) => !(e.target as Element).closest?.('.pt-help, .pt-term') && onClose()
    window.addEventListener('pointerdown', away)
    return () => window.removeEventListener('pointerdown', away)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div
      ref={box} className="pt-help" role="dialog" aria-label="Every command"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        onClose()
      }}
    >
      <header>
        <h2>Commands</h2>
        <input type="search" aria-label="Find a command" placeholder="Find a command" value={find} spellCheck={false} onChange={(e) => setFind(e.target.value)} />
        <button type="button" className="pt-btn" onClick={onClose}>
          Close
        </button>
      </header>
      <p>
        A part in <b>&lt;angle brackets&gt;</b> is yours to fill in, one in <b>[square brackets]</b> can be left out. Click a command to put it on the line.
      </p>
      <dl className="pt-scroll">
        {rows.map((r) => (
          <div key={r.use}>
            <dt>
              <button type="button" onClick={() => onUse(r.example ?? r.use)}>
                {r.use}
              </button>
            </dt>
            <dd>
              {r.about}
              {r.params.map(([part, what]) => (
                <span key={part}>
                  <code>{part}</code>
                  {what}
                </span>
              ))}
              {r.example && (
                <span>
                  <i>Example</i>
                  <code>{r.example}</code>
                </span>
              )}
            </dd>
          </div>
        ))}
        {!rows.length && <p className="pt-quiet">No command like “{find}”.</p>}
      </dl>
    </div>
  )
}

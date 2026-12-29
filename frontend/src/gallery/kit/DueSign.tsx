// The sign beside a due date: a triangle (or `/!\` in type) and how long is left. From two days before it flashes once a
// second; it stands still with the design's Motion off, with reduced motion, and where a design asks for it (`still`).

import { useContext } from 'react'
import { daysText, flashes } from './dues'
import { Moves } from './motion'
import './dueSign.css'

/** `over`: at the end of a line of an editor, where it must take no room, so the text keeps its place under the field. */
export function DueSign({ days, typed, still, over }: { days: number; typed?: boolean; still?: boolean; over?: boolean }) {
  const { on } = useContext(Moves)
  return (
    <span className="kit-due" data-late={days < 0 || undefined} data-soon={flashes(days) || undefined} data-flash={(on && !still && flashes(days)) || undefined} data-over={over || undefined}>
      <span>
        {typed ? (
          <i aria-hidden>{'/!\\'}</i>
        ) : (
          <svg viewBox="0 0 16 16" aria-hidden>
            <path d="M8 1.8 15 14H1zM8 6.2v3.9M8 11.4v1.4" />
          </svg>
        )}{' '}
        {daysText(days)}
      </span>
    </span>
  )
}

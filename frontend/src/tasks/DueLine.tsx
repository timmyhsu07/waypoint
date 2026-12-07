import { dueText } from './labels'

/**
 * D1: a to do as it reads everywhere: "Pset 8 -> Due Fri 12.11", the due part in the theme's due color. In a narrow
 * column the title gives way (its own ellipsis) and the due part always shows.
 */
export function DueLine({ title, due }: { title: string; due: string | null }) {
  return (
    <span className="dueline">
      <span className="dueline-t">{title}</span>
      {due ? <span className="due"> -&gt; {dueText(due)}</span> : null}
    </span>
  )
}

import { dueText } from './labels'

/** D1: a to do as it reads everywhere: "Pset 8 -> Due Fri 12.11", the due part in the theme's due color. */
export function DueLine({ title, due }: { title: string; due: string | null }) {
  return (
    <>
      {title}
      {due ? <span className="due"> -&gt; {dueText(due)}</span> : null}
    </>
  )
}

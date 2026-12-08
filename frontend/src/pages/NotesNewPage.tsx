import { useState, type ReactNode } from 'react'
import { isComposing } from '../keys'
import { newPagePath } from '../notes/newpage'

type Props = {
  dir: string
  /** Every page path, to find a free name. */
  taken: string[]
  /** Text put in front of the title (N5's date). */
  prefix?: string
  /** Extra controls beside the field (N5's Auto-date toggle). */
  extra?: ReactNode
  create: (path: string) => void
  onDone: () => void
}

/** V7-N4: the "+ New page" field for a folder: a short title, Enter makes the page, Esc closes. */
export default function NotesNewPage({ dir, taken, prefix = '', extra, create, onDone }: Props) {
  const [title, setTitle] = useState('')
  const [bad, setBad] = useState(false)
  const submit = () => {
    const p = newPagePath(dir, title, taken, prefix)
    if (p === null) return setBad(true)
    create(p)
    onDone()
  }
  return (
    <div className="nt-newpage">
      <input
        className="ta nt-ask"
        autoFocus
        value={title}
        placeholder="Short title, then Enter"
        aria-label="New page title"
        aria-invalid={bad}
        spellCheck={false}
        onChange={(e) => {
          setTitle(e.target.value)
          setBad(false)
        }}
        onKeyDown={(e) => {
          if (isComposing(e.nativeEvent)) return
          if (e.key === 'Enter') submit()
          else if (e.key === 'Escape') {
            e.stopPropagation()
            onDone()
          }
        }}
      />
      {extra}
      {bad ? <div className="k">Use letters, digits, space, _ . - only</div> : null}
    </div>
  )
}

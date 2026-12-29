// The rows and buttons Settings and Sync are made of (nav.css, control/dock.css).

import { useRef, useState, type ReactNode } from 'react'
import type { Demo } from '../useDemo'

export const Line = ({ name, hint, children }: { name: string; hint: string; children: ReactNode }) => (
  <div className="cx-row nv-line">
    <span className="cx-name">{name}</span>
    <span className="cx-hint" title={hint}>{hint}</span>
    <span className="nv-do">{children}</span>
  </div>
)

/** The daily token cap. */
export const Cap = ({ d }: { d: Demo }) => (
  <span className="cx-seg nv-step">
    <button type="button" aria-label="10K less" onClick={d.capDown}>−</button>
    <b>{d.state.capK}K</b>
    <button type="button" aria-label="10K more" onClick={d.capUp}>+</button>
  </span>
)

export const Btn = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) => (
  <button type="button" className="cx-btn" disabled={disabled} onClick={onClick}>
    {children}
  </button>
)

/** A button that opens one text field. A secret is typed hidden, and the field empties once it is handed over. */
export function Ask({ verb, label, secret, onSave }: { verb: string; label: string; secret?: boolean; onSave: (text: string) => unknown }) {
  const [open, setOpen] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  if (!open) return <Btn onClick={() => setOpen(true)}>{verb}</Btn>
  return (
    <form
      className="nv-ask"
      onSubmit={(e) => {
        e.preventDefault()
        const text = field.current?.value.trim()
        if (!text) return
        if (field.current) field.current.value = ''
        setOpen(false)
        onSave(text)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      <input ref={field} type={secret ? 'password' : 'text'} aria-label={label} placeholder={label} autoComplete="off" spellCheck={false} autoFocus />
      <button type="submit" className="cx-btn">Save</button>
      <Btn onClick={() => setOpen(false)}>Cancel</Btn>
    </form>
  )
}

/** A button that opens fields holding what is set now. A refusal keeps them open, with the reason under them. */
export function Change({ fields, onSave }: { fields: { label: string; value: string; max: number }[]; onSave: (texts: string[]) => Promise<string | null> }) {
  const [open, setOpen] = useState(false)
  const [why, setWhy] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const shut = () => (setOpen(false), setWhy(null))
  if (!open) return <Btn onClick={() => setOpen(true)}>Change</Btn>
  return (
    <form
      ref={form}
      className="nv-ask"
      onSubmit={(e) => {
        e.preventDefault()
        const texts = [...(form.current?.querySelectorAll('input') ?? [])].map((i) => i.value.trim())
        if (busy || texts.some((t) => !t)) return
        setBusy(true)
        void onSave(texts).then((no) => (setBusy(false), no ? setWhy(no) : shut()))
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') shut()
      }}
    >
      {fields.map((f, i) => <input key={f.label} type="text" aria-label={f.label} title={f.label} defaultValue={f.value} maxLength={f.max} autoComplete="off" spellCheck={false} autoFocus={i === 0} />)}
      <button type="submit" className="cx-btn" disabled={busy}>Save</button>
      <Btn onClick={shut}>Cancel</Btn>
      {why && <p className="nv-why" role="alert">{why}</p>}
    </form>
  )
}

/** A button that asks once more before it does anything. */
export function Sure({ verb, ask, yes, onYes }: { verb: string; ask: string; yes: string; onYes: () => void }) {
  const [open, setOpen] = useState(false)
  if (!open) return <Btn onClick={() => setOpen(true)}>{verb}</Btn>
  return (
    <span className="nv-ask">
      <span>{ask}</span>
      <Btn onClick={() => (setOpen(false), onYes())}>{yes}</Btn>
      <Btn onClick={() => setOpen(false)}>Cancel</Btn>
    </span>
  )
}

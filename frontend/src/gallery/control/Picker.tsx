// Design and Color in the Control popup: one line each that opens into a list. Pointing at a line of the list, or moving to
// it with the arrow keys, shows a picture of the Map in that design and color beside the popup. Only a click or Enter picks.

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { PICKS, type StyleId } from '../../styles/styles'
import { ABOUT, colorsOf, type ControlModel } from './model'

/** Pictures of the sample data's Map, one for every design and color. frontend/scripts/look-previews.py makes them again. */
const PICTURES = import.meta.glob<string>('./previews/*.webp', { eager: true, query: '?url', import: 'default' })
export const pictureOf = (style: StyleId, theme: string): string | undefined => PICTURES[`./previews/${style}-${theme}.webp`]

type Look = { id: string; label: string; style: StyleId; theme: string }

const Swatches = ({ of }: { of: Look }) => {
  const [bg, ...inks] = colorsOf(of.style, of.theme)
  return (
    <i className="cx-swatch" aria-hidden style={{ background: bg }}>
      {inks.map((c) => <b key={c} style={{ background: c }} />)}
    </i>
  )
}

function Picker({ label, looks, value, onPick, about }: { label: string; looks: Look[]; value: string; onPick: (id: string) => void; about: (l: Look) => string }) {
  const [at, setAt] = useState<number | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const open = at !== null
  const now = Math.max(0, looks.findIndex((l) => l.id === value))
  const shown = at === null ? null : looks[at]

  useEffect(() => {
    if (!open) return
    list.current?.focus()
    // The pictures are small and local: fetched at once, none is late when it is pointed at.
    for (const l of looks) new Image().src = pictureOf(l.style, l.theme) ?? ''
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const pick = (l: Look) => {
    setAt(null)
    button.current?.focus()
    if (l.id !== value) onPick(l.id)
  }
  const onKey = (e: KeyboardEvent) => {
    if (at === null) return
    const to = { ArrowDown: (at + 1) % looks.length, ArrowUp: (at + looks.length - 1) % looks.length, Home: 0, End: looks.length - 1 }[e.key]
    if (to !== undefined) setAt(to)
    else if (e.key === 'Enter' || e.key === ' ') pick(looks[at])
    else if (e.key === 'Tab') return setAt(null)
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    <div className="cx-pick" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setAt(null)}>
      <span className="cx-what">{label}</span>
      <button ref={button} type="button" className="cx-drop" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${looks[now].label}`} onClick={() => setAt(open ? null : now)}>
        <Swatches of={looks[now]} />
        <span>{looks[now].label}</span>
        <i aria-hidden>{open ? '▴' : '▾'}</i>
      </button>
      {shown && (
        <>
          <div ref={list} className="cx-list" role="listbox" aria-label={label} tabIndex={-1} aria-activedescendant={`cx-${label}-${shown.id}`} onKeyDown={onKey}>
            {looks.map((l, i) => (
              <div key={l.id} id={`cx-${label}-${l.id}`} role="option" aria-selected={l.id === value} data-at={i === at || undefined} className="cx-opt" onPointerMove={() => i !== at && setAt(i)} onClick={() => pick(l)}>
                <Swatches of={l} />
                <span>{l.label}</span>
                {l.id === value && <em>In use</em>}
              </div>
            ))}
          </div>
          <figure className="cx-look">
            <img src={pictureOf(shown.style, shown.theme)} width={480} height={300} alt={`The Map in ${shown.label}`} />
            <figcaption>
              <b>{shown.label}</b>
              <span>{about(shown)}</span>
            </figcaption>
          </figure>
        </>
      )}
    </div>
  )
}

/** The four designs, each in the color it opens in. `onPick` runs before another design takes over. */
export function DesignPicker({ m, onPick }: { m: ControlModel; onPick?: () => void }) {
  const looks = PICKS.map((s) => {
    // The same color where the design has it, so the picture is about the design.
    const theme = s.id === m.style || s.themes.some((t) => t.id === m.theme) ? m.theme : s.themes[0].id
    return { id: s.id, label: s.label, style: s.id as StyleId, theme }
  })
  return <Picker label="Design" looks={looks} value={m.style} about={(l) => ABOUT[l.style] ?? ''} onPick={(id) => (onPick?.(), m.pick(id as StyleId))} />
}

/** Only the colors of the design in use. */
export function ColorPicker({ m }: { m: ControlModel }) {
  const design = PICKS.find((s) => s.id === m.style)
  const looks = (design?.themes ?? []).map((t) => ({ id: t.id as string, label: t.label as string, style: m.style, theme: t.id as string }))
  if (!looks.length) return null
  return <Picker label="Color" looks={looks} value={m.theme} about={() => `Your ${design?.label} page in this color.`} onPick={(id) => m.pick(m.style, id)} />
}

// The zoom of the whole page (build 0.18, prefs.ts): the row in the settings popup and on the Settings page, the box that
// answers each zoom key, and the "Zoom 90%" in a design's bottom line. In a browser tab the browser zooms by itself.

import { useEffect, useState, type CSSProperties } from 'react'
import { canZoom, setPopupZoom, showZoom, STEPS, usePrefs, zoomBy, zoomStep } from '../../prefs'
import type { Skin } from './model'
import './zoom.css'

const MIN = STEPS[0]
const MAX = STEPS[STEPS.length - 1]
/** How long the box stays after the last zoom. */
export const BOX_MS = 2000

function Steps({ zoom, onStep, what }: { zoom: number; onStep: (dir: 1 | -1 | 0) => void; what: string }) {
  return (
    <span className="cz-steps" role="group" aria-label={what}>
      <button type="button" aria-label={`${what}: out`} title="Zoom out" disabled={zoom <= MIN} onClick={() => onStep(-1)}>−</button>
      <b>{zoom}%</b>
      <button type="button" aria-label={`${what}: in`} title="Zoom in" disabled={zoom >= MAX} onClick={() => onStep(1)}>+</button>
      <button type="button" className="cz-reset" disabled={zoom === 100} onClick={() => onStep(0)}>Reset</button>
    </span>
  )
}

export function PageZoom() {
  const { zoom } = usePrefs()
  return canZoom() ? <Steps zoom={zoom} onStep={zoomBy} what="Zoom" /> : <span className="cx-hint">Your browser zooms this page</span>
}

export function PopupZoom() {
  const { popup } = usePrefs()
  return <Steps zoom={popup} onStep={(dir) => setPopupZoom(zoomStep(popup, dir))} what="Popup zoom" />
}

/** `skin` gives a design's colors; without one the box is plain. It keeps its size while the page around it changes. */
export function ZoomBox({ skin, top }: { skin?: Skin; top?: number }) {
  const { zoom, asked } = usePrefs()
  const [seen, setSeen] = useState(asked)
  const [over, setOver] = useState(false)
  const open = asked !== seen
  useEffect(() => {
    if (!open || over) return
    const id = window.setTimeout(() => setSeen(asked), BOX_MS)
    return () => window.clearTimeout(id)
  }, [open, over, asked])
  if (!open || !canZoom()) return null
  return (
    <div className={skin ? 'cx cz-at' : 'cz-at cz-plain'} data-skin={skin} style={{ '--cz-top': `${top ?? 64}px` } as CSSProperties}>
      <div
        className="cz-box" style={{ zoom: 100 / zoom }}
        onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)}
        onFocus={(e) => setOver(e.target.matches(':focus-visible'))} onBlur={() => setOver(false)}
      >
        <Steps zoom={zoom} onStep={zoomBy} what="Zoom" />
        <span className="cz-said" role="status">Zoom {zoom} percent</span>
      </div>
    </div>
  )
}

/** In the bottom line, only while the page isn't at 100%. */
export function ZoomNow({ className }: { className?: string }) {
  const { zoom } = usePrefs()
  if (zoom === 100 || !canZoom()) return null
  return <button type="button" className={`cz-now ${className ?? ''}`} title="Change the zoom" onClick={showZoom}>Zoom {zoom}%</button>
}

// Cyber mono: the canvas under the Map and Workspaces. Drag empty ground to pan; Ctrl or Cmd with the wheel, + and -
// zooms 25% to 200%, with 0 fits. Its zoom controls sit in the header, beside the nav, so they cover nothing.

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { track, type View } from '../../kit/drag'

const clampZ = (z: number) => Math.max(0.25, Math.min(2, Math.round(z * 100) / 100))

export function Board({ label, view, onView, box, size, slot, tools, ground, flow, children }: {
  label: string
  view: View
  /** null goes back to the view that shows everything. */
  onView: (v: View | null) => void
  box: React.RefObject<HTMLDivElement | null>
  size: { w: number; h: number }
  /** The header's place for a page's own controls. */
  slot: HTMLElement | null
  tools?: ReactNode
  /** A picture behind everything on the board. */
  ground?: ReactNode
  /** A small screen: the boxes stand in one column and the page scrolls (narrow.css). */
  flow?: boolean
  children: ReactNode
}) {
  const [panning, setPanning] = useState(false)
  const at = useRef({ view, size })
  useEffect(() => {
    at.current = { view, size }
  })
  const fit = useCallback(() => onView(null), [onView])
  /** Zooms about a point of the board (its middle by default), so what is there stays there. */
  const zoomTo = useCallback(
    (to: number, px?: number, py?: number) => {
      const { view: v, size: s } = at.current
      const cx = px ?? s.w / 2
      const cy = py ?? s.h / 2
      const z = clampZ(to)
      onView({ z, x: cx - ((cx - v.x) * z) / v.z, y: cy - ((cy - v.y) * z) / v.z })
    },
    [onView],
  )
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoomTo(at.current.view.z * Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top)
    }
    // Cmd with these keys zooms the whole page (prefs.ts).
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey) return
      if (e.key === '=' || e.key === '+') zoomTo(at.current.view.z + 0.1)
      else if (e.key === '-') zoomTo(at.current.view.z - 0.1)
      else if (e.key === '0') fit()
      else return
      e.preventDefault()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    return () => {
      el.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
    }
  }, [box, zoomTo, fit])

  const onDown = (e: PointerEvent) => {
    if (flow || e.button !== 0 || (e.target as Element).closest('[data-solid]')) return
    const { clientX, clientY } = e
    const from = at.current.view
    setPanning(true)
    track(
      (m) => onView({ z: from.z, x: from.x + m.clientX - clientX, y: from.y + m.clientY - clientY }),
      () => setPanning(false),
    )
  }
  const grid = 34 * view.z
  return (
    <div
      ref={box}
      className="cm-board"
      role="group"
      aria-label={label}
      data-panning={panning || undefined}
      style={{ backgroundSize: `${grid}px ${grid}px`, backgroundPosition: `${view.x}px ${view.y}px` }}
      onPointerDown={onDown}
    >
      {ground}
      <div className="cm-world" style={flow ? { zoom: view.z } : { transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        {children}
      </div>
      {slot &&
        createPortal(
          <>
            {tools}
            <div className="cm-seg cm-zoom" role="group" aria-label="Zoom">
              <button type="button" onClick={() => zoomTo(view.z - 0.1)} disabled={view.z <= 0.25} aria-label="Zoom out">
                −
              </button>
              <span className="cm-px">{Math.round(view.z * 100)}%</span>
              <button type="button" onClick={() => zoomTo(view.z + 0.1)} disabled={view.z >= 2} aria-label="Zoom in">
                +
              </button>
              <button type="button" onClick={fit}>
                Fit
              </button>
            </div>
          </>,
          slot,
        )}
    </div>
  )
}

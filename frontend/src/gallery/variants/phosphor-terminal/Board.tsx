// The canvas under the Map's city and the Workspaces folders: drag to pan, Ctrl or Cmd with the wheel, + and - to
// zoom (25% to 200%), Ctrl or Cmd 0 to fit. Buttons and anything marked data-solid keep their own drags.

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { HOME, track, type View } from '../../kit/drag'

const clampZ = (z: number) => Math.max(0.25, Math.min(2, Math.round(z * 100) / 100))

export function Board({ view, onView, children, label, tools, className, under }: { view: View; onView: (v: View) => void; children: ReactNode; label: string; tools?: ReactNode; className?: string; /** Fills the board behind what moves on it, and draws the view itself. */ under?: ReactNode }) {
  const el = useRef<HTMLDivElement>(null)
  const panned = useRef(false)
  const [panning, setPanning] = useState(false)
  const at = useRef(view)
  useEffect(() => {
    at.current = view
  })

  /** Zooms about a point of the board (its middle by default), so what is there stays there. */
  const zoomTo = useCallback(
    (z: number, px?: number, py?: number) => {
      const v = at.current
      const r = el.current?.getBoundingClientRect()
      const cx = px ?? (r ? r.width / 2 : 0)
      const cy = py ?? (r ? r.height / 2 : 0)
      const next = clampZ(z)
      onView({ z: next, x: cx - ((cx - v.x) * next) / v.z, y: cy - ((cy - v.y) * next) / v.z })
    },
    [onView],
  )

  useEffect(() => {
    const node = el.current
    if (!node) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const r = node.getBoundingClientRect()
      zoomTo(at.current.z * Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top)
    }
    // Cmd with these keys zooms the whole page (prefs.ts).
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey) return
      if (e.key === '=' || e.key === '+') zoomTo(at.current.z + 0.1)
      else if (e.key === '-') zoomTo(at.current.z - 0.1)
      else if (e.key === '0') onView(HOME)
      else return
      e.preventDefault()
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    return () => {
      node.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
    }
  }, [zoomTo, onView])

  const onDown = (e: RPointerEvent) => {
    panned.current = false
    if (e.button !== 0 || (e.target as Element).closest('[data-solid]')) return
    const from = { px: e.clientX, py: e.clientY, ...at.current }
    track(
      (m) => {
        if (!panned.current && Math.hypot(m.clientX - from.px, m.clientY - from.py) < 5) return
        panned.current = true
        setPanning(true)
        onView({ z: from.z, x: from.x + m.clientX - from.px, y: from.y + m.clientY - from.py })
      },
      () => setPanning(false),
    )
  }

  return (
    <div
      className={`pt-board${className ? ` ${className}` : ''}`}
      data-panning={panning || undefined}
      ref={el}
      onPointerDown={onDown}
      // The click that ends a pan picks nothing.
      onClickCapture={(e) => {
        if (!panned.current) return
        panned.current = false
        e.stopPropagation()
      }}
      role="group"
      aria-label={label}
    >
      {under}
      {/* Moved as one finished picture; only a zoom draws it again. */}
      <div className="pt-pan" style={{ transform: `translate(${view.x}px, ${view.y}px)` }}>
        <div className="pt-world" style={{ transform: `scale(${view.z})`, '--grow': Math.min(1.6, Math.max(1, view.z ** -0.6)) } as CSSProperties}>
          {children}
        </div>
      </div>
      <div className="pt-tools" data-solid>
        {tools}
        <span className="pt-zoom" role="group" aria-label="Zoom">
          <button type="button" onClick={() => zoomTo(view.z - 0.1)} disabled={view.z <= 0.25} aria-label="Zoom out">
            −
          </button>
          <span className="pt-mono">{Math.round(view.z * 100)}%</span>
          <button type="button" onClick={() => zoomTo(view.z + 0.1)} disabled={view.z >= 2} aria-label="Zoom in">
            +
          </button>
          <button type="button" onClick={() => onView(HOME)}>
            Fit
          </button>
        </span>
      </div>
    </div>
  )
}

// Topo drift: the shared canvas under the Map and Workspaces. Drag empty ground to pan, Ctrl or Cmd with the wheel,
// + and - to zoom (25% to 200%), Ctrl or Cmd 0 to fit. Things on it move by their header (useMove).

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { HOME, appZoom, track, type View } from '../../kit/drag'

const clampZ = (z: number) => Math.max(0.25, Math.min(2, Math.round(z * 100) / 100))

export function Board({ view, onView, children, label }: { view: View; onView: (v: View) => void; children: ReactNode; label: string }) {
  const el = useRef<HTMLDivElement>(null)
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
      const k = appZoom(el.current)
      const cx = (px ?? (r ? r.width / 2 : 0)) / k
      const cy = (py ?? (r ? r.height / 2 : 0)) / k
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
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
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
    if (e.button !== 0 || (e.target as Element).closest('[data-solid]')) return
    const from = { px: e.clientX, py: e.clientY, ...at.current }
    const k = appZoom(el.current)
    setPanning(true)
    track(
      (m) => onView({ z: from.z, x: from.x + (m.clientX - from.px) / k, y: from.y + (m.clientY - from.py) / k }),
      () => setPanning(false),
    )
  }

  return (
    <div className={`td-board${panning ? ' is-panning' : ''}`} ref={el} onPointerDown={onDown} role="group" aria-label={label}>
      <div className="td-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        {children}
      </div>
      <div className="td-zoom" data-solid role="group" aria-label="Zoom">
        <button type="button" onClick={() => zoomTo(view.z - 0.1)} disabled={view.z <= 0.25} aria-label="Zoom out">
          −
        </button>
        <span className="td-mono">{Math.round(view.z * 100)}%</span>
        <button type="button" onClick={() => zoomTo(view.z + 0.1)} disabled={view.z >= 2} aria-label="Zoom in">
          +
        </button>
        <button type="button" onClick={() => onView(HOME)}>
          Fit
        </button>
      </div>
    </div>
  )
}

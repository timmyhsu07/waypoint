// Contour: the shared canvas for the Map and the Workspaces board. Drag empty space to pan, - and + (or Ctrl or
// Cmd with + - 0, or Ctrl-wheel) to zoom from 25% to 200%, FIT to come back. Items move by their header.

import { useEffect, useRef, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import type { View } from './xstate'

export const Z_MIN = 0.25
export const Z_MAX = 2
export const clampZ = (z: number) => Math.max(Z_MIN, Math.min(Z_MAX, Math.round(z * 100) / 100))

/** Start dragging from a pointer down: `onDelta` gets the movement in canvas pixels. Returns through `onEnd` whether it moved. */
export function startDrag(e: RPointerEvent, scale: number, onDelta: (dx: number, dy: number) => void, onEnd?: (moved: boolean) => void) {
  if (e.button !== 0) return
  e.preventDefault()
  e.stopPropagation()
  let lx = e.clientX
  let ly = e.clientY
  let total = 0
  const move = (ev: PointerEvent) => {
    const dx = ev.clientX - lx
    const dy = ev.clientY - ly
    lx = ev.clientX
    ly = ev.clientY
    total += Math.abs(dx) + Math.abs(dy)
    onDelta(dx / scale, dy / scale)
  }
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    onEnd?.(total > 4)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}

type Props = {
  view: View
  onView: (v: View) => void
  /** FIT: the view that shows everything; defaults to the plain view. */
  fit?: View | ((w: number, h: number) => View)
  className?: string
  label: string
  keys?: boolean
  children: ReactNode
  style?: CSSProperties
}

export function PanZoom({ view, onView, fit, className, label, keys = true, children, style }: Props) {
  const ref = useRef<HTMLDivElement | null>(null)
  const cur = useRef(view)
  cur.current = view
  const fitRef = useRef(fit)
  fitRef.current = fit
  const zoomBy = (f: number) => onView({ ...cur.current, z: clampZ(cur.current.z * f) })
  const fitView = (): View => {
    const f = fitRef.current
    if (typeof f === 'function') {
      const r = ref.current?.getBoundingClientRect()
      return f(r?.width ?? 800, r?.height ?? 600)
    }
    return f ?? { x: 0, y: 0, z: 1 }
  }
  const doFit = () => onView(fitView())

  useEffect(() => {
    if (!keys) return
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey) return // Cmd zooms the whole page
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (!ref.current || !ref.current.offsetParent) return
      if (e.key === '+' || e.key === '=') {
        e.preventDefault()
        onView({ ...cur.current, z: clampZ(cur.current.z * 1.25) })
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault()
        onView({ ...cur.current, z: clampZ(cur.current.z / 1.25) })
      } else if (e.key === '0') {
        e.preventDefault()
        onView(fitView())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys, onView])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      onView({ ...cur.current, z: clampZ(cur.current.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)) })
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [onView])

  const onDown = (e: RPointerEvent) => {
    const t = e.target as HTMLElement
    if (t.closest('[data-nopan]')) return
    startDrag(e, 1, (dx, dy) => onView({ ...cur.current, x: cur.current.x + dx, y: cur.current.y + dy }))
  }

  return (
    <div ref={ref} className={`ct-zoomwrap ${className ?? ''}`} style={style} role="group" aria-label={label} onPointerDown={onDown}>
      <div className="ct-zoomlayer" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        {children}
      </div>
      <div className="ct-zoomctl" data-nopan role="group" aria-label="Canvas zoom">
        <button type="button" className="ct-btn is-small" onClick={() => zoomBy(1 / 1.25)} aria-label="Zoom out" disabled={view.z <= Z_MIN}>
          −
        </button>
        <span className="ct-num" aria-live="polite">
          {Math.round(view.z * 100)}%
        </span>
        <button type="button" className="ct-btn is-small" onClick={() => zoomBy(1.25)} aria-label="Zoom in" disabled={view.z >= Z_MAX}>
          +
        </button>
        <button type="button" className="ct-btn is-small" onClick={doFit}>
          Fit
        </button>
      </div>
    </div>
  )
}

// Abstract, white on black: a pan and zoom canvas for the Map and the Workspaces board, plus the drag helper
// boxes and cards use. Zoom runs 25% to 200%; Fit centers the whole board; the view is kept per board.

import { createContext, useCallback, useContext, useEffect, useRef, type PointerEvent as RPE, type ReactNode } from 'react'
import { useLocal, type CanvasView } from './store'

export const MIN_Z = 25
export const MAX_Z = 200
const ZoomContext = createContext(100)
export const useZoom = () => useContext(ZoomContext)
export const clampZoom = (z: number) => Math.max(MIN_Z, Math.min(MAX_Z, Math.round(z)))

type DragState = { sx: number; sy: number; x: number; y: number; k: number; moved: boolean }
const states = new WeakMap<Element, DragState>()
let lastMoved = false
/** True when the pointer that just ended moved far enough to count as a drag, not a click. */
export const wasDragged = () => lastMoved

/** Pointer handlers that move something by its handle; `z` is the canvas zoom in percent. */
export function dragProps(start: () => { x: number; y: number }, apply: (x: number, y: number) => void, z: number) {
  return {
    onPointerDown(e: RPE<HTMLElement>) {
      if (e.button !== 0) return
      const el = e.currentTarget
      el.setPointerCapture(e.pointerId)
      const k = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1
      const p = start()
      lastMoved = false
      states.set(el, { sx: e.clientX, sy: e.clientY, x: p.x, y: p.y, k: k || 1, moved: false })
      e.stopPropagation()
    },
    onPointerMove(e: RPE<HTMLElement>) {
      const st = states.get(e.currentTarget)
      if (!st) return
      const dx = (e.clientX - st.sx) / st.k / (z / 100)
      const dy = (e.clientY - st.sy) / st.k / (z / 100)
      if (Math.abs(dx) + Math.abs(dy) > 3) st.moved = true
      if (st.moved) apply(st.x + dx, st.y + dy)
    },
    onPointerUp(e: RPE<HTMLElement>) {
      const st = states.get(e.currentTarget)
      if (!st) return
      lastMoved = st.moved
      states.delete(e.currentTarget)
    },
  }
}

export function Canvas({ id, extent, label, children }: { id: string; extent: { w: number; h: number }; label: string; children: ReactNode }) {
  const { s, up, embed } = useLocal()
  const view: CanvasView = s.views[id] ?? { x: 0, y: 0, z: 100 }
  const ref = useRef<HTMLDivElement | null>(null)
  const pan = useRef<{ sx: number; sy: number; x: number; y: number; k: number } | null>(null)

  const set = useCallback(
    (f: (v: CanvasView) => CanvasView) => up((cur) => ({ views: { ...cur.views, [id]: f(cur.views[id] ?? { x: 0, y: 0, z: 100 }) } })),
    [up, id],
  )
  const fit = useCallback(() => {
    const el = ref.current
    if (!el?.clientWidth || !el.clientHeight) return
    const z = clampZoom(Math.floor(Math.min(el.clientWidth / extent.w, el.clientHeight / extent.h) * 100))
    set(() => ({ z, x: (el.clientWidth - (extent.w * z) / 100) / 2, y: (el.clientHeight - (extent.h * z) / 100) / 2 }))
  }, [extent.w, extent.h, set])
  const zoomBy = useCallback((dz: number) => set((v) => ({ ...v, manual: true, z: clampZoom(v.z + dz) })), [set])

  useEffect(() => {
    if (view.manual || !ref.current) return
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(fit)
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [view.manual, fit])

  useEffect(() => {
    if (embed) return
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return
      if (e.key === '+' || e.key === '=') {
        e.preventDefault()
        zoomBy(25)
      } else if (e.key === '-') {
        e.preventDefault()
        zoomBy(-25)
      } else if (e.key === '0') {
        e.preventDefault()
        fit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [embed, zoomBy, fit])

  const onDown = (e: RPE<HTMLDivElement>) => {
    const t = e.target as HTMLElement
    if (e.button !== 0 || !t.dataset.pan) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const k = e.currentTarget.offsetWidth ? e.currentTarget.getBoundingClientRect().width / e.currentTarget.offsetWidth : 1
    pan.current = { sx: e.clientX, sy: e.clientY, x: view.x, y: view.y, k: k || 1 }
  }
  const onMove = (e: RPE<HTMLDivElement>) => {
    const p = pan.current
    if (!p) return
    set((v) => ({ ...v, manual: true, x: p.x + (e.clientX - p.sx) / p.k, y: p.y + (e.clientY - p.sy) / p.k }))
  }

  return (
    <div
      ref={ref}
      className="ad-canvas"
      data-pan="1"
      role="group"
      aria-label={label}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={() => (pan.current = null)}
      onWheel={(e) => {
        if (e.ctrlKey) zoomBy(e.deltaY < 0 ? 10 : -10)
      }}
    >
      <div
        className="ad-world"
        data-pan="1"
        style={{ width: extent.w, height: extent.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z / 100})` }}
      >
        <ZoomContext.Provider value={view.z}>{children}</ZoomContext.Provider>
      </div>
      <div className="ad-canvas-tools" role="group" aria-label={`${label} zoom`}>
        <button type="button" className="ad-btn" onClick={() => zoomBy(-25)} aria-label="Zoom out" disabled={view.z <= MIN_Z}>
          −
        </button>
        <output className="ad-num">{view.z}%</output>
        <button type="button" className="ad-btn" onClick={() => zoomBy(25)} aria-label="Zoom in" disabled={view.z >= MAX_Z}>
          +
        </button>
        <button type="button" className="ad-btn" onClick={fit}>
          Fit
        </button>
      </div>
    </div>
  )
}

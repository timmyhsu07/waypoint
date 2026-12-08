// V7-F3: pan and zoom state for a canvas viewport. Wire-up to pages comes later.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { STEP, fitView, keyAction, layoutScale, revealView, sameView, zoomAt, zoomBy, type Rect, type View } from './view'

/** Capture the pointer and report canvas deltas (pointer delta / zoom) on every move. */
export function dragInCanvas(
  e: ReactPointerEvent<Element>,
  zoom: number,
  onMove: (dx: number, dy: number) => void,
  onEnd: (dx: number, dy: number) => void,
): void {
  const el = e.currentTarget
  // The handle sits inside the zoomed layer, so its own on-screen/layout ratio is already canvas zoom x app zoom.
  const k = (el as HTMLElement).offsetWidth ? layoutScale(el as HTMLElement) : zoom
  const id = e.pointerId
  const sx = e.clientX
  const sy = e.clientY
  el.setPointerCapture?.(id)
  const delta = (ev: PointerEvent) => ({ dx: (ev.clientX - sx) / k, dy: (ev.clientY - sy) / k })
  const move = (ev: PointerEvent) => {
    const d = delta(ev)
    onMove(d.dx, d.dy)
  }
  const up = (ev: PointerEvent) => {
    el.removeEventListener('pointermove', move as EventListener)
    el.removeEventListener('pointerup', up as EventListener)
    el.removeEventListener('pointercancel', up as EventListener)
    el.releasePointerCapture?.(id)
    const d = delta(ev)
    onEnd(d.dx, d.dy)
  }
  el.addEventListener('pointermove', move as EventListener)
  el.addEventListener('pointerup', up as EventListener)
  el.addEventListener('pointercancel', up as EventListener)
}

/** Whether an element between the wheel's target and the viewport can still scroll the way the wheel turns. */
function innerScrolls(e: WheelEvent, root: HTMLElement): boolean {
  for (let n = e.target as HTMLElement | null; n && n !== root; n = n.parentElement) {
    const st = getComputedStyle(n)
    if (e.deltaY !== 0 && /(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight) {
      if (e.deltaY < 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1) return true
    }
    if (e.deltaX !== 0 && /(auto|scroll)/.test(st.overflowX) && n.scrollWidth > n.clientWidth) {
      if (e.deltaX < 0 ? n.scrollLeft > 0 : n.scrollLeft + n.clientWidth < n.scrollWidth - 1) return true
    }
  }
  return false
}

export function useCanvas({ content }: { content: Rect | null }) {
  const [viewportEl, viewportRef] = useState<HTMLDivElement | null>(null)
  const elRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    elRef.current = viewportEl
  }, [viewportEl])
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 })
  const [fitMode, setFitMode] = useState(true)
  const fitRef = useRef(true)
  const viewRef = useRef(view)
  const contentRef = useRef(content)
  useEffect(() => {
    viewRef.current = view
    contentRef.current = content
  })

  const size = () => {
    const el = elRef.current
    const r = el?.getBoundingClientRect()
    const s = el ? layoutScale(el) : 1
    return { w: (r?.width ?? 0) / s, h: (r?.height ?? 0) / s }
  }
  const leaveFit = () => {
    fitRef.current = false
    setFitMode(false)
  }
  const apply = (v: View) => {
    if (sameView(viewRef.current, v)) return
    viewRef.current = v
    setView(v)
  }

  const fit = useCallback(() => {
    fitRef.current = true
    setFitMode(true)
    apply(fitView(contentRef.current, size()))
  }, [])

  // Fit when content first arrives or changes, and on every viewport resize, while in fit mode.
  const cx = content?.x
  const cy = content?.y
  const cw = content?.w
  const ch = content?.h
  useEffect(() => {
    if (fitRef.current) fit()
  }, [cx, cy, cw, ch, viewportEl, fit])
  useEffect(() => {
    const el = viewportEl
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      if (fitRef.current) fit()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [fit, viewportEl])

  const zoomIn = useCallback(() => {
    leaveFit()
    apply(zoomBy(viewRef.current, STEP, size()))
  }, [])
  const zoomOut = useCallback(() => {
    leaveFit()
    apply(zoomBy(viewRef.current, 1 / STEP, size()))
  }, [])

  /** Pan the least amount that brings a canvas rect fully into view; no change when it already is. */
  const reveal = useCallback((rect: Rect) => {
    if (fitRef.current) return
    apply(revealView(viewRef.current, rect, size()))
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const t = e.target as HTMLElement | null
      if (t && (/^(input|textarea|select)$/i.test(t.tagName) || t.isContentEditable)) return
      const a = keyAction(e)
      if (!a) return
      e.preventDefault()
      if (a === 'in') zoomIn()
      else if (a === 'out') zoomOut()
      else fit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zoomIn, zoomOut, fit])

  useEffect(() => {
    const el = viewportEl
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && innerScrolls(e, el)) return
      e.preventDefault()
      leaveFit()
      const v = viewRef.current
      const s = layoutScale(el)
      if (e.ctrlKey) {
        const r = el.getBoundingClientRect()
        apply(zoomAt(v, v.zoom * Math.exp(-e.deltaY * 0.01), { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s }))
      } else {
        apply({ ...v, x: v.x - e.deltaX / s, y: v.y - e.deltaY / s })
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [viewportEl])

  const onPointerDown = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    const start = viewRef.current
    const pan = (dx: number, dy: number) => {
      if (dx === 0 && dy === 0) return
      leaveFit()
      apply({ ...start, x: start.x + dx, y: start.y + dy })
    }
    dragInCanvas(e, 1, pan, pan)
  }, [])

  const layerStyle: CSSProperties = {
    transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
    transformOrigin: '0 0',
  }
  return { view, viewportRef, reveal, layerStyle, zoomIn, zoomOut, fit, onPointerDown, percent: Math.round(view.zoom * 100), fitMode }
}

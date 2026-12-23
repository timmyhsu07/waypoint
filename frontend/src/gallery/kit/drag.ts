// Gallery kit: dragging, for the board and the things on it.

import { useRef, useState, type PointerEvent as RPointerEvent } from 'react'

export type View = { x: number; y: number; z: number }
export const HOME: View = { x: 0, y: 0, z: 1 }

/** The whole app's zoom at an element (Control › Zoom): pointer px to page px. */
export const appZoom = (el: Element | null): number => (el as (Element & { currentCSSZoom?: number }) | null)?.currentCSSZoom ?? 1

/** Follows a pointer until it lifts. */
export function track(move: (e: PointerEvent) => void, end: (e: PointerEvent) => void) {
  const stop = (e: PointerEvent) => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
    end(e)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
}

/** Drag by a header: `delta` is the live offset in board px; a press that barely moves stays a click. */
export function useMove(zoom: number, onDrop: (dx: number, dy: number) => void) {
  const [delta, setDelta] = useState<{ x: number; y: number } | null>(null)
  const moved = useRef(false)
  const onPointerDown = (e: RPointerEvent) => {
    if (e.button !== 0) return
    const x0 = e.clientX
    const y0 = e.clientY
    const k = zoom * appZoom(e.currentTarget)
    moved.current = false
    track(
      (m) => {
        const x = (m.clientX - x0) / k
        const y = (m.clientY - y0) / k
        if (!moved.current && Math.hypot(x, y) < 5) return
        moved.current = true
        setDelta({ x, y })
      },
      (m) => {
        setDelta(null)
        if (moved.current) onDrop((m.clientX - x0) / k, (m.clientY - y0) / k)
      },
    )
  }
  /** True for the click that ends a drag. */
  const wasDrag = () => {
    const was = moved.current
    moved.current = false
    return was
  }
  return { delta, onPointerDown, wasDrag }
}

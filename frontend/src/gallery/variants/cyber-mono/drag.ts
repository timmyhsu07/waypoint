// Cyber mono: a board's measured size, and dragging the things on it.

import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { appZoom, track } from '../../kit/drag'

export function useSize(ref: RefObject<HTMLElement | null>, start: { w: number; h: number }) {
  const [size, setSize] = useState(start)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // An element not laid out yet measures 0 by 0: the size before it stands.
    const read = () => (el.clientWidth && el.clientHeight ? setSize({ w: el.clientWidth, h: el.clientHeight }) : undefined)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return size
}

type Live = { id: string; dx: number; dy: number }
/** Dragging an item by its header, in board px; a press that barely moves stays a click. */
export function useItemDrag(zoom: number, onDrop: (d: Live) => void) {
  const [drag, setDrag] = useState<Live | null>(null)
  const moved = useRef(false)
  const down = (id: string) => (e: PointerEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    const { clientX: x0, clientY: y0 } = e
    const k = zoom * appZoom(e.currentTarget)
    moved.current = false
    const at = (m: globalThis.PointerEvent): Live => ({ id, dx: Math.round((m.clientX - x0) / k), dy: Math.round((m.clientY - y0) / k) })
    track(
      (m) => {
        const d = at(m)
        if (!moved.current && Math.hypot(d.dx, d.dy) < 5) return
        moved.current = true
        setDrag(d)
      },
      (m) => {
        setDrag(null)
        if (moved.current) onDrop(at(m))
      },
    )
  }
  /** True for the click that ends a drag. */
  const wasDrag = () => {
    const was = moved.current
    moved.current = false
    return was
  }
  return { drag, down, wasDrag }
}

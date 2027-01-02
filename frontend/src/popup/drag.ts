// 0.22: dragging a window's row to a box. Pointer events, not the browser's own drag and drop: the popup is a panel
// that never activates its app. Whatever carries data-drop="<box>" takes a drop; the page says which is under it.

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointer, type RefObject } from 'react'
import type { BoxId } from './rows'

/** A press that moves less than this is a click. */
export const DRAG_PX = 5

type Point = { x: number; y: number }
export const far = (a: Point, b: Point, px: number) => Math.hypot(b.x - a.x, b.y - a.y) >= px

/** The box under a point, if any. */
export function dropAt(el: Element | null): BoxId | null {
  const to = el?.closest<HTMLElement>('[data-drop]')
  if (!to) return null
  return to.dataset.drop === 'unsorted' ? 'unsorted' : Number(to.dataset.drop)
}

export type Drag = { key: string; over: BoxId | null }

type Opts = {
  /** The popup's own zoom, 1 at 100%: the ghost is inside the zoomed page, the pointer is not. */
  zoom: number
  ghost: RefObject<HTMLElement | null>
  /** Only a window's row can be dragged. */
  can: (key: string) => boolean
  onDrop: (key: string, box: BoxId) => void
  /** The drag is over, dropped or not. */
  onEnd: () => void
}

export function useDrag(opts: Opts) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const now = useRef(opts)
  useEffect(() => {
    now.current = opts
  })
  const at = useRef<Point>({ x: 0, y: 0 })
  const stop = useRef<(() => void) | null>(null)
  /** Whether a window is being dragged, for what runs outside a render. */
  const on = useRef(false)

  const place = useCallback(() => {
    const el = now.current.ghost.current
    if (!el) return
    el.style.left = `${at.current.x / now.current.zoom + 12}px`
    el.style.top = `${at.current.y / now.current.zoom + 10}px`
  }, [])

  const cancel = useCallback(() => {
    if (!on.current) return
    on.current = false
    setDrag(null)
    now.current.onEnd()
  }, [])

  const onPointerDown = useCallback(
    (e: ReactPointer) => {
      if (e.button !== 0 || e.ctrlKey) return
      const row = (e.target as Element).closest<HTMLElement>('[data-k]')
      const key = row?.dataset.k
      if (!key || !now.current.can(key)) return
      stop.current?.()
      // Keep the release even if it is beyond the webview. Hit testing still uses the pointer coordinates.
      row?.setPointerCapture?.(e.pointerId)
      const start = { x: e.clientX, y: e.clientY }
      let began = false
      let over: BoxId | null = null
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return
        at.current = { x: ev.clientX, y: ev.clientY }
        if (!began) {
          if (!far(start, at.current, DRAG_PX)) return
          began = true
          on.current = true
          over = dropAt(document.elementFromPoint(ev.clientX, ev.clientY))
          setDrag({ key, over })
          return
        }
        if (!on.current) return // Esc took it back; the button is still down
        place()
        const next = dropAt(document.elementFromPoint(ev.clientX, ev.clientY))
        if (next === over) return
        over = next
        setDrag({ key, over })
      }
      const up = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return
        // The press ends in a click on the row it began on: not a jump.
        if (began) window.setTimeout(end)
        else end()
        if (!on.current) return
        const box = dropAt(document.elementFromPoint(ev.clientX, ev.clientY))
        if (box !== null) now.current.onDrop(key, box)
        cancel()
      }
      const lost = () => {
        end()
        cancel()
      }
      const click = (ev: MouseEvent) => {
        if (!began) return
        ev.preventDefault()
        ev.stopPropagation()
      }
      const end = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', lost)
        window.removeEventListener('click', click, true)
        if (stop.current === end) stop.current = null
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', lost)
      window.addEventListener('click', click, true)
      stop.current = end
    },
    [cancel, place],
  )

  // The ghost is drawn by the render that began the drag: put it under the pointer before it is painted.
  const key = drag?.key
  useEffect(() => {
    if (key) place()
  }, [key, place])
  useEffect(() => () => stop.current?.(), [])

  return { drag, on, cancel, onPointerDown }
}

// V7-F3: pure math for the shared pan and zoom canvas. screen = canvas * zoom + (x, y).
import type { Rect } from '../workspaces/board'

export type { Rect }
export type View = { x: number; y: number; zoom: number }
type Point = { x: number; y: number }
type Size = { w: number; h: number }

export const ZOOM_MIN = 0.25
export const ZOOM_MAX = 2.0
export const STEP = 1.2

export function clampZoom(z: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z))
}

/** Zoom to `nextZoom` (clamped), keeping the screen point where it is. */
export function zoomAt(view: View, nextZoom: number, point: Point): View {
  const zoom = clampZoom(nextZoom)
  const k = zoom / view.zoom
  return { x: point.x - (point.x - view.x) * k, y: point.y - (point.y - view.y) * k, zoom }
}

/** Zoom by a factor about the viewport centre. */
export function zoomBy(view: View, factor: number, viewport: Size): View {
  return zoomAt(view, view.zoom * factor, { x: viewport.w / 2, y: viewport.h / 2 })
}

export function toCanvas(view: View, p: Point): Point {
  return { x: (p.x - view.x) / view.zoom, y: (p.y - view.y) / view.zoom }
}

/** A pointer delta in screen pixels as a canvas delta. */
export function canvasDelta(dx: number, dy: number, zoom: number): Point {
  return { x: dx / zoom, y: dy / zoom }
}

export function bounds(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null
  const x1 = Math.min(...rects.map((r) => r.x))
  const y1 = Math.min(...rects.map((r) => r.y))
  const x2 = Math.max(...rects.map((r) => r.x + r.w))
  const y2 = Math.max(...rects.map((r) => r.y + r.h))
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
}

/** Centre the content in the viewport; never zoom in past 100%. */
export function fitView(content: Rect | null, viewport: Size, pad = 50): View {
  if (!content || content.w <= 0 || content.h <= 0) return { x: 0, y: 0, zoom: 1 }
  const zx = (viewport.w - 2 * pad) / content.w
  const zy = (viewport.h - 2 * pad) / content.h
  const zoom = Math.min(1, Math.max(ZOOM_MIN, Math.min(zx, zy)))
  return {
    x: (viewport.w - content.w * zoom) / 2 - content.x * zoom,
    y: (viewport.h - content.h * zoom) / 2 - content.y * zoom,
    zoom,
  }
}

/** Pan the least amount so `rect` (canvas px) sits inside the viewport, keeping the zoom. A rect too big stays pinned to its top left. */
export function revealView(view: View, rect: Rect, viewport: Size, pad = 20): View {
  const axis = (pos: number, size: number, offset: number, room: number) => {
    const lo = pos * view.zoom + offset
    const hi = lo + size * view.zoom
    if (lo < pad) return offset + (pad - lo)
    if (hi > room - pad) return Math.max(offset - (hi - (room - pad)), offset + (pad - lo))
    return offset
  }
  return { ...view, x: axis(rect.x, rect.w, view.x, viewport.w), y: axis(rect.y, rect.h, view.y, viewport.h) }
}

/** Ctrl with a key zooms the canvas; Cmd zooms the whole page (prefs.ts). */
export function keyAction(e: { key: string; ctrlKey: boolean }): 'in' | 'out' | 'fit' | null {
  if (!e.ctrlKey) return null
  if (e.key === '=' || e.key === '+') return 'in'
  if (e.key === '-' || e.key === '_') return 'out'
  if (e.key === '0') return 'fit'
  return null
}

/** How much CSS zoom (or any ancestor scale) stretches the element: on-screen width over layout width. */
export function layoutScale(el: { getBoundingClientRect(): { width: number }; offsetWidth: number }): number {
  if (!el.offsetWidth) return 1
  const s = el.getBoundingClientRect().width / el.offsetWidth
  return s > 0 && Number.isFinite(s) ? s : 1
}

export function sameView(a: View, b: View): boolean {
  return a.x === b.x && a.y === b.y && a.zoom === b.zoom
}

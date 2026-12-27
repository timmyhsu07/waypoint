// Cyber code: the canvas under the Map and Workspaces. Drag empty space to pan; Ctrl or Cmd with the wheel, + and - to
// zoom (25% to 200%), 0 to fit. The commands `canvas +`, `canvas -` and `canvas fit` reach it through ctx.board.

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { HOME, track, type View } from '../../kit/drag'
import { useSmall } from '../../kit/useSmall'
import type { Ctx } from './ctx'
import { Cmd } from './parts'

const clampZ = (z: number) => Math.max(0.25, Math.min(2, Math.round(z * 100) / 100))

export function Board({ ctx, view, onView, label, className, style, children, over, ground, grow, flows }: { ctx: Ctx; view: View; onView: (v: View) => void; label: string; className: string; style?: CSSProperties; children: ReactNode; over?: ReactNode; /** A picture behind everything on the board. */ ground?: ReactNode; /** On a page with room to spare (zoomed out, a big window) the board fills it: larger than life, and centered. */ grow?: boolean; /** On a small screen its boxes stand under each other at full size and the page scrolls (pages.css). */ flows?: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const [panning, setPanning] = useState(false)
  const at = useRef({ view, onView })
  const small = useSmall() && !!flows
  useEffect(() => {
    at.current = { view, onView }
  })

  /** Zooms about a point of the board (its middle by default), so what is there stays there. */
  const zoomTo = useCallback((z: number, px?: number, py?: number) => {
    const v = at.current.view
    const r = el.current?.getBoundingClientRect()
    const cx = px ?? (r ? r.width / 2 : 0)
    const cy = py ?? (r ? r.height / 2 : 0)
    const next = clampZ(z)
    at.current.onView({ z: next, x: cx - ((cx - v.x) * next) / v.z, y: cy - ((cy - v.y) * next) / v.z })
  }, [])
  /** Everything on the board in view; larger than life only when it may grow. */
  const fit = useCallback(() => {
    const kids = [...(world.current?.children ?? [])].filter((x): x is HTMLElement => x instanceof HTMLElement)
    const box = el.current
    if (small || !box || !kids.length) return at.current.onView(HOME)
    const x0 = Math.min(0, ...kids.map((x) => x.offsetLeft))
    const y0 = Math.min(0, ...kids.map((x) => x.offsetTop))
    const w = Math.max(...kids.map((x) => x.offsetLeft + x.offsetWidth)) - x0
    const h = Math.max(...kids.map((x) => x.offsetTop + x.offsetHeight)) - y0
    const z = Math.max(0.25, Math.min(grow ? 1.2 : 1, Math.floor(Math.min((box.clientWidth + 2) / w, (box.clientHeight + 2) / h) * 100) / 100))
    const spare = (room: number, used: number) => (grow ? Math.max(0, Math.round((room - used * z) / 2)) : 0)
    at.current.onView({ z, x: spare(box.clientWidth, w) - x0 * z, y: spare(box.clientHeight, h) - y0 * z })
  }, [grow, small])

  // Back to full size when the boxes go into one column, and to the whole board when they leave it.
  const was = useRef(false)
  useEffect(() => {
    if (small || was.current) fit()
    was.current = small
  }, [small, fit])

  // A smaller window, or the app zoomed in: what no longer fits is brought back into view.
  useEffect(() => {
    const box = el.current
    if (!box || small) return
    let was = 0
    const ro = new ResizeObserver(() => {
      const size = box.clientWidth * 10000 + box.clientHeight
      const inner = world.current
      const tight = !!inner && (inner.offsetWidth > box.clientWidth + 2 || inner.offsetHeight > box.clientHeight + 2)
      const { view: v } = at.current
      const fresh = !!grow && v.z === 1 && !v.x && !v.y
      if (size !== was && (was || tight || fresh)) fit()
      was = size
    })
    ro.observe(box)
    return () => ro.disconnect()
  }, [fit, grow, small])

  const { board } = ctx
  useEffect(() => {
    board.set({ zoom: (by) => zoomTo(at.current.view.z + by), fit })
    return () => board.set(null)
  }, [board, zoomTo, fit])

  useEffect(() => {
    const node = el.current
    if (!node) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const r = node.getBoundingClientRect()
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
    node.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    return () => {
      node.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
    }
  }, [zoomTo, fit])

  const onDown = (e: RPointerEvent) => {
    if (small || e.button !== 0 || (e.target as Element).closest('[data-solid]')) return
    const from = { px: e.clientX, py: e.clientY, ...view }
    setPanning(true)
    track(
      (m) => onView({ z: from.z, x: from.x + m.clientX - from.px, y: from.y + m.clientY - from.py }),
      () => setPanning(false),
    )
  }
  return (
    <div className={`cc-board ${className}`} data-flow={small || undefined} data-panning={panning || undefined} ref={el} style={style} onPointerDown={onDown} role="group" aria-label={label}>
      {ground}
      <div className="cc-world" ref={world} style={small ? { zoom: view.z } : { transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        {children}
      </div>
      {over}
    </div>
  )
}

/** The canvas's zoom, kept in the header so it never lies over a box. */
export function CanvasZoom({ ctx, view }: { ctx: Ctx; view: View }) {
  return (
    <div className="cc-zoom" role="group" aria-label="Canvas zoom">
      <Cmd ctx={ctx} cmd="canvas -" text="−" label="Zoom out" disabled={view.z <= 0.25} />
      <span>{Math.round(view.z * 100)}%</span>
      <Cmd ctx={ctx} cmd="canvas +" text="+" label="Zoom in" disabled={view.z >= 2} />
      <Cmd ctx={ctx} cmd="canvas fit" text="fit" />
    </div>
  )
}

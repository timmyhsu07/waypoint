// Topo expedition: the land itself. Contours are SVG paths in world units with hairline strokes, memoised on the
// field, so moving the camera only changes one transform and typing never redraws them.

import { memo, useEffect, useRef, type ReactNode } from 'react'
import type { Cam, Size } from './camera'
import type { Contours } from './terrain'

export const ContourLines = memo(function ContourLines({ c }: { c: Contours }) {
  return (
    <g>
      <path className="tx-grid" d={c.grid} vectorEffect="non-scaling-stroke" />
      {c.levels.map((l) => (
        <path key={l.level} className={l.index ? 'tx-cl tx-cl-index' : 'tx-cl'} d={l.d} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  )
})

type Props = {
  size: Size
  cam: Cam
  contours: Contours
  world: ReactNode
  overlay: ReactNode
  onPan: (dx: number, dy: number) => void
  onZoomAt: (factor: number, sx: number, sy: number) => void
  onPanStart: () => void
}

export function Land({ size, cam, contours, world, overlay, onPan, onZoomAt, onPanStart }: Props) {
  const el = useRef<HTMLDivElement | null>(null)
  const drag = useRef<{ x: number; y: number; id: number } | null>(null)
  const zoomAt = useRef(onZoomAt)
  useEffect(() => {
    zoomAt.current = onZoomAt
  }, [onZoomAt])

  // Wheel zoom needs a non-passive listener to keep the page from scrolling.
  useEffect(() => {
    const node = el.current
    if (!node) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = node.getBoundingClientRect()
      zoomAt.current(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top)
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [])

  const tx = size.w / 2 - cam.x * cam.z
  const ty = size.h / 2 - cam.y * cam.z
  return (
    <div
      className="tx-land"
      ref={el}
      onScroll={(e) => {
        // Focus can scroll a clipped box; the camera owns position.
        e.currentTarget.scrollTop = 0
        e.currentTarget.scrollLeft = 0
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button, a, input, textarea, .tx-panel')) return
        drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
        e.currentTarget.setPointerCapture(e.pointerId)
        e.currentTarget.classList.add('is-dragging')
        onPanStart()
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        onPan(e.clientX - d.x, e.clientY - d.y)
        drag.current = { ...d, x: e.clientX, y: e.clientY }
      }}
      onPointerUp={(e) => {
        drag.current = null
        e.currentTarget.classList.remove('is-dragging')
      }}
      onPointerCancel={(e) => {
        drag.current = null
        e.currentTarget.classList.remove('is-dragging')
      }}
    >
      <svg className="tx-world" width={size.w} height={size.h} aria-hidden="true">
        <g transform={`translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${cam.z.toFixed(4)})`}>
          <ContourLines c={contours} />
          {world}
        </g>
      </svg>
      <div className="tx-overlay">{overlay}</div>
    </div>
  )
}

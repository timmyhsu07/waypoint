// Cybersigil: the frame, divider and wordmark components. A frame measures its own box and draws the cached
// sigil geometry in an SVG that overflows it by MARGIN; hover, focus inside or `active` draws a bright hairline
// on over the resting one (stroke-dashoffset, CSS only, off under reduced motion).

import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { DensityContext } from './density'
import { MARGIN, dividerThorns, frameGeometry, wordmarkThorns } from './sigil'

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState<[number, number] | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => {
      const w = Math.round(el.offsetWidth)
      const h = Math.round(el.offsetHeight)
      setSize((p) => (p && p[0] === w && p[1] === h ? p : [w, h]))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

type FrameProps = {
  children: ReactNode
  className?: string
  /** Drawn bright, as if hovered. */
  active?: boolean
  /** The one accent use on this screen. */
  accent?: boolean
  head?: boolean
  label?: string
  labelledBy?: string
}

export function Frame({ children, className, active, accent, head = true, label, labelledBy }: FrameProps) {
  const density = useContext(DensityContext)
  const [ref, size] = useSize<HTMLElement>()
  const g = size && size[0] > 0 ? frameGeometry(size[0], size[1], density, head) : null
  return (
    <section
      ref={ref}
      className={`cs-frame${className ? ` ${className}` : ''}`}
      data-active={active || undefined}
      data-accent={accent || undefined}
      aria-label={label}
      aria-labelledby={labelledBy}
    >
      {g && (
        <svg className="cs-sig" width={g.w} height={g.h} style={{ left: -MARGIN, top: -MARGIN }} aria-hidden="true">
          <path d={g.outline} className="cs-sig-rest" />
          <path d={g.outline} className="cs-sig-draw" pathLength={1} />
          <path d={g.thorns} className="cs-sig-thorn" />
        </svg>
      )}
      {children}
    </section>
  )
}

/** A hairline with a barb cluster at its middle. */
export function Divider() {
  const [ref, size] = useSize<HTMLDivElement>()
  return (
    <div ref={ref} className="cs-divider" aria-hidden="true">
      {size && (
        <svg width={size[0]} height={16}>
          <line x1={0} x2={size[0]} y1={8} y2={8} className="cs-div-line" />
          <path d={dividerThorns(size[0] / 2, 8)} className="cs-sig-thorn" />
        </svg>
      )}
    </div>
  )
}

const WM_W = 236
const WM_H = 40

export function Wordmark() {
  return (
    <div className="cs-wordmark" style={{ width: WM_W, height: WM_H }}>
      <svg width={WM_W} height={WM_H} aria-hidden="true">
        <defs>
          <linearGradient id="cs-chrome" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#E8E8EE" />
            <stop offset="1" stopColor="#7A7A86" />
          </linearGradient>
        </defs>
        <path d={wordmarkThorns(WM_W, WM_H, 118)} fill="url(#cs-chrome)" />
      </svg>
      <span className="cs-word">Waypoint</span>
    </div>
  )
}

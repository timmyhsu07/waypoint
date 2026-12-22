// Sigil brutalism: the two sigil frames. Sigil sits inside a focal block, measures it and draws a thorned
// hairline in the block's ground colored border, so the yellow block reads as set inside a frame. The bright
// hairline draws on when `pulse` changes (the block's data changed) and on hover or focus inside (CSS only;
// off under reduced motion). Geometry is cached per size and density in sigil.ts.

import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { DensityContext } from './density'
import { MARGIN, frameGeometry, wordmarkThorns } from './sigil'

/** The focal block's ground colored border (CSS --sb-well); the hairline sits MARGIN in from its edge. */
const WELL = 28

export function Sigil({ pulse }: { pulse: string }) {
  const density = useContext(DensityContext)
  const ref = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState<[number, number] | null>(null)
  useLayoutEffect(() => {
    const host = ref.current?.parentElement
    if (!host) return
    const read = () => {
      const w = Math.round(host.offsetWidth)
      const h = Math.round(host.offsetHeight)
      setSize((p) => (p && p[0] === w && p[1] === h ? p : [w, h]))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(host)
    return () => ro.disconnect()
  }, [])
  const g = size && size[0] > 2 * WELL ? frameGeometry(size[0] - 2 * MARGIN, size[1] - 2 * MARGIN, density, true) : null
  return (
    <svg
      ref={ref}
      className="sb-sig"
      width={size?.[0] ?? 0}
      height={size?.[1] ?? 0}
      style={{ left: -WELL, top: -WELL }}
      aria-hidden="true"
    >
      {g && (
        <>
          <path d={g.outline} className="sb-sig-rest" />
          <path key={pulse} d={g.outline} className="sb-sig-draw" pathLength={1} />
          <path d={g.thorns} className="sb-sig-thorn" />
        </>
      )}
    </svg>
  )
}

const WM_W = 222
const WM_H = 46

export function Wordmark() {
  return (
    <div className="sb-word" style={{ width: WM_W }}>
      <svg width={WM_W} height={WM_H} aria-hidden="true">
        <path d={wordmarkThorns(WM_W, WM_H, 128)} className="sb-sig-thorn" />
      </svg>
      <span className="sb-display">Waypoint</span>
    </div>
  )
}

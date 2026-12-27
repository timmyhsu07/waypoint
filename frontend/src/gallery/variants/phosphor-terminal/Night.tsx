// Wireframe terminal: the night city on the pages beside the Map. A view of it fills what is left of a column; its far
// skyline stands behind the foot of every page. Control's "Neon city" shows them, "Rain" the rain, "Motion" moves them.

import { useContext, useMemo } from 'react'
import { Moving } from '../../kit/Moving'
import type { Draw } from '../../kit/motion'
import { City, drawCity, drawTraffic, layout, type Ink } from './nightview'

function view(names: string[], seed: number, rain: boolean, far: boolean): Draw {
  let kept: { key: string; still: HTMLCanvasElement; scene: ReturnType<typeof layout> } | null = null
  return (g, w, h, t, _ink, of) => {
    // A sliver of city says nothing.
    if (h < 34 || (!far && h < 58)) return
    const ink: Ink = { bg: of('--bg'), line: of('--line'), lit: of('--mark'), core: of('--core'), neon: [of('--neon-0'), of('--neon-1'), of('--neon-2')] }
    const k = g.canvas.width / w
    const key = `${w} ${h} ${k} ${Object.values(ink)}`
    if (kept?.key !== key) {
      const still = document.createElement('canvas')
      still.width = g.canvas.width
      still.height = g.canvas.height
      const s = still.getContext('2d')
      if (!s) return
      s.scale(k, k)
      const scene = layout(w, h, names, seed, far)
      drawCity(s, w, h, scene, ink)
      kept = { key, still, scene }
    }
    g.drawImage(kept.still, 0, 0, w, h)
    if (!far) drawTraffic(g, w, h, kept.scene, ink, t, rain)
  }
}

/** A window on the city in the spare room of a column; gone when there is none. */
export function NightView({ seed = 1, className = '' }: { seed?: number; className?: string }) {
  const { on, rain, names } = useContext(City)
  const list = names.join(' ')
  const draw = useMemo(() => view(list ? list.split(' ') : [], seed, rain, false), [list, seed, rain])
  if (!on) return null
  return (
    <div className={`pt-night ${className}`} aria-hidden>
      <Moving draw={draw} ms={110} font="700 14px 'Share Tech Mono'" />
    </div>
  )
}

/** The skyline behind the day strip's events. */
export function StripCity() {
  const { on } = useContext(City)
  const draw = useMemo(() => view([], 11, false, true), [])
  return on ? <Moving className="pt-stripcity" draw={draw} ms={60000} /> : null
}

/** The skyline far behind the foot of a page, standing on the double line. */
export function FarCity({ seed }: { seed: number }) {
  const draw = useMemo(() => view([], seed, false, true), [seed])
  return <Moving className="pt-farcity" draw={draw} ms={60000} />
}

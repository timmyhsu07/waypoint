// Wireframe terminal: the skyline of the night city, behind the day strip and behind the foot of every page. Control's
// "Neon city" shows the first; the second is always there.

import { useContext, useMemo } from 'react'
import { Moving } from '../../kit/Moving'
import type { Draw } from '../../kit/motion'
import { backCity } from './elevation'
import { City, drawCity, layout } from './nightview'

const skyline = (seed: number): Draw => (g, w, h, _t, _ink, of) => {
  // A sliver of city says nothing.
  if (h < 34) return
  drawCity(g, w, h, layout(w, h, seed), { bg: of('--bg'), line: of('--line'), lit: of('--mark'), core: of('--core'), neon: [of('--neon-0'), of('--neon-1'), of('--neon-2')] })
}

/** The skyline behind the day strip's events. */
export function StripCity() {
  const { on } = useContext(City)
  const draw = useMemo(() => backCity(11), [])
  return on ? <Moving className="pt-stripcity" draw={draw} ms={60000} /> : null
}

/** The skyline far behind the foot of a page, standing on the double line. */
export function FarCity({ seed }: { seed: number }) {
  const draw = useMemo(() => skyline(seed), [seed])
  return <Moving className="pt-farcity" draw={draw} ms={60000} />
}

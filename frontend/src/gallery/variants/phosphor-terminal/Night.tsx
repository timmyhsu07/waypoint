// Wireframe terminal: the skyline of the night city, behind the day strip and behind the foot of every page. Control's
// "Neon city" shows both.

import { useContext, useMemo } from 'react'
import { Moving } from '../../kit/Moving'
import { backCity, footCity } from './elevation'
import { City } from './nightview'

/** The skyline behind the day strip's events. */
export function StripCity() {
  const { on } = useContext(City)
  const draw = useMemo(() => backCity(11), [])
  return on ? <Moving className="pt-stripcity" draw={draw} ms={60000} /> : null
}

/** The skyline far behind the foot of a page, standing on the double line. */
export function FarCity({ seed }: { seed: number }) {
  const draw = useMemo(() => footCity(seed), [seed])
  return <Moving className="pt-farcity" draw={draw} ms={60000} />
}

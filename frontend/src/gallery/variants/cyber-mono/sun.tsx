// Cyber mono: the HUD's sun in one ink and ordered dither. It sinks toward the horizon as the day passes, and its light
// moves: the slits sink, the halo breathes, the water ripples.

import { useMemo } from 'react'
import { Moving } from '../../kit/Moving'
import { plot, type Draw } from '../../kit/motion'
import { SUN, sunPixel } from './helpers'

export function Sun({ gone }: { gone: number }) {
  const draw = useMemo<Draw>(() => {
    return (g, w, h, t, ink) => {
      // The picture is 90 x 62; the canvas is as near to that as its box allows.
      const left = Math.floor((w - SUN.cols) / 2)
      plot(g, w, h, ink, (x, y) => (y === SUN.horizon || (x >= left && x < left + SUN.cols)) && sunPixel(x - left, y, gone, t))
    }
  }, [gone])
  return <Moving className="cm-sun" draw={draw} cell={3} ms={160} label={`${Math.round(gone * 100)}% of the day gone`} />
}

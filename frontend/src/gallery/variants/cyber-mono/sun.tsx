// Cyber mono: the HUD's sun in ordered dither: gold at the top, then its low light, over water. It sinks toward the horizon as the day passes, and its light
// moves: the slits sink, the halo breathes, the water ripples.

import { useMemo } from 'react'
import { Moving } from '../../kit/Moving'
import { plotInks, type Draw } from '../../kit/motion'
import { artInks, SUN, sunPixel } from './helpers'

export function Sun({ gone }: { gone: number }) {
  const draw = useMemo<Draw>(() => {
    return (g, w, h, t, _ink, of) => {
      // The picture is 90 x 62; the canvas is as near to that as its box allows.
      const left = Math.floor((w - SUN.cols) / 2)
      const [cx, cy] = [SUN.cols / 2, SUN.r + 2 + gone * (SUN.horizon - 1)]
      plotInks(g, w, h, artInks(of), (x, y) => {
        const on = (y === SUN.horizon || (x >= left && x < left + SUN.cols)) && sunPixel(x - left, y, gone, t)
        if (!on) return 0
        if (y >= SUN.horizon) return y === SUN.horizon ? 2 : 4
        if (Math.hypot(x - left + 0.5 - cx, y + 0.5 - cy) > SUN.r) return 3
        return y < cy ? 1 : 2
      })
    }
  }, [gone])
  return <Moving className="cm-sun" draw={draw} cell={3} ms={160} label={`${Math.round(gone * 100)}% of the day gone`} />
}

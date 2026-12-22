// Cyber mono: the HUD's sun in one ink and ordered dither. It sinks toward the horizon as the day passes.
// Drawn once per ink and time into a small canvas that CSS scales up in whole pixels.

import { useEffect, useRef } from 'react'
import { SUN, sunPixel } from './helpers'

export function Sun({ gone, ink }: { gone: number; ink: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, SUN.cols, SUN.rows)
    ctx.fillStyle = ink
    for (let y = 0; y < SUN.rows; y++) for (let x = 0; x < SUN.cols; x++) if (sunPixel(x, y, gone)) ctx.fillRect(x, y, 1, 1)
  }, [gone, ink])
  return <canvas ref={ref} className="cm-sun" width={SUN.cols} height={SUN.rows} role="img" aria-label={`${Math.round(gone * 100)}% of the day gone`} />
}

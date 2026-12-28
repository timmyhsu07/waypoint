// The icon in the corner: a thick plate that turns by itself, in the few hard pixels of an old game (hologram.ts). Drag it to
// spin it. A click still opens Today, as the button around it does.

import { useContext, useEffect, useRef, useState } from 'react'
import { beat, Moves, useCalm, useHidden } from '../../kit/motion'
import { hologram, pixels, step, still, unlinger, type Light } from './hologram'

/** Its side in CSS pixels, and in its own. */
const SIDE = 34
const DOTS = 34

export function Holo() {
  const ref = useRef<HTMLCanvasElement>(null)
  const spin = useRef(still())
  const { on, look } = useContext(Moves)
  const calm = useCalm()
  const hidden = useHidden()
  /** In a hand, or thrown and not yet at rest. */
  const [loose, setLoose] = useState(false)
  const grab = useRef<{ x: number; y: number; at: number; far: number } | null>(null)
  const turns = on && !calm && !hidden

  useEffect(() => {
    const g = ref.current?.getContext('2d', { willReadFrequently: true })
    if (!g || typeof Path2D === 'undefined') return
    let last = performance.now()
    let frame = 0
    const paint = () => {
      const now = performance.now()
      step(spin.current, Math.min(0.12, (now - last) / 1000), turns)
      last = now
      const css = getComputedStyle(g.canvas)
      const of = (n: string, or: string) => css.getPropertyValue(n).trim() || or
      const c: Light = { w: css.color, ring: of('--mark-ring', css.color), bg: of('--bg', '#000') }
      g.clearRect(0, 0, DOTS, DOTS)
      hologram(g, DOTS / 2, DOTS / 2, DOTS * 0.9, spin.current, c)
      pixels(g)
    }
    // In a hand it follows every frame; by itself the shared clock is enough.
    if (loose) {
      const run = () => {
        paint()
        if (!spin.current.held && !spin.current.v) return setLoose(false)
        frame = requestAnimationFrame(run)
      }
      run()
      return () => cancelAnimationFrame(frame)
    }
    paint()
    // The stylesheet can land after the first frame.
    const again = setTimeout(paint, 250)
    const stop = turns ? beat(paint, 100) : () => {}
    return () => (stop(), clearTimeout(again))
  }, [turns, loose, look])

  return (
    <canvas
      ref={ref} className="pt-holo-mark" width={DOTS} height={DOTS} style={{ width: SIDE, height: SIDE }} aria-hidden="true" title="Drag to spin"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture?.(e.pointerId)
        grab.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, far: 0 }
      }}
      onPointerMove={(e) => {
        const [p, s] = [grab.current, spin.current]
        if (!p) return
        const [dx, dy, dt] = [e.clientX - p.x, e.clientY - p.y, Math.max(1, e.timeStamp - p.at) / 1000]
        p.far += Math.abs(dx) + Math.abs(dy)
        if (p.far < 4) return
        s.held = true
        setLoose(true)
        s.yaw += dx * 0.022
        s.pitch = Math.max(-0.9, Math.min(0.9, s.pitch + dy * 0.014))
        s.v = s.v * 0.6 + Math.max(-16, Math.min(16, (dx * 0.022) / dt)) * 0.4
        Object.assign(p, { x: e.clientX, y: e.clientY, at: e.timeStamp })
      }}
      onLostPointerCapture={(e) => {
        const [p, s] = [grab.current, spin.current]
        if (!p) return
        // Held still before it was let go: nothing was thrown.
        if (e.timeStamp - p.at > 90) s.v = 0
        if (s.held) s.a = unlinger(s.yaw)
        s.held = false
        if (p.far < 4) grab.current = null
      }}
      onClick={(e) => {
        // The end of a drag is not a click on the button.
        if (grab.current) {
          e.preventDefault()
          e.stopPropagation()
        }
        grab.current = null
      }}
    />
  )
}

// The icon in the corner as a hologram that turns by itself (hologram.ts). Drag it to spin it: while a hand has it, and until
// it has run out, it is also shown large under the name. A click still opens Today, as the button around it does.

import { useContext, useEffect, useRef, useState } from 'react'
import { beat, Moves, useCalm, useHidden } from '../../kit/motion'
import { hologram, projector, step, still, unlinger, type Light } from './hologram'

/** Sizes a canvas to its box and clears it; null when it has none. */
function sheet(canvas: HTMLCanvasElement | null) {
  const g = canvas?.getContext('2d')
  if (!canvas || !g || !canvas.clientWidth) return null
  const [w, h, k] = [canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1]
  const [cw, ch] = [Math.round(w * k), Math.round(h * k)]
  if (canvas.width !== cw) canvas.width = cw
  if (canvas.height !== ch) canvas.height = ch
  g.setTransform(k, 0, 0, k, 0, 0)
  g.clearRect(0, 0, w, h)
  return { g, w, h }
}

export function Holo() {
  const small = useRef<HTMLCanvasElement>(null)
  const large = useRef<HTMLCanvasElement>(null)
  const spin = useRef(still())
  const { on, look } = useContext(Moves)
  const calm = useCalm()
  const hidden = useHidden()
  const [out, setOut] = useState(false)
  const grab = useRef<{ x: number; y: number; at: number; far: number } | null>(null)
  const turns = on && !calm && !hidden

  useEffect(() => {
    if (typeof Path2D === 'undefined') return
    let last = performance.now()
    let frame = 0
    const paint = () => {
      const now = performance.now()
      const s = spin.current
      step(s, Math.min(0.12, (now - last) / 1000), turns)
      last = now
      const css = small.current && getComputedStyle(small.current)
      if (!css) return
      const of = (n: string, or: string) => css.getPropertyValue(n).trim() || or
      const c: Light = { w: css.color, ring: of('--mark-ring', css.color), bg: of('--bg', '#000'), core: of('--core', '#fff') }
      const a = sheet(small.current)
      if (a) {
        projector(a.g, a.w / 2, a.h - 3.5, a.w * 0.46, a.h * 0.35, c, false)
        hologram(a.g, a.w / 2, a.h * 0.45, a.h * 0.8, s, c, false, now / 1000)
      }
      const b = out ? sheet(large.current) : null
      if (b) {
        projector(b.g, b.w / 2, b.h - 24, b.w * 0.37, 24, c, true)
        hologram(b.g, b.w / 2, b.h * 0.46, b.w * 0.6, s, c, true, now / 1000)
      }
    }
    // In a hand it follows every frame; by itself the shared clock is enough.
    if (out) {
      let quiet = 0
      const run = () => {
        paint()
        const s = spin.current
        quiet = s.held || s.v ? 0 : quiet || performance.now()
        if (quiet && performance.now() - quiet > 900) return setOut(false)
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
  }, [turns, out, look])

  return (
    <span className="pt-holo-mark">
      <canvas
        ref={small} aria-hidden="true" title="Drag to spin"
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
          setOut(true)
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
          if (grab.current) (e.preventDefault(), e.stopPropagation())
          grab.current = null
        }}
      />
      {out && <canvas ref={large} className="pt-holo-large" aria-hidden="true" />}
    </span>
  )
}

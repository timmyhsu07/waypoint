// One moving picture on one canvas (see motion.ts).

import { useContext, useEffect, useRef, type CSSProperties } from 'react'
import { beat, Moves, useCalm, useHidden, type Draw } from './motion'

/** A moving picture that fills its box. Keep `draw` stable (useCallback or useMemo): a new one starts over. `cell` draws
    at one device pixel per `cell` CSS pixels, for pixel art; CSS scales it up. */
export function Moving({ draw, ms = 200, rests, cell, fine = 4, font, className, style, label }: {
  draw: Draw
  ms?: number
  /** Whether nothing moves at a time: such frames are drawn once. */
  rests?: (t: number) => boolean
  cell?: number
  /** The most device pixels a CSS pixel gets: a soft or small picture needs no more, and costs by its size. */
  fine?: number
  /** A web font the frame needs; it is drawn again once that is there. */
  font?: string
  className?: string
  style?: CSSProperties
  label?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { on: moves, look } = useContext(Moves)
  const calm = useCalm()
  const hidden = useHidden()
  useEffect(() => {
    const canvas = ref.current
    // No layout, no picture: a test's document has neither.
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const g = canvas.getContext('2d')
    if (!g) return
    const t0 = performance.now()
    let stop = () => {}
    let rested = false
    let seen = true
    const css = getComputedStyle(canvas)
    // The design's stylesheet can land after the first frame. A color that isn't there yet draws as nothing (an empty one
    // makes a gradient throw, which takes the whole design down), and the frame is drawn again until it is.
    let missing = false
    let tries = 0
    let again: ReturnType<typeof setTimeout> | undefined
    const of = (name: string) => {
      const v = css.getPropertyValue(name).trim()
      if (!v) missing = true
      return v || 'transparent'
    }
    let drawn = ''
    const paint = (t: number) => {
      const [w, h] = [canvas.clientWidth, canvas.clientHeight]
      drawn = `${w} ${h}`
      if (!w || !h) return
      const k = cell ? 1 / cell : Math.min(fine, window.devicePixelRatio || 1)
      const [cw, ch] = [Math.ceil(w * k), Math.ceil(h * k)]
      missing = false
      if (canvas.width !== cw) canvas.width = cw
      if (canvas.height !== ch) canvas.height = ch
      if (cell) {
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.clearRect(0, 0, cw, ch)
        draw(g, cw, ch, t, css.color, of)
      } else {
        g.setTransform(k, 0, 0, k, 0, 0)
        g.clearRect(0, 0, w, h)
        draw(g, w, h, t, css.color, of)
      }
      clearTimeout(again)
      if (missing && tries++ < 100) again = setTimeout(() => paint(now()), 100)
    }
    const on = moves && !calm && !hidden
    const now = () => (on ? (performance.now() - t0) / 1000 : 0)
    const step = () => {
      const t = now()
      const rest = !!rests?.(t)
      if (!rest || !rested) paint(t)
      rested = rest
    }
    const set = () => {
      stop()
      stop = on && seen ? beat(step, ms) : () => {}
      paint(now())
    }
    set()
    let gone = false
    if (font) void document.fonts?.load(font).then(() => !gone && paint(now()), () => {})
    const size = new ResizeObserver(() => `${canvas.clientWidth} ${canvas.clientHeight}` !== drawn && paint(now()))
    size.observe(canvas)
    // Scrolled out of its panel: nothing to draw.
    const eye = 'IntersectionObserver' in window ? new IntersectionObserver((x) => {
      const is = x[x.length - 1].isIntersecting
      if (is === seen) return
      seen = is
      set()
    }) : null
    eye?.observe(canvas)
    return () => {
      gone = true
      clearTimeout(again)
      stop()
      size.disconnect()
      eye?.disconnect()
    }
  }, [draw, ms, rests, cell, fine, font, moves, look, calm, hidden])
  return <canvas ref={ref} className={className} style={style} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />
}

// The Now panel's sun (sunrise.ts draws the frames) on one canvas: WebKit lays out eighty SVG texts far too slowly to
// change them several times a second. It moves only while it can be seen: not in a hidden window, with Control's switch
// off, or with reduced motion.

import { useEffect, useMemo, useRef } from 'react'
import { beat } from '../../kit/motion'
import { clock12, hourTick } from './helpers'
import type { Ctx } from './parts'
import { FROM, sunFrame, TO, WATER, WIDE, type Frame } from './sunrise'
import { themeOf, THEMES } from './themes'

const CW = 7.8
const H = 14
const LEFT = 42
const STEP_MS = 200
const ROWS = TO - FROM
/** The picture's size before it is scaled to its place on the Map. */
const W = LEFT + WIDE * CW + 2
const TALL = (ROWS + WATER) * H + 5
const FONT = "'JetBrains Mono', monospace"
type Colors = Pick<(typeof THEMES)[keyof typeof THEMES], 'sunTop' | 'sunLow' | 'sunOn' | 'gut' | 'now' | 'corona' | 'water'>

function paint(canvas: HTMLCanvasElement, f: Frame, c: Colors, cursor: boolean) {
  const g = canvas.getContext('2d')
  if (!g) return
  const box = canvas.getBoundingClientRect()
  const k = Math.min(box.width / W, box.height / TALL) * (window.devicePixelRatio || 1)
  if (!(k > 0)) return
  const [w, h] = [Math.round(W * k), Math.round(TALL * k)]
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  g.setTransform(k, 0, 0, k, 0, 0)
  g.clearRect(0, 0, W, TALL)
  g.textAlign = 'right'
  for (let i = 0; i < ROWS; i++) {
    const on = f.now?.row === i
    g.font = `${on ? 700 : 400} 13.5px ${FONT}`
    g.fillStyle = on ? c.now : c.gut
    g.fillText(hourTick(FROM + i).replace(' ', '').toLowerCase(), LEFT - 6, i * H + 11)
  }
  const down = g.createLinearGradient(0, 0, 0, ROWS * H)
  down.addColorStop(0, c.sunTop)
  down.addColorStop(0.8, c.sunLow)
  g.textAlign = 'left'
  g.font = `400 13px ${FONT}`
  const rows = (lines: string[], color: string | CanvasGradient, y: number) => {
    g.fillStyle = color
    lines.forEach((line, i) => line.trim() && g.fillText(line, LEFT, i * H + y))
  }
  rows(f.corona, c.corona ?? c.sunLow, 11)
  rows(f.ahead, c.sunTop, 11)
  rows(f.past, down, 11)
  rows(f.event, c.sunOn, 11)
  rows(f.water, c.water ?? c.sunLow, ROWS * H + 15)
  if (f.now && cursor) {
    g.fillStyle = c.now
    g.fillRect(LEFT + f.now.cell * CW, f.now.row * H, 3, H)
  }
}

export function Sun({ ctx }: { ctx: Ctx }) {
  const { now } = ctx.hub.v
  const moves = ctx.c.values.motion
  const colors = THEMES[themeOf(ctx.c.values.theme)]
  const events = ctx.hub.events.filter((e) => e.day === now.day)
  const spans = JSON.stringify(events.map((e) => ({ start: e.start, end: e.end })))
  const still = useMemo(() => sunFrame(0, now.hour, JSON.parse(spans)), [now.hour, spans])
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const seen = JSON.parse(spans)
    const t0 = performance.now()
    let stop = () => {}
    const step = () => {
      const t = (performance.now() - t0) / 1000
      paint(canvas, sunFrame(t, now.hour, seen), colors, t % 1.1 < 0.55)
    }
    const rest = () => paint(canvas, still, colors, true)
    const set = () => {
      stop()
      stop = () => {}
      if (moves && !document.hidden && !calm?.matches) stop = beat(step, STEP_MS)
      rest()
    }
    set()
    // Drawn again once its font is there, and when the Map's zoom or the window changes its size.
    let gone = false
    void document.fonts?.load(`400 13px ${FONT}`).then(() => !gone && rest(), () => {})
    const size = new ResizeObserver(rest)
    size.observe(canvas)
    document.addEventListener('visibilitychange', set)
    calm?.addEventListener('change', set)
    return () => {
      gone = true
      stop()
      size.disconnect()
      document.removeEventListener('visibilitychange', set)
      calm?.removeEventListener('change', set)
    }
  }, [moves, now.hour, spans, still, colors])

  return (
    <canvas ref={ref} className="cc-sun" style={{ aspectRatio: W / TALL }} role="img"
      aria-label={`The day, 8 AM to 10 PM: ${events.map((e) => `${e.title} ${clock12(e.start)} to ${clock12(e.end)}`).join(', ')}`} />
  )
}

// Waveform Cyber: the canvas a wave is painted on. The picture is built once per data, size and theme and kept;
// a change tears it for 150 ms, and the pointer lights the scan lines around it with a readout.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { pitchOf, type Cell, type Grid, type Tone } from './signal'
import type { Settings } from './settings'

export type Look = Pick<Settings, 'theme' | 'lines' | 'smear' | 'glow'>
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function fit(c: HTMLCanvasElement, w: number, h: number) {
  const r = window.devicePixelRatio || 1
  c.width = Math.max(1, Math.round(w * r))
  c.height = Math.max(1, Math.round(h * r))
  const ctx = c.getContext('2d')
  ctx?.setTransform(r, 0, 0, r, 0, 0)
  return ctx
}

export function Wave({
  build,
  sig,
  geo = '',
  look,
  readout,
  axis = 'x',
  className,
  children,
}: {
  build: (g: Grid) => Cell[]
  /** Changes when the data does. */
  sig: string
  /** Changes when only the layout does: redraws without a tear. */
  geo?: string
  look: Look
  /** What the pointer is on, for a position from 0 to 1 along the axis. */
  readout: (at: number) => string | null
  axis?: 'x' | 'y'
  className?: string
  children?: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLCanvasElement>(null)
  const lit = useRef<HTMLCanvasElement>(null)
  const cells = useRef<Cell[]>([])
  const drawn = useRef<string | null>(null)
  const latest = useRef(build)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [hover, setHover] = useState<{ x: number; y: number; text: string } | null>(null)
  useLayoutEffect(() => {
    latest.current = build
  })

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const { theme, lines, smear, glow } = look
  useLayoutEffect(() => {
    const c = base.current
    if (!c || !size.w || !size.h) return
    const pitch = pitchOf(lines)
    const gap = lines === 'fine' ? 1.4 : 2.4
    const list = latest.current({ w: size.w, h: size.h, pitch, smear: smear === 'long' ? 1 : 0.25 })
    cells.current = list
    const css = getComputedStyle(c)
    const color = Object.fromEntries((['low', 'fringe', 'core', 'peak'] as Tone[]).map((t) => [t, css.getPropertyValue(`--wc-${t}`).trim()])) as Record<Tone, string>
    const pic = document.createElement('canvas')
    const p = fit(pic, size.w, size.h)
    const ctx = fit(c, size.w, size.h)
    if (!p || !ctx) return
    for (const k of list) {
      p.fillStyle = color[k.tone]
      // A faint fill between the lines gives the body its glow, as phosphor does.
      p.globalAlpha = k.alpha * (glow ? 0.34 : 0.12)
      p.fillRect(k.x, k.y, k.w, pitch)
      p.globalAlpha = k.alpha
      p.fillRect(k.x, k.y, k.w, pitch - gap)
    }
    const whole = () => {
      ctx.clearRect(0, 0, size.w, size.h)
      ctx.drawImage(pic, 0, 0, size.w, size.h)
    }
    const changed = drawn.current !== null && drawn.current !== sig
    drawn.current = sig
    whole()
    if (!changed || still() || document.hidden) return
    const ratio = pic.height / size.h
    const tear = (n: number) => {
      ctx.clearRect(0, 0, size.w, size.h)
      const band = pitch * 3
      for (let y = 0, i = 0; y < size.h; y += band, i++) {
        const dx = Math.round(Math.sin(i * 12.9 + n * 7.3) * (n === 0 ? 46 : 18))
        const bh = Math.min(band, size.h - y)
        ctx.drawImage(pic, 0, y * ratio, pic.width, bh * ratio, dx, y, size.w, bh)
      }
    }
    tear(0)
    const timers = [window.setTimeout(() => tear(1), 60), window.setTimeout(whole, 150)]
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [size, sig, geo, theme, lines, smear, glow])

  // The lit lines under the pointer.
  useEffect(() => {
    const c = lit.current
    if (!c || !size.w) return
    const ctx = c.getContext('2d')
    if (!hover) {
      ctx?.setTransform(1, 0, 0, 1, 0, 0)
      ctx?.clearRect(0, 0, c.width, c.height)
      return
    }
    const p = fit(c, size.w, size.h)
    if (!p) return
    p.fillStyle = getComputedStyle(c).getPropertyValue('--wc-lit').trim()
    const pitch = pitchOf(lines)
    for (const k of cells.current) {
      const d = axis === 'x' ? 0 : Math.abs(k.y - hover.y)
      if (d > 14) continue
      const x0 = axis === 'x' ? Math.max(k.x, hover.x - 42) : k.x
      const x1 = axis === 'x' ? Math.min(k.x + k.w, hover.x + 42) : k.x + k.w
      if (x1 <= x0) continue
      p.globalAlpha = 0.6
      p.fillRect(x0, k.y, x1 - x0, pitch - 2)
    }
  }, [hover, size, axis, lines])

  return (
    <div
      ref={box}
      className={`wc-wave ${className ?? ''}`}
      onPointerMove={(e) => {
        const r = box.current?.getBoundingClientRect()
        if (!r || !r.width || !r.height) return
        // The gallery can scale the page, so the pointer is read as a share of the drawn box.
        const fx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
        const fy = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
        const text = readout(axis === 'x' ? fx : fy)
        setHover(text ? { x: fx * size.w, y: fy * size.h, text } : null)
      }}
      onPointerLeave={() => setHover(null)}
    >
      <canvas ref={base} aria-hidden />
      <canvas ref={lit} aria-hidden />
      {children}
      {hover && (
        <span
          className="wc-readout"
          data-axis={axis}
          style={axis === 'x' ? (hover.x > size.w / 2 ? { right: size.w - hover.x + 8 } : { left: hover.x + 8 }) : { top: Math.min(hover.y, size.h - 26), left: 8 }}
        >
          {hover.text}
        </span>
      )}
      {hover && axis === 'x' && <i className="wc-cursor" style={{ left: hover.x }} />}
    </div>
  )
}

/** A live value: glows, and tears once when it changes. */
export function Live({ value, className, children }: { value: string | number | boolean; className?: string; children: ReactNode }) {
  const [seen, setSeen] = useState({ value, n: 0 })
  if (seen.value !== value) setSeen({ value, n: seen.n + 1 })
  return (
    <span key={seen.n} className={`wc-live${seen.n ? ' wc-tear' : ''}${className ? ` ${className}` : ''}`}>
      {children}
    </span>
  )
}

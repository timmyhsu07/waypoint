// Cyber wave: the screens. A Scope paints bursts as scan lines and keeps the picture until its data, size or look
// changes; a change slips the lines sideways for 150 ms. Only a `running` scope redraws by itself, about 12 times
// a second, and never while the page is hidden or motion is reduced.
import { useContext, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { SampleEvent } from '../../sample'
import { along, FROM, TO } from './helpers'
import { LookContext } from './look'
import { envelope, rand, scan, type Burst, type Tone } from './signal'


const useLook = () => {
  const l = useContext(LookContext)
  return `${l?.theme}|${l?.bloom}|${l?.trace}`
}
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const PITCH = 3

function fit(c: HTMLCanvasElement, w: number, h: number) {
  const r = window.devicePixelRatio || 1
  const [pw, ph] = [Math.max(1, Math.round(w * r)), Math.max(1, Math.round(h * r))]
  if (c.width !== pw || c.height !== ph) {
    c.width = pw
    c.height = ph
  }
  const ctx = c.getContext('2d')
  ctx?.setTransform(r, 0, 0, r, 0, 0)
  ctx?.clearRect(0, 0, w, h)
  return ctx
}

function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return size
}

function inks(el: Element) {
  const css = getComputedStyle(el)
  const v = (n: string) => css.getPropertyValue(`--s-${n}`).trim()
  return {
    tone: { edge: v('edge'), mid: v('mid'), core: v('core'), peak: v('peak') } as Record<Tone, string>,
    hot: { edge: v('peak'), mid: v('hot-mid'), core: v('hot'), peak: v('hot-peak') } as Record<Tone, string>,
    base: v('base'),
    glow: css.getPropertyValue('--s-fill').trim(),
  }
}

function paint(c: HTMLCanvasElement, w: number, h: number, bursts: Burst[], opt: { phase: number; glitch: number; quietAfter?: number }) {
  const ctx = fit(c, w, h)
  if (!ctx) return
  const ink = inks(c)
  const line = c.dataset.trace === 'line'
  const mid = Math.round(h / 2)
  const flat = (from: number, to: number, on: boolean) => {
    ctx.fillStyle = on ? ink.tone.core : ink.base
    if (on) ctx.fillRect(from, mid - 1, to - from, 1.5)
    else for (let x = from; x < to; x += 8) ctx.fillRect(x, mid - 1, Math.min(4, to - x), 1.5)
  }
  // The resting beam: dashed where nothing plays, solid through a burst.
  let at = 0
  for (const b of [...bursts].sort((x, y) => x.from - y.from)) {
    if (b.amp <= 0) continue
    flat(at, b.from * w, false)
    at = Math.max(at, b.to * w)
  }
  flat(at, w, false)
  if (!line) {
    const spill = Number(ink.glow) || 0.2
    for (const k of scan(bursts, { w, h, pitch: PITCH, ...opt })) {
      ctx.fillStyle = (k.next ? ink.hot : ink.tone)[k.quiet && k.tone === 'peak' ? 'core' : k.tone]
      const a = k.quiet ? 0.42 : 1
      ctx.globalAlpha = a * spill
      ctx.fillRect(k.x, k.y, k.w, PITCH)
      ctx.globalAlpha = a
      ctx.fillRect(k.x, k.y, k.w, PITCH - 1)
    }
    ctx.globalAlpha = 1
    return
  }
  // Line: the beam itself, swinging inside the same outline.
  for (const b of bursts) {
    if (b.amp <= 0) continue
    const cols = Math.max(2, Math.floor((b.to - b.from) * w))
    const e = [envelope(b, cols, 0, opt.phase), envelope(b, cols, 1, opt.phase)]
    const set = b.kind === 'next' ? ink.hot : ink.tone
    const grad = ctx.createLinearGradient(0, mid - (b.amp * h) / 2, 0, mid + (b.amp * h) / 2)
    grad.addColorStop(0, set.edge)
    grad.addColorStop(0.24, set.core)
    grad.addColorStop(0.5, set.peak)
    grad.addColorStop(0.76, set.core)
    grad.addColorStop(1, set.edge)
    ctx.strokeStyle = grad
    ctx.lineWidth = 1.2
    ctx.globalAlpha = b.kind === 'past' ? 0.5 : 1
    ctx.beginPath()
    for (let i = 0; i < cols; i += 1.5) {
      const s = Math.sin(i * 1.05 + b.seed + opt.phase * 4)
      ctx.lineTo(b.from * w + i, mid - s * e[s > 0 ? 0 : 1][Math.floor(i)] * (mid - 1))
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  if (opt.quietAfter !== undefined) {
    ctx.globalCompositeOperation = 'destination-out'
    ctx.globalAlpha = 0.55
    ctx.fillRect(opt.quietAfter * w, 0, w, h)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
}

export function Scope({ bursts, quietAfter, running = false, className }: { bursts: Burst[]; quietAfter?: number; running?: boolean; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLSpanElement>(null)
  const size = useSize(box)
  const look = useLook()
  const phase = useRef(0)
  const drawn = useRef<string | null>(null)
  const data = useRef({ bursts, quietAfter })
  const sig = JSON.stringify(bursts)
  useLayoutEffect(() => {
    data.current = { bursts, quietAfter }
  })
  useLayoutEffect(() => {
    const c = canvas.current
    if (!c || !size.w || !size.h) return
    const draw = (glitch: number) => paint(c, size.w, size.h, data.current.bursts, { phase: phase.current, glitch, quietAfter: data.current.quietAfter })
    const changed = drawn.current !== null && drawn.current !== sig
    drawn.current = sig
    if (!changed || still() || document.hidden) {
      draw(1)
      return
    }
    draw(5)
    const timers = [window.setTimeout(() => draw(2.5), 60), window.setTimeout(() => draw(1), 150)]
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [size, sig, look, quietAfter])
  useEffect(() => {
    if (!running || still() || !size.w) return
    const id = window.setInterval(() => {
      const c = canvas.current
      if (!c || document.hidden) return
      phase.current += 0.09
      paint(c, size.w, size.h, data.current.bursts, { phase: phase.current, glitch: 1, quietAfter: data.current.quietAfter })
    }, 80)
    return () => window.clearInterval(id)
  }, [running, size])
  return (
    <span ref={box} className={`cw-scope ${className ?? ''}`} aria-hidden>
      <canvas ref={canvas} data-trace={look.split('|')[2]} />
    </span>
  )
}

/** The sun is today, 8 AM at the top and 10 PM at the bottom: free hours are its body, events tear across it. */
export function Sun({ events, now, picked }: { events: SampleEvent[]; now: number; picked: SampleEvent | undefined }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const size = useSize(box)
  const look = useLook()
  // The view rebuilds its event list on every tick; the sun repaints only when an event really changed.
  const data = useRef({ events, picked })
  useLayoutEffect(() => {
    data.current = { events, picked }
  })
  const sig = JSON.stringify([events, picked])
  useLayoutEffect(() => {
    const { events, picked } = data.current
    const c = canvas.current
    if (!c || !size.w || !size.h) return
    const ctx = fit(c, size.w, size.h)
    if (!ctx) return
    const ink = inks(c)
    const css = getComputedStyle(c)
    const R = size.h / 2
    const cx = size.w / 2
    const body = ctx.createLinearGradient(0, 0, 0, size.h)
    body.addColorStop(0, css.getPropertyValue('--sun-top').trim())
    body.addColorStop(1, css.getPropertyValue('--sun-bottom').trim())
    const room = cx - R
    for (let n = 0; n * 4 < size.h; n++) {
      const y = n * 4
      const t = (y + 2) / size.h
      const half = Math.sqrt(Math.max(0, R * R - (y + 2 - R) ** 2))
      const hour = FROM + t * (TO - FROM)
      const e = events.find((x) => hour >= x.start && hour < x.end)
      if (!e) {
        ctx.fillStyle = body
        ctx.fillRect(cx - half, y, half * 2, 3.2 - 1.5 * Math.max(0, t - 0.45) * 1.8)
        continue
      }
      const set = e.start > now ? ink.hot : ink.tone
      const reach = half + 5 + (room - 7) * rand(n, 7)
      const left = cx - reach + (rand(n, 11) - 0.5) * 8
      const cut = 8 + 14 * rand(n, 19)
      ctx.globalAlpha = picked && picked.start !== e.start ? 0.62 : 1
      ctx.fillStyle = ink.tone.edge
      ctx.fillRect(left, y, reach * 2, 3)
      ctx.fillStyle = e.start > now ? set.peak : set.core
      ctx.fillRect(left + cut, y, reach * 2 - cut * 1.7, 3)
      if (rand(n, 23) > 0.55) {
        ctx.fillStyle = ink.tone.peak
        ctx.fillRect(left + cut + 14, y, reach * (0.5 + rand(n, 29)), 3)
      }
      ctx.globalAlpha = 1
    }
  }, [size, sig, now, look])
  return (
    <div ref={box} className="cw-sun" aria-hidden>
      <canvas ref={canvas} />
      <i className="cw-sun-now" style={{ top: `${along(now) * 100}%` }} />
    </div>
  )
}

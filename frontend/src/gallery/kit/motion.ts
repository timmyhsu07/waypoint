// Motion that costs little, for the designs that move. One canvas per moving picture, drawn a few times a second:
// WebKit pays per drawing, so many small moving elements cost far more than one. Nothing is drawn while the window is
// hidden or the picture is scrolled away; with reduced motion, or the design's own switch off, it is one still frame. The canvas itself is Moving.tsx.

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from 'react'

/** Whether this design's moving parts move (its own switch), and its theme, so a new one redraws the still ones.
    A design's root provides it. */
export const Moves = createContext({ on: true, look: '' })

const calmQuery = () => window.matchMedia?.('(prefers-reduced-motion: reduce)')
const watchCalm = (f: () => void) => {
  const q = calmQuery()
  q?.addEventListener?.('change', f)
  return () => q?.removeEventListener?.('change', f)
}
/** The person asked the system for less motion. */
export const useCalm = () => useSyncExternalStore(watchCalm, () => !!calmQuery()?.matches, () => true)

const watchHidden = (f: () => void) => {
  document.addEventListener('visibilitychange', f)
  return () => document.removeEventListener('visibilitychange', f)
}
export const useHidden = () => useSyncExternalStore(watchHidden, () => document.hidden, () => false)

// ---- one clock for everything that moves: what changes together is drawn in one frame

export const TICK_MS = 100
const jobs = new Map<() => void, number>()
let clock = 0
let count = 0
let held = false
/** While something is dragged the pictures wait, so the drag has the machine to itself. */
export const hold = (on: boolean) => void (held = on)
/** So they do for a moment after a click, a key or a scroll: what the person asked for comes first. */
const BUSY_MS = 300
let busy = -BUSY_MS
/** How long the pictures have moved, in seconds: it waits when they do, so nothing jumps when they go on. */
let moved = 0
let last = 0
export const movedFor = () => moved / 1000
const touch = () => void (busy = performance.now())
/** Whether a hand is at work right now: what is drawn in the background takes smaller bites. */
export const atWork = () => held || performance.now() - busy < BUSY_MS
const HANDS = ['pointerdown', 'keydown', 'wheel', 'scroll'] as const
/** Calls `job` about every `ms`, in step with everything else that moves. Answers with its stop. */
export function beat(job: () => void, ms: number): () => void {
  jobs.set(job, Math.max(1, Math.round(ms / TICK_MS)))
  if (!clock) {
    count = 0
    last = performance.now()
    for (const n of HANDS) window.addEventListener(n, touch, { capture: true, passive: true })
    clock = window.setInterval(() => {
      const now = performance.now()
      const gone = Math.min(TICK_MS * 2, now - last)
      last = now
      if (atWork()) return
      moved += gone
      count++
      for (const [f, n] of [...jobs]) if (count % n === 0) f()
    }, TICK_MS)
  }
  return () => {
    jobs.delete(job)
    if (jobs.size) return
    window.clearInterval(clock)
    for (const n of HANDS) window.removeEventListener(n, touch, { capture: true })
    clock = 0
  }
}

/** How long one step of an endless stepped CSS animation takes, 0 for any other. Glides are left to the compositor. */
const kinds = new WeakMap<Animation, number>()
function stepOf(a: Animation): number {
  let ms = kinds.get(a)
  if (ms === undefined) {
    const e = a.effect as KeyframeEffect | null
    const frames = e?.getTiming().iterations === Infinity ? e.getKeyframes() : []
    const n = Math.max(0, ...frames.map((k) => (/^step/.test(k.easing ?? '') ? Number(/steps\((\d+)/.exec(k.easing ?? '')?.[1] ?? 1) : 0)))
    ms = n ? Math.max(1, Number(e?.getTiming().duration) || TICK_MS) / (n * Math.max(1, frames.length - 1)) : 0
    kinds.set(a, ms)
  }
  return ms
}
const stepped = (a: Animation) => stepOf(a) > 0
const steps = () => (document.getAnimations?.() ?? []).filter(stepped)
/** WebKit wakes the whole page for every screen refresh while one stepped animation runs, though it changes a few times
    a second. So they stand paused and the clock moves them, and only when their next step is due. */
const times = new WeakMap<Animation, number>()
function drive() {
  for (const a of steps()) {
    if (a.playState !== 'paused') a.pause()
    const was = times.get(a) ?? Number(a.currentTime ?? 0)
    const now = was + TICK_MS
    times.set(a, now)
    const ms = stepOf(a)
    if (Math.floor(now / ms) !== Math.floor(was / ms)) a.currentTime = now
  }
}

/** What a design's root needs: `data-motion` turns its CSS motion on, `data-away` holds it while the window is hidden. */
export function useMotion(on: boolean) {
  const calm = useCalm()
  const away = useHidden()
  const moves = on && !calm
  useEffect(() => {
    if (moves && !away) return beat(drive, TICK_MS)
    // Switched off: what does not wait for data-motion runs by itself again.
    if (!moves) steps().forEach((a) => a.playState === 'paused' && a.play())
  }, [moves, away])
  return { moves, attrs: { 'data-motion': moves || undefined, 'data-away': away || undefined } }
}

// ---- how a page and a popup come in (S4): these two times, and only opacity and place, so nothing is laid out again

export const PAGE_MS = 120
export const POPUP_MS = 90
/** `translate` is apart from `transform`, which some popups are placed with. A page starts part lit: it is there at once. */
const COMES = {
  page: { frames: { opacity: [0.35, 1] }, ms: PAGE_MS },
  popup: { frames: { opacity: [0, 1], translate: ['0 -5px', '0 0'] }, ms: POPUP_MS },
}
const come = (el: Element | null, kind: keyof typeof COMES) => {
  if (!calmQuery()?.matches) el?.animate?.(COMES[kind].frames, { duration: COMES[kind].ms, easing: 'ease-out' })
}
/** For what holds the page: it comes in when `key` changes, not on the first one. `on` is the design's Motion switch. */
export function usePageIn<T extends HTMLElement>(key: string, on: boolean): RefObject<T | null> {
  const ref = useRef<T>(null)
  const last = useRef(key)
  useLayoutEffect(() => {
    if (last.current === key) return
    last.current = key
    if (on) come(ref.current, 'page')
  }, [key, on])
  return ref
}
/** For a popup: it comes in when it is first drawn. */
export function usePopupIn(ref: RefObject<HTMLElement | null> | undefined) {
  const { on } = useContext(Moves)
  useLayoutEffect(() => {
    if (on) come(ref?.current ?? null, 'popup')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Draws one frame: `w` x `h` in CSS pixels, `t` in seconds (0 in the still frame). `ink` is the canvas's CSS color,
    `of` reads one of its CSS variables. */
export type Draw = (g: CanvasRenderingContext2D, w: number, h: number, t: number, ink: string, of: (name: string) => string) => void

/** Fills the pixels `on` says yes to, in one ink: one upload, however many pixels. */
export function plot(g: CanvasRenderingContext2D, w: number, h: number, ink: string, on: (x: number, y: number) => boolean) {
  const img = g.createImageData(w, h)
  for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (on(x, y)) img.data[i] = 255
  g.putImageData(img, 0, 0)
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = ink
  g.fillRect(0, 0, w, h)
  g.globalCompositeOperation = 'source-over'
}

/** `#rrggbb` as its three parts; null for anything else (a color that isn't there yet). */
const parts = (hex: string) => (/^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) : null)
/** The same in several inks: `on` answers 0 for nothing, or which ink, counted from 1. */
export function plotInks(g: CanvasRenderingContext2D, w: number, h: number, inks: string[], on: (x: number, y: number) => number) {
  const rgb = inks.map(parts)
  const img = g.createImageData(w, h)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const c = rgb[on(x, y) - 1]
      if (!c) continue
      img.data[i] = c[0]
      img.data[i + 1] = c[1]
      img.data[i + 2] = c[2]
      img.data[i + 3] = 255
    }
  g.putImageData(img, 0, 0)
}

/** A steady pseudo-random number from 0 to 1 for a cell; the same every time. */
export function noise(x: number, y = 0, seed = 0): number {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
/** The same, smooth between whole numbers. */
export function smooth(x: number, seed = 0): number {
  const i = Math.floor(x)
  const f = x - i
  const u = f * f * (3 - 2 * f)
  return noise(i, 0, seed) * (1 - u) + noise(i + 1, 0, seed) * u
}

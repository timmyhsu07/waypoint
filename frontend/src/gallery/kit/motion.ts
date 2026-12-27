// Motion that costs little, for the designs that move. One canvas per moving picture, drawn a few times a second:
// WebKit pays per drawing, so many small moving elements cost far more than one. Nothing is drawn while the window is
// hidden or the picture is scrolled away; with reduced motion, or the design's own switch off, it is one still frame. The canvas itself is Moving.tsx.

import { createContext, useSyncExternalStore } from 'react'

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
export const useCalm = () => useSyncExternalStore(watchCalm, () => !!calmQuery()?.matches)

const watchHidden = (f: () => void) => {
  document.addEventListener('visibilitychange', f)
  return () => document.removeEventListener('visibilitychange', f)
}
export const useHidden = () => useSyncExternalStore(watchHidden, () => document.hidden)

/** What a design's root needs: `data-motion` turns its CSS motion on, `data-away` holds it while the window is hidden. */
export function useMotion(on: boolean) {
  const calm = useCalm()
  const away = useHidden()
  return { moves: on && !calm, attrs: { 'data-motion': (on && !calm) || undefined, 'data-away': away || undefined } }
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

// Terminal: its wordmark, "One bar". Eight letters of one height make one long bar, sliced by lines of the same slope; the
// counters are thin slots. On opening, characters are typed inside the exact outline, then a line of light leaves it solid.

import { useCallback, useContext, useState } from 'react'
import { RING, W } from '../../kit/brandShapes'
import { Moves, useCalm, type Draw } from '../../kit/motion'
import { Moving } from '../../kit/Moving'
import { noise } from './dots'

/** How far a slice leans over the letters' height, 100. */
const LEAN = 26
type P = [number, number][]
const at = (x: number, y: number) => x + LEAN * (1 - y / 100)
/** A slot from x `a` to `b`, between two heights, on the same slope. */
const slot = (a: number, b: number, top: number, foot: number): P => [[at(a, top), top], [at(b, top), top], [at(b, foot), foot], [at(a, foot), foot]]
/** Each letter: how wide, and what is cut out of its slice. */
const LETTERS: [wide: number, slots: P[]][] = [
  [140, [slot(32, 47, 0, 66), slot(82, 97, 0, 66), slot(57, 72, 82, 100)]],
  [112, [slot(32, 74, 28, 44), slot(32, 74, 72, 100)]],
  [106, [slot(32, 68, 0, 36), slot(0, 34, 64, 100), slot(66, 100, 64, 100)]],
  [106, [slot(32, 70, 27, 42), slot(32, 100, 70, 100)]],
  [112, [slot(32, 74, 28, 72)]],
  [38, []],
  [112, [slot(32, 74, 28, 100)]],
  [104, [slot(0, 32, 30, 100), slot(66, 98, 30, 100)]],
]
const ICON = 122
const line = (p: P, dx: number) => `M${p.map(([x, y]) => `${+(x + dx).toFixed(2)} ${y}`).join('L')}Z`
export const NAME = (() => {
  let x = 0
  const d = LETTERS.map(([w, slots]) => {
    const body: P = [[LEAN, 0], [w + LEAN - 6, 0], [w - 6, 100], [0, 100]]
    const out = [body, ...slots].map((p) => line(p, x)).join('')
    x += w
    return out
  })
  return { d, wide: x + LEAN - 6 }
})()

const CHARS = '@#%8&WM$'
const TYPE = 1.1
const WAIT = 1.35
const WIPE = 0.7
/** Seconds after which it stands still. */
export const DONE = WAIT + WIPE + 0.1

const shapes = new Map<number, { ring: Path2D; w: Path2D; name: Path2D }>()
function shapesAt(h: number) {
  const known = shapes.get(h)
  if (known) return known
  const k = h / 100
  const put = (d: string, dx: number, dy: number, zoom = 1) => {
    const q = new Path2D()
    q.addPath(new Path2D(d), new DOMMatrix([k * zoom, 0, 0, k * zoom, k * dx, k * dy]))
    return q
  }
  const name = new Path2D()
  for (const d of NAME.d) name.addPath(put(d, ICON, 0))
  const made = { ring: put(RING, -10.6, -10.3, 1.213), w: put(W, -10.6, -10.3, 1.213), name }
  shapes.set(h, made)
  return made
}

const drawer = (still: boolean): Draw => (g, w, h, s, _ink, of) => {
  const t = still ? DONE : s
  const p = shapesAt(h)
  const [ink, ring] = [of('--hi'), of('--am')]
  const typed = Math.min(1, t / TYPE) * w
  const wiped = Math.max(0, Math.min(1, (t - WAIT) / WIPE)) * w
  const within = (x0: number, x1: number, f: () => void) => {
    if (x1 <= x0) return
    g.save()
    g.beginPath()
    g.rect(x0, 0, x1 - x0, h)
    g.clip()
    f()
    g.restore()
  }
  within(0, wiped, () => {
    g.fillStyle = ring
    g.fill(p.ring)
    g.fillStyle = ink
    g.fill(p.w)
    g.fill(p.name, 'evenodd')
  })
  if (wiped >= w) return
  const [cw, ch] = [3.1, 5.1]
  g.font = `700 ${ch * 1.12}px 'B612 Mono', monospace`
  g.textBaseline = 'top'
  for (const [shape, color] of [[p.ring, ring], [p.w, ink], [p.name, ink]] as const)
    within(wiped, typed, () => {
      g.clip(shape, 'evenodd')
      g.fillStyle = color
      g.globalAlpha = 0.3
      g.fillRect(wiped, 0, typed - wiped, h)
      g.globalAlpha = 1
      for (let y = 0, j = 0; y < h; y += ch, j++)
        for (let i = Math.floor(wiped / cw); i * cw < typed; i++) {
          // The newest characters still change.
          const fresh = t < TYPE && typed - i * cw < cw * 9
          g.fillText(CHARS[Math.floor(noise(i, j + (fresh ? Math.floor(t * 24) : 0)) * CHARS.length)], i * cw, y - ch * 0.08, cw * 1.02)
        }
    })
  g.fillStyle = ink
  if (t < TYPE) g.fillRect(typed, 0, cw, h)
  else if (wiped > 0) g.fillRect(wiped - 1, 0, 1.5, h)
}

let played = false

/** The icon, and the name beside it unless only the icon is wanted. It types itself once, when the app opens. */
export function Wordmark({ full }: { full: boolean }) {
  const { on } = useContext(Moves)
  const calm = useCalm()
  const [still] = useState(() => {
    const was = played
    played = true
    return was
  })
  const quiet = still || !on || calm
  const draw = useCallback<Draw>((...a) => drawer(quiet)(...a), [quiet])
  const rests = useCallback((t: number) => quiet || t > DONE, [quiet])
  return <Moving className="ex-logo" draw={draw} ms={100} rests={rests} style={{ aspectRatio: `${(full ? ICON + NAME.wide : 104) + 2} / 100` }} />
}

// One window's building: its modules, its sign and its lamps. It rises: from the street when it is first shown or its window
// opens again, and module by module when its window takes more memory. With Motion off it is simply there.

import { memo, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { kindOf } from './city'
import { looksOf, seedOf, type Look } from './designs'
import type { Camera, P2 } from './iso'
import { City } from './nightview'
import { built, signOn, type Site } from './towers'

const RISE = 520
/** `gb`, on its way there. `fresh`: it starts from the street. `again`: a new word here lets it rise from there once more. */
export function useRise(gb: number, on: boolean, delay = 0, again = '', fresh = true): { gb: number; moving: boolean } {
  const still = () => !on || document.hidden || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [now, setNow] = useState(() => (still() || !fresh ? gb : 0))
  const at = useRef(now)
  const last = useRef(again)
  useEffect(() => {
    const from = !again || last.current === again ? at.current : 0
    last.current = again
    const go = (v: number) => {
      at.current = v
      setNow(v)
    }
    if (from === gb) return
    if (still() || (from > 0 && Math.abs(gb - from) < 0.02)) return go(gb)
    let raf = 0
    const t0 = performance.now()
    const step = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0 - delay) / RISE))
      go(k === 1 ? gb : from + (gb - from) * (1 - (1 - k) ** 3))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [gb, again]) // eslint-disable-line react-hooks/exhaustive-deps
  return { gb: now, moving: now !== gb }
}

export type Lot = { look: Look; at: P2; w: number; d: number; turn: number }
type Props = {
  cam: Camera
  id: string
  index: number
  lot: Lot
  app: string
  gb: number
  perGb: number
  /** Closed: only its lot is left. */
  closed: boolean
  live: boolean
  /** Walls only, for the frames of a turn. */
  rough?: boolean
  delay?: number
  again?: string
  fresh?: boolean
  label?: (top: P2, clear: number) => ReactNode
}
export const Tower = memo(function Tower({ cam, id, index, lot, app, gb, perGb, closed, live, rough, delay, again, fresh, label }: Props) {
  const { on: neon, motion } = useContext(City)
  const rise = useRise(closed ? 0 : gb, !!motion, delay, again, fresh)
  const z = rise.gb > 0 ? Math.max(8, rise.gb * perGb) : 3
  const plain = rough || rise.moving
  const art = useMemo(() => {
    const seed = seedOf(id)
    const site: Site = { ...lot, seed }
    return { ...built(cam, id, site, z, live, plain), sign: neon && !closed && !rise.moving ? signOn(cam, site, z, id, index, kindOf(app), app, live) : null }
  }, [cam, id, index, lot, app, z, live, closed, plain, neon, rise.moving])
  // A name over it clears what stands on the roof.
  const clear = Math.max(art.sign?.legs ? art.sign.size * 1.35 + 9 : 0, z < 24 ? 2 : Math.min(24, z * 0.17) * 1.25 + 3)
  return (
    <g data-tone={art.sign?.tone ?? index % 3} className="pt-tow-art">
      {neon && live && <ellipse cx={art.foot[0]} cy={art.foot[1] + 5} rx={lot.w * cam.scale * 0.95} ry={lot.w * cam.scale * cam.tilt * 0.95} className="pt-tow-pool" />}
      {art.parts.map((p, k) => (
        <g key={k} data-lit={(p.lit && live) || undefined}>
          {p.side && <path d={p.side} className="pt-tow-wall" data-shade="side" />}
          {p.front && <path d={p.front} className="pt-tow-wall" data-shade="front" />}
          <path d={p.roof} className="pt-tow-wall" data-shade="roof" />
          {p.lines && <path d={p.lines} className="pt-tow-line" />}
          {p.warm && <path d={p.warm} className="pt-tow-pane" />}
          {p.cool && <path d={p.cool} className="pt-tow-pane" data-c="cool" />}
          {p.hot && <path d={p.hot} className="pt-tow-pane" data-c="hot" />}
          {p.glow && <path d={p.glow} className="pt-tow-glow" />}
        </g>
      ))}
      {art.rooms && <path d={art.rooms} className="pt-tow-pane pt-tow-room" />}
      {art.masts && <path d={art.masts} className="pt-tow-mast" />}
      {neon && art.emblem && <path d={art.emblem} className="pt-tow-emblem" />}
      {neon && live && art.seam && (
        <>
          <path d={art.seam} className="pt-tow-seam" data-wide />
          <path d={art.seam} className="pt-tow-seam" />
        </>
      )}
      {live && art.lamps.map(([x, y], k) => <circle key={k} cx={x} cy={y} r={k ? 1.3 : 1.9} className="pt-tow-lamp" />)}
      {art.sign && (
        <g className="pt-sign" data-tone={art.sign.tone} data-lit={live || undefined} style={{ fontSize: art.sign.size }} aria-hidden>
          {art.sign.legs && <path d={art.sign.legs} className="pt-sign-legs" />}
          <path d={art.sign.board} className="pt-sign-board" />
          {art.sign.letters.map((l, k) => (
            <text key={k} transform={l.m}>
              {l.t}
            </text>
          ))}
        </g>
      )}
      {label?.(art.top, clear)}
    </g>
  )
})

/** The looks of all windows, made again only when a window comes or goes. */
export function useLooks(list: { windows: { key: string }[] }[]): Map<string, Look> {
  const sig = list.flatMap((ws) => ws.windows.map((w) => w.key)).join('\n')
  return useMemo(() => looksOf(list), [sig]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Turns true once the page has been shown: what can wait until then does. */
export function useLater(): boolean {
  const [now, set] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => set(true), 150)
    return () => clearTimeout(id)
  }, [])
  return now
}

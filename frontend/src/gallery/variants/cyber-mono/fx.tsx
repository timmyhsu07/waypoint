// Cyber mono: the moving pictures on the page. All of it is decoration, hidden from screen readers; Control's Motion
// stops it.

import { useCallback, useMemo } from 'react'
import { Moving } from '../../kit/Moving'
import { plot, type Draw } from '../../kit/motion'
import { lit } from './helpers'
import { SCENES, tapePixel, wordRests, wordShade, wordSlip, type SceneId } from './scenes'

/** A picture in what is left of a panel; it takes only spare room, and is gone when there is none. */
export function Spare({ scene, className = '' }: { scene: SceneId; className?: string }) {
  const draw = useCallback<Draw>((g, w, h, t, ink) => h > 22 && plot(g, w, h, ink, (x, y) => SCENES[scene](x, y, w, h, t)), [scene])
  return (
    <div className={`cm-spare ${className}`} aria-hidden>
      <Moving draw={draw} cell={3} ms={170} />
    </div>
  )
}

/** The part of the day tape that has played. */
export function PlayedTape({ busy }: { busy: { from: number; to: number }[] }) {
  const spans = JSON.stringify(busy)
  const draw = useMemo<Draw>(() => {
    const seen = JSON.parse(spans)
    return (g, w, h, t, ink) => plot(g, w, h, ink, (x, y) => tapePixel(x, y, w, h, t, seen))
  }, [spans])
  return <Moving className="cm-played-fx" draw={draw} cell={2} ms={170} />
}

/** Today's column in the week, down to now: the same wave, falling. */
const fallen: Draw = (g, w, h, t, ink) => plot(g, w, h, ink, (x, y) => tapePixel(y, x, h, w, t, []) || lit(x, y, 0.13))
export const PlayedColumn = () => <Moving className="cm-played-fx" draw={fallen} cell={2} ms={200} />

export type WordShape = { w: number; h: number; face: Set<number>; back: Set<number> }

/** The wordmark, with a band of shade that crosses it and, now and then, a slipped line. */
export function Word({ shape }: { shape: WordShape }) {
  const draw = useMemo<Draw>(() => {
    const { w, face, back } = shape
    return (g, _w, _h, t, ink, of) => {
      const lay = (from: Set<number>, color: string, shade: boolean) => {
        g.fillStyle = color
        for (const p of from) {
          const x = p % w
          const y = Math.floor(p / w)
          if (!shade || t === 0 || !wordShade(x, y, w, t)) g.fillRect(x + (t ? wordSlip(y, t) : 0), y, 1, 1)
        }
      }
      lay(back, of('--word-lo'), false)
      lay(face, ink, true)
    }
  }, [shape])
  const rests = useCallback((t: number) => wordRests(shape.w, shape.h, t), [shape])
  return <Moving className="cm-word-fx" draw={draw} rests={rests} cell={2} ms={100} style={{ width: shape.w * 2, height: shape.h * 2 }} />
}

// Cyber mono: the moving pictures on the page. All of it is decoration, hidden from screen readers; Control's Motion
// stops it.

import { useCallback, useMemo } from 'react'
import { Moving } from '../../kit/Moving'
import { plotInks, type Draw } from '../../kit/motion'
import { artInks, lit } from './helpers'
import { SCENES, tapePixel, type SceneId } from './scenes'

/** A picture in what is left of a panel; it takes only spare room, and is gone when there is none. */
export function Spare({ scene, className = '' }: { scene: SceneId; className?: string }) {
  const draw = useCallback<Draw>((g, w, h, t, _ink, of) => h > 22 && plotInks(g, w, h, artInks(of), (x, y) => SCENES[scene](x, y, w, h, t)), [scene])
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
    return (g, w, h, t, _ink, of) => plotInks(g, w, h, artInks(of), (x, y) => tapePixel(x, y, w, h, t, seen))
  }, [spans])
  return <Moving className="cm-played-fx" draw={draw} cell={2} ms={170} />
}

/** Today's column in the week, down to now: the same wave, falling. */
const fallen: Draw = (g, w, h, t, _ink, of) => plotInks(g, w, h, artInks(of), (x, y) => tapePixel(y, x, h, w, t, []) || (lit(x, y, 0.13) ? 3 : 0))
export const PlayedColumn = () => <Moving className="cm-played-fx" draw={fallen} cell={2} ms={200} />

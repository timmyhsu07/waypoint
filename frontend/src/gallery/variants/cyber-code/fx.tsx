// Cyber code: the moving pictures on the pages, one canvas each. Decoration, hidden from screen readers; Control's
// Motion stops them.

import { useMemo } from 'react'
import { Moving } from '../../kit/Moving'
import { type Draw } from '../../kit/motion'
import { levels, SCENES, type Scene, type SceneId } from './ascii'

const CW = 7.8
const LH = 14
const FONT = "400 13px 'JetBrains Mono', monospace"

/** `least`: under this many rows there is nothing worth drawing. */
const drawer = (scene: Scene, least = 1): Draw => (g, w, h, t, _ink, of) => {
  const [cols, rows] = [Math.ceil(w / CW), Math.floor(h / LH)]
  if (rows < least || cols < 4) return
  g.font = FONT
  g.textBaseline = 'alphabetic'
  // The rows stand on the bottom edge.
  const top = h - rows * LH + 11
  for (const l of scene(cols, rows, t)) {
    g.fillStyle = of(`--${l.ink}`)
    g.globalAlpha = l.dim ?? 1
    l.rows.forEach((line, y) => line.trim() && g.fillText(line, 0, top + y * LH))
  }
  g.globalAlpha = 1
}
const DRAW = Object.fromEntries(Object.entries(SCENES).map(([k, s]) => [k, drawer(s, k === 'flow' ? 1 : 6)])) as Record<SceneId, Draw>

export const Ascii = ({ scene, className, ms = 190 }: { scene: SceneId; className?: string; ms?: number }) => <Moving className={className} draw={DRAW[scene]} font={FONT} ms={ms} />

/** A picture in what is left of a panel: it takes only spare room, and is gone when there is none. */
export const Spare = ({ scene, className = '' }: { scene: SceneId; className?: string }) => (
  <div className={`cc-spare ${className}`} aria-hidden>
    <Ascii scene={scene} />
  </div>
)

export function Levels({ playing }: { playing: boolean }) {
  const draw = useMemo(() => drawer(levels(playing)), [playing])
  return <Moving className="cc-levels" draw={draw} font={FONT} ms={playing ? 150 : 60000} />
}

/** A band of shade that passes over what it covers; it lies in a positioned box. */
export const Shine = () => (
  <span className="cc-shine" aria-hidden>
    <i />
  </span>
)

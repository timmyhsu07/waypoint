// Waypoint's icon and name, drawn four ways. Colors come from --mark-ring and --mark-w (the text color without them).

import { cells, CHARS, DIGITAL, digitalDepth, digitalPath, DRAWN, LETTERS, NAME, PIXELS, RING, W } from './brandShapes'
import './brand.css'

/** The icon in smooth lines. */
export function Mark({ className = '' }: { className?: string }) {
  return (
    <svg className={`bw-mark ${className}`} viewBox="7 7 85 85" aria-hidden="true">
      <path className="bw-ring" d={RING} />
      <path className="bw-w" d={W} />
    </svg>
  )
}

const ring = cells(PIXELS, 'o')
const w = cells(PIXELS, 'w')
/** The icon in 20 x 20 pixels. */
export function MarkPixels({ className = '' }: { className?: string }) {
  return (
    <svg className={`bw-mark ${className}`} viewBox="0 0 20 20" shapeRendering="crispEdges" aria-hidden="true">
      <path className="bw-ring" d={ring} />
      <path className="bw-w" d={w} />
    </svg>
  )
}

/** The icon in characters: two layers, one for each color. */
export function MarkChars({ size, className = '' }: { size: keyof typeof CHARS; className?: string }) {
  return (
    <span className={`bw-chars ${className}`} aria-hidden="true">
      <pre className="bw-ring">{CHARS[size].ring}</pre>
      <pre className="bw-w">{CHARS[size].w}</pre>
    </span>
  )
}

/** The name in one of the drawn faces. */
export function Name({ face, className = '' }: { face: keyof typeof DRAWN; className?: string }) {
  const { box, d } = DRAWN[face]
  return (
    <svg className={`bw-name ${className}`} viewBox={box} aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

const letters = cells(LETTERS, '#')
/** The name in pixel letters. */
export function NamePixels({ className = '' }: { className?: string }) {
  return (
    <svg className={`bw-name ${className}`} viewBox={`0 0 ${LETTERS[0].length} 7`} shapeRendering="crispEdges" aria-hidden="true">
      <path d={letters} />
    </svg>
  )
}

/** The name in retro digital letters: its depth in the ring's color, then its bars. */
export function NameDigital({ className = '' }: { className?: string }) {
  return (
    <svg className={`bw-name bw-digital ${className}`} viewBox={`0 0 ${DIGITAL[0].length + 1} 12`} aria-hidden="true">
      <path className="bw-shadow" d={digitalDepth} />
      <path d={digitalPath} />
    </svg>
  )
}

/** The name in characters. */
export function NameChars({ className = '' }: { className?: string }) {
  return (
    <pre className={`bw-text ${className}`} aria-hidden="true">
      {NAME}
    </pre>
  )
}

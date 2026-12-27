// The pixel wordmark on one canvas.

import { useCallback, useMemo } from 'react'
import { Moving } from './Moving'
import type { Draw } from './motion'
import { wordRests, wordShade, wordSlip, type WordShape } from './wordmark'

/** The wordmark, with a band of shade that crosses it and, now and then, a slipped line. Its face is the text color,
 *  its depth `--word-lo`. */
export function Word({ shape, className }: { shape: WordShape; className: string }) {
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
  return <Moving className={className} draw={draw} rests={rests} cell={2} ms={100} style={{ width: shape.w * 2, height: shape.h * 2 }} />
}

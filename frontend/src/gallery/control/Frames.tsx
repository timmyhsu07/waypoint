// Dev settings › Frame counter: how many times a second the page is drawn, and the longest wait between two drawings.
// Counting keeps the window drawing all the time, so it runs only while the switch is on and the window is in sight.

import { useEffect, useState } from 'react'
import { usePrefs } from '../../prefs'
import { useHidden } from '../kit/motion'
import type { Skin } from './model'

const EVERY_MS = 1000
export type Count = { fps: number; worst: number }

/** Counts from frame times: an answer once a second, null in between. */
export function counter(): (at: number) => Count | null {
  let from = -1
  let last = -1
  let n = 0
  let worst = 0
  return (at) => {
    if (from < 0) {
      from = last = at
      return null
    }
    n++
    worst = Math.max(worst, at - last)
    last = at
    if (at - from < EVERY_MS) return null
    const out = { fps: Math.round((n * 1000) / (at - from)), worst: Math.round(worst) }
    from = at
    n = worst = 0
    return out
  }
}

function Counting({ skin }: { skin: Skin }) {
  const [now, setNow] = useState<Count | null>(null)
  useEffect(() => {
    const count = counter()
    let id = window.requestAnimationFrame(function frame(at) {
      const got = count(at)
      if (got) setNow(got)
      id = window.requestAnimationFrame(frame)
    })
    return () => window.cancelAnimationFrame(id)
  }, [])
  return (
    <div className="cx cx-frames" data-skin={skin} aria-hidden="true">
      {now ? `${now.fps} fps, longest ${now.worst} ms` : 'Counting frames'}
    </div>
  )
}

export function Frames({ skin }: { skin: Skin }) {
  const { frames } = usePrefs()
  const away = useHidden()
  return frames && !away ? <Counting skin={skin} /> : null
}

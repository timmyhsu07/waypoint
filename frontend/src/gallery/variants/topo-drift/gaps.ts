// Topo drift: measures the labels a terrain must keep clear of lines.

import { useLayoutEffect, useState, type RefObject } from 'react'
import type { Rect } from './paint'

/** The boxes of the labels marked `data-gap` inside `ref`, as fractions of it: Terrain cuts a gap in the
 *  lines under each one. Measured after layout, again when `key` (what the labels say) changes. */
export function useGaps(ref: RefObject<HTMLElement | null>, key: string): Rect[] {
  const [gaps, setGaps] = useState<Rect[]>([])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) return
      const f = (v: number) => Math.round(v * 1000) / 1000
      // Line by line, so a wrapped name cuts only what it covers.
      const next = [...el.querySelectorAll<HTMLElement>('[data-gap]')].flatMap((n) => {
        const range = document.createRange()
        range.selectNodeContents(n)
        return [...range.getClientRects()]
          .filter((b) => b.width > 1)
          .map((b) => ({ x0: f((b.left - r.left) / r.width), x1: f((b.right - r.left) / r.width), y0: f((b.top - r.top) / r.height), y1: f((b.bottom - r.top) / r.height) }))
      })
      setGaps((g) => (JSON.stringify(g) === JSON.stringify(next) ? g : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    void document.fonts?.ready.then(measure)
    return () => ro.disconnect()
  }, [ref, key])
  return gaps
}

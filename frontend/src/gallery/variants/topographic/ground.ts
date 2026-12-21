// Topographic: small helpers for a page's ground: an element's size, the ground's color, the tint strength.

import { useLayoutEffect, useRef, useState } from 'react'
import type { Palette, RGB } from './terrain/palette'

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const w = Math.round(el.clientWidth)
      const h = Math.round(el.clientHeight)
      setSize((s) => (s.w === w && s.h === h ? s : { w, h }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

const hexRGB = (s: string): RGB => {
  const n = parseInt(s.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

export function groundRGB(p: Palette): RGB {
  return hexRGB(p.ui['--panel-solid'])
}

/** How strongly the land's colors tint a silhouette: more on Night's dark ground. */
export const tintK = (p: Palette, strong = false) => (p.id === 'night' ? (strong ? 0.85 : 0.55) : strong ? 0.86 : 0.34)


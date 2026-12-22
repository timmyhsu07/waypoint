import { useEffect, useRef } from 'react'
import type { Demo } from '../../useDemo'

/** A page's own keys: only while no field has focus and Search is closed. */
export function useKeys(d: Demo, map: Record<string, () => void>) {
  const latest = useRef(map)
  useEffect(() => {
    latest.current = map
  })
  const closed = !d.state.switcherOpen
  useEffect(() => {
    if (!closed) return
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
      const f = latest.current[e.key.length === 1 ? e.key.toLowerCase() : e.key]
      if (!f) return
      e.preventDefault()
      f()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [closed])
}

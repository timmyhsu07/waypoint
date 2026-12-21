// Contour: small hooks (phone width, reduced motion, a short tween for summit heights).

import { useEffect, useRef, useState } from 'react'

export function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false))
  useEffect(() => {
    if (!window.matchMedia) return
    const m = window.matchMedia(query)
    const onChange = () => setOn(m.matches)
    onChange()
    m.addEventListener('change', onChange)
    return () => m.removeEventListener('change', onChange)
  }, [query])
  return on
}

export const NARROW_QUERY = '(max-width: 760px)'

export function useNarrow(): boolean {
  return useMedia(NARROW_QUERY)
}

export function useReducedMotion(): boolean {
  return useMedia('(prefers-reduced-motion: reduce)')
}

/** Eases a list of numbers toward their targets over `ms` (at once when `on` is false). */
export function useTween(targets: number[], on: boolean, ms = 420): number[] {
  const key = targets.map((t) => t.toFixed(4)).join(',')
  const [vals, setVals] = useState(targets)
  // The values the animation showed last, so the next one starts from there.
  const last = useRef(targets)

  useEffect(() => {
    const to = key.split(',').map(Number)
    if (!on) {
      last.current = to
      return
    }
    const from = last.current
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      const e = 1 - (1 - p) ** 3
      const next = to.map((v, i) => (from[i] ?? v) + (v - (from[i] ?? v)) * e)
      last.current = next
      setVals(next)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [key, on, ms])

  return on ? vals : targets
}

/** The A key focuses a field when nothing else is being typed in and no dialog is open (off in gallery tiles). */
export function useKeyFocus(key: string, ref: { current: HTMLInputElement | null }, active = true) {
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== key) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (document.querySelector('.v-contour [role="dialog"]')) return
      e.preventDefault()
      ref.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [key, ref, active])
}

/** The width of an element in CSS pixels, kept current (0 until measured). */
export function useWidth<T extends HTMLElement>(): [{ current: T | null }, number] {
  const ref = useRef<T | null>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setW(Math.round(el.getBoundingClientRect().width))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

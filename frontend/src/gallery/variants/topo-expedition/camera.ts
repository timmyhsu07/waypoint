// Topo expedition: the camera over the land. A page is a place, so changing page moves the camera; the move
// eases like a damped spring (300 to 500 ms by distance) and is instant under reduced motion.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Pt } from './world'

export type Cam = { x: number; y: number; z: number }
export type Size = { w: number; h: number }
export type Insets = { left: number; right: number; top: number; bottom: number }

export const Z_MIN = 0.3
export const Z_MAX = 2.4
export const clampZ = (z: number) => Math.min(Z_MAX, Math.max(Z_MIN, z))

/** The camera that shows the box inside the free part of the view (the view minus the insets). */
export function fitCam(box: { x0: number; y0: number; x1: number; y1: number }, size: Size, ins: Insets, zMax = 1.8): Cam {
  const aw = Math.max(100, size.w - ins.left - ins.right)
  const ah = Math.max(100, size.h - ins.top - ins.bottom)
  const z = clampZ(Math.min(zMax, aw / (box.x1 - box.x0), ah / (box.y1 - box.y0)))
  const ax = ins.left + aw / 2
  const ay = ins.top + ah / 2
  return { x: (box.x0 + box.x1) / 2 - (ax - size.w / 2) / z, y: (box.y0 + box.y1) / 2 - (ay - size.h / 2) / z, z }
}

export function toScreen(p: Pt, c: Cam, size: Size): Pt {
  return { x: (p.x - c.x) * c.z + size.w / 2, y: (p.y - c.y) * c.z + size.h / 2 }
}

export function toWorld(p: Pt, c: Cam, size: Size): Pt {
  return { x: (p.x - size.w / 2) / c.z + c.x, y: (p.y - size.h / 2) / c.z + c.y }
}

/** Critically damped spring, normalised so it ends exactly at 1. */
const spring = (t: number) => {
  const w = 7
  const end = 1 - (1 + w) * Math.exp(-w)
  return (1 - (1 + w * t) * Math.exp(-w * t)) / end
}

export function useCamera(initial: Cam, instant: boolean) {
  const [cam, setCam] = useState(initial)
  const ref = useRef(initial)
  const raf = useRef(0)

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current)
    raf.current = 0
  }, [])

  const set = useCallback(
    (c: Cam) => {
      stop()
      ref.current = c
      setCam(c)
    },
    [stop],
  )

  const fly = useCallback(
    (to: Cam, size: Size) => {
      stop()
      const from = ref.current
      const dist = Math.hypot((to.x - from.x) * to.z, (to.y - from.y) * to.z) + Math.abs(Math.log(to.z / from.z)) * size.w
      if (instant || dist < 2 || document.hidden) {
        ref.current = to
        setCam(to)
        return
      }
      const ms = Math.min(500, Math.max(300, 300 + dist / 8))
      const t0 = performance.now()
      const lz0 = Math.log(from.z)
      const lz1 = Math.log(to.z)
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / ms)
        const e = spring(k)
        const z = Math.exp(lz0 + (lz1 - lz0) * e)
        // Interpolate the screen centre in screen terms so zoom and pan feel like one motion.
        const c = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, z }
        ref.current = c
        setCam(c)
        raf.current = k < 1 ? requestAnimationFrame(step) : 0
      }
      raf.current = requestAnimationFrame(step)
    },
    [instant, stop],
  )

  useEffect(() => stop, [stop])
  return { cam, ref, set, fly, stop }
}

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [size, setSize] = useState<Size>({ w: 1440, h: 930 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  return { ref, size }
}

export function useReducedMotion() {
  const q = '(prefers-reduced-motion: reduce)'
  const [r, setR] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setR(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return r
}

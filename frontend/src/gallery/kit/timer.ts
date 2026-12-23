// Gallery kit: the focus timer, 25 minutes, with pause. A small store of its own so only the clock on screen
// re-renders each second; it ticks only while running.

import { useSyncExternalStore } from 'react'

export const FOCUS_S = 25 * 60
export type FocusState = { running: boolean; leftS: number; what: string | null }

export function createTimer(onDone: (what: string | null) => void) {
  let s: FocusState = { running: false, leftS: FOCUS_S, what: null }
  let id = 0
  const subs = new Set<() => void>()
  const set = (next: FocusState) => {
    s = next
    window.clearInterval(id)
    if (s.running) id = window.setInterval(tick, 1000)
    subs.forEach((f) => f())
  }
  const tick = () => {
    if (s.leftS > 1) {
      s = { ...s, leftS: s.leftS - 1 }
      subs.forEach((f) => f())
      return
    }
    const what = s.what
    set({ running: false, leftS: FOCUS_S, what: null })
    onDone(what)
  }
  return {
    get: () => s,
    subscribe: (f: () => void) => {
      subs.add(f)
      return () => {
        subs.delete(f)
        if (!subs.size) window.clearInterval(id)
      }
    },
    start: (what?: string) => set({ running: true, leftS: what === undefined ? s.leftS : FOCUS_S, what: what ?? s.what }),
    pause: () => set({ ...s, running: false }),
    reset: () => set({ running: false, leftS: FOCUS_S, what: null }),
  }
}
export type Timer = ReturnType<typeof createTimer>
export const useTimer = (t: Timer) => useSyncExternalStore(t.subscribe, t.get)

// N1 (0.19): Notes is one blank page, the file notes.md. The notes of 0.18 (folders, links, history) are "Old notes": their
// own tab when Dev settings turns it on, and open by themselves when a link or a command asks for one of their pages.

import { useSyncExternalStore } from 'react'

export const BLANK = 'notes.md'
let old = false
const listeners = new Set<() => void>()

/** Whether Notes shows the old notes now. */
export const oldIsOpen = () => old
export function openOld(on: boolean) {
  if (on === old) return
  old = on
  listeners.forEach((f) => f())
}
const on = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
export const useOldOpen = () => useSyncExternalStore(on, oldIsOpen, oldIsOpen)

// Topographic: the A key.

import { useEffect, type RefObject } from 'react'
import type { Demo } from '../../useDemo'

/** The A key focuses a page's add field while no field has focus and the switcher is closed. */
export function useAKey(ref: RefObject<HTMLInputElement | null>, d: Demo) {
  const open = d.state.switcherOpen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (open || e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== 'a') return
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable)) return
      if (!ref.current) return
      e.preventDefault()
      ref.current.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ref, open])
}

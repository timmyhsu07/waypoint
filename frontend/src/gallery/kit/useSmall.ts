// One map for every size: on a small screen a design keeps its map's boxes, lines and words, and only lays them out
// under each other. This says when.

import { useSyncExternalStore } from 'react'

export const PHONE = '(max-width: 720px)'

export function useSmall(query: string = PHONE): boolean {
  return useSyncExternalStore(
    (changed) => {
      const m = window.matchMedia?.(query)
      m?.addEventListener('change', changed)
      return () => m?.removeEventListener('change', changed)
    },
    () => window.matchMedia?.(query).matches ?? false,
    () => false,
  )
}

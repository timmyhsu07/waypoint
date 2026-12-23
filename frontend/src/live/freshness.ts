// 0.12: how old each group of loaded data is, and whether its last reload failed. Pure; useLive feeds it.

import type { Group } from './actions'

export type Fresh = Partial<Record<Group, { at: number; failed: boolean }>>

export function loadedNow(f: Fresh, group: Group, now: number): Fresh {
  const was = f[group]
  if (was && was.at === now && !was.failed) return f
  return { ...f, [group]: { at: now, failed: false } }
}

/** Keeps `at`. A group that never loaded has no old data to date. */
export function loadFailed(f: Fresh, group: Group): Fresh {
  const was = f[group]
  if (!was || was.failed) return f
  return { ...f, [group]: { at: was.at, failed: true } }
}

/** Null unless the last try failed after a good load. */
export function staleText(f: Fresh, group: Group, now: number): string | null {
  const was = f[group]
  if (!was?.failed) return null
  const min = Math.floor((now - was.at) / 60_000)
  if (min < 1) return 'Updated just now'
  if (min < 60) return `Updated ${min} min ago`
  const hours = Math.floor(min / 60)
  if (hours < 24) return `Updated ${hours} h ago`
  const days = Math.floor(hours / 24)
  return `Updated ${days} day${days === 1 ? '' : 's'} ago`
}

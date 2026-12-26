// V7-N4, N5: "+ New page" inside a workspace folder: the page is <dir>/<prefix><title>.md, and a name that is
// taken gets " 2", " 3" (never an overwrite).

import { useSyncExternalStore } from 'react'

const NAME = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,59}$/

/** The two research folders, always on screen. */
export const RESEARCH_DIRS = ['workspaces/research/time-series', 'workspaces/research/glimpse']

/** What a folder is called on screen when it isn't its own name. */
export const FOLDER_LABELS: Record<string, string> = {
  'workspaces/research/time-series': 'Time Series',
  'workspaces/research/glimpse': 'GLIMPSE',
}

/** Folders whose rows get "+ New page". */
export const NEW_PAGE_DIRS = [...RESEARCH_DIRS]

/** N5: Internships and RealTorch hold plain pages, which can start with the date. */
export const DATED_DIRS = ['workspaces/internships', 'workspaces/realtorch']
export const ALL_NEW_PAGE_DIRS = [...NEW_PAGE_DIRS, ...DATED_DIRS]

/** Whether a new page in a workspace's folder starts with its date: one saved setting, for Mono's chip, Settings and
 * where each design's own switch starts. On until it is turned off. */
export const AUTO_DATE_KEY = 'waypoint.notes.autoDate'
const heard = new Set<() => void>()
/** What was picked while storage is off; forgotten on reload. */
let kept = true

export function readAutoDate(): boolean {
  try {
    return window.localStorage.getItem(AUTO_DATE_KEY) !== '0'
  } catch {
    return kept
  }
}

export function saveAutoDate(on: boolean): void {
  kept = on
  try {
    window.localStorage.setItem(AUTO_DATE_KEY, on ? '1' : '0')
  } catch {
    // Kept above.
  }
  heard.forEach((f) => f())
}

const listen = (f: () => void) => {
  heard.add(f)
  return () => void heard.delete(f)
}
export const useAutoDate = (): boolean => useSyncExternalStore(listen, readAutoDate)

/** Local date as YYYY-MM-DD. */
export function today(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** The path for a new page, or null when the title is empty or the name is one the backend would refuse. */
export function newPagePath(dir: string, title: string, taken: string[], prefix = ''): string | null {
  const base = `${prefix}${title.trim().replace(/\.md$/i, '')}`.trim()
  if (!title.trim() || !NAME.test(base) || base.length + 3 > 60) return null
  const has = new Set(taken)
  let name = base
  for (let i = 2; has.has(`${dir}/${name}.md`); i++) {
    name = `${base} ${i}`
    if (name.length + 3 > 60) return null
  }
  return `${dir}/${name}.md`
}

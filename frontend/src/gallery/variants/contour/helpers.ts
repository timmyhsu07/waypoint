// Contour: small pure helpers for the frame and the screens (keys, notes, memory, the week's to dos).

import { SCREENS, type Screen } from '../../demo'
import type { WorkspaceId } from '../../sample'

/** Number keys 1 to 8 pick a screen in the app's order. */
export function screenForKey(key: string): Screen | null {
  const n = Number(key)
  if (!Number.isInteger(n) || key.length !== 1 || n < 1 || n > SCREENS.length) return null
  return SCREENS[n - 1].id
}

/** One step along the screens, wrapping at both ends. */
export function stepScreen(from: Screen, by: number): Screen {
  const i = SCREENS.findIndex((s) => s.id === from)
  return SCREENS[(i + by + SCREENS.length) % SCREENS.length].id
}

/** Memory of the live windows, in GB, to the hundredth. */
export function liveGb(windows: { memGb: number; mode: 'live' | 'asleep' }[]): number {
  return Math.round(windows.filter((w) => w.mode === 'live').reduce((a, w) => a + w.memGb, 0) * 100) / 100
}

/** A note's workspace, from its folder; the week page belongs to none. */
export const FOLDER_WS: Record<string, WorkspaceId> = {
  Research: 'research',
  Academic: 'academic',
  Internships: 'internships',
  RealTorch: 'realtorch',
  Prep: 'prep',
}

const THIS_WEEK = new Set(['Today', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])

/** To dos due Monday to Sunday of this week (stale and undated ones are not). */
export function dueThisWeek<T extends { when: string }>(todos: T[]): T[] {
  return todos.filter((t) => THIS_WEEK.has(t.when))
}

const STOP = new Set(['the', 'and', 'with', 'for', 'run', 'redo', 'log', 'prep', 'review', 'write'])
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))

/**
 * The to dos a note is about: those sharing two words with its title or a checklist line; with none, the to
 * dos of its folder's workspace.
 */
export function linkedTodos<T extends { text: string; ws: WorkspaceId }>(
  note: { title: string; folder: string; blocks: { kind: string; text: string }[] },
  todos: T[],
): T[] {
  const lines = [note.title, ...note.blocks.filter((b) => b.kind === 'check').map((b) => b.text)].map(words)
  const hit = todos.filter((t) => {
    const tw = new Set(words(t.text))
    return lines.some((l) => l.filter((w) => tw.has(w)).length >= 2)
  })
  if (hit.length > 0) return hit
  const ws = FOLDER_WS[note.folder]
  return ws ? todos.filter((t) => t.ws === ws) : []
}

/** "Monday, the fourteenth" style date line for the 14th. */
export function ordinalWord(n: number): string {
  const words = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth']
  return words[n] ?? `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}

/** The Map's right-hand panels, in the app's Control menu order. */
export const PANEL_ORDER = ['stats', 'tokens', 'playing', 'status', 'log']

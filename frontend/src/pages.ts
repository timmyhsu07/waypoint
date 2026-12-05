// K7: the app frame's pages, and when the palette (the M2-M4 switcher) shows over them. Kept pure so the
// rules can be tested without a page.

import type { GoogleStatus } from './api'
import { clock } from './time'

export type PageId = 'inbox' | 'calendar'

/** Built pages only: every control drawn works (design-brief hard rule 2). */
export const PAGES: { id: PageId; label: string }[] = [
  { id: 'inbox', label: 'Inbox' },
  { id: 'calendar', label: 'Calendar' },
]

export const DEFAULT_PAGE: PageId = 'inbox'

export function isPageId(v: unknown): v is PageId {
  return PAGES.some((p) => p.id === v)
}

/** The hotkey shows the palette at its root over the last page, unless the last hide was a hand-off from
 * a page (Original, Google Calendar): then the page comes back as it was. */
export function onShow(state: { page: PageId; handoff: boolean }): { page: PageId; palette: boolean } {
  return { page: state.page, palette: !state.handoff }
}

/** Esc with the palette open belongs to the palette (close actions, back, clear) until its empty root,
 * where it closes the palette; on a page it hides Waypoint. */
export function pageEsc(paletteOpen: boolean, atRoot: boolean, queryEmpty: boolean): 'palette' | 'close-palette' | 'hide' {
  if (!paletteOpen) return 'hide'
  return atRoot && queryEmpty ? 'close-palette' : 'palette'
}

/** ⌘K on a page opens the palette; in the palette it toggles the selected row's actions. */
export function cmdK(paletteOpen: boolean): 'open-palette' | 'actions' {
  return paletteOpen ? 'actions' : 'open-palette'
}

/** The footer's Google line: sign-in trouble first, then a sync in progress, a failed sync, the last sync. */
export function syncLine(g: GoogleStatus | null): { text: string; down: boolean } {
  if (g === null) return { text: 'Backend down', down: true }
  if (!g.connected) {
    if (g.connecting) return { text: 'Signing in to Google', down: false }
    return { text: g.error ?? 'Google not connected', down: true }
  }
  if (g.syncing) return { text: 'Syncing', down: false }
  if (g.last_error) return { text: g.last_error, down: true }
  if (g.last_sync !== null) return { text: `Synced ${clock(new Date(g.last_sync))}`, down: false }
  return { text: '', down: false }
}

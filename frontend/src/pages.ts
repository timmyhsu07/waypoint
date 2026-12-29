// K7: the app frame's pages, and when the palette (the M2-M4 switcher) shows over them. Kept pure so the
// rules can be tested without a page.

import type { GoogleStatus } from './api'
import { clock } from './time'
import type { UiEvent } from './ui'

/** `sync` (Y2) is a page of the older layouts; the designs open their own Sync over the page. */
export type PageId = 'map' | 'today' | 'workspaces' | 'inbox' | 'calendar' | 'prep' | 'notes' | 'models' | 'sync'

/** Built pages only: every control drawn works (design-brief hard rule 2). */
export const PAGES: { id: PageId; label: string }[] = [
  { id: 'map', label: 'Map' },
  { id: 'today', label: 'Today' },
  { id: 'workspaces', label: 'Workspaces' },
  { id: 'notes', label: 'Notes' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'prep', label: 'Prep' },
  { id: 'sync', label: 'Sync' },
  { id: 'models', label: 'Models' },
]

export const DEFAULT_PAGE: PageId = 'today'

export function isPageId(v: unknown): v is PageId {
  return PAGES.some((p) => p.id === v)
}

/** The hotkey shows the palette at its root over the last page, unless the last hide was a hand-off from
 * a page (Original, Google Calendar): then the page comes back as it was. The first show of a day (or after
 * Waypoint loads) is the morning digest: Today, without the palette (A1). */
export function onShow(state: { page: PageId; handoff: boolean; lastDay: string | null; today: string }): {
  page: PageId
  palette: boolean
} {
  if (state.handoff) return { page: state.page, palette: false }
  if (state.lastDay !== state.today) return { page: 'today', palette: false }
  return { page: state.page, palette: true }
}

/** A request to show a page, with what it should open there (a mail thread, a Prep slug, a box). */
export type PageEvent = Extract<UiEvent, { type: 'page' }>
/** What a deep link asks for: a page, or Settings, which opens over the last page. */
export type LinkEvent = PageEvent | { type: 'settings'; open: true }

/** M11, the popup: the page a palette action asked for, as the fields of Waypoint.app's deep link. */
export function appTarget(ev: PageEvent): { page: PageId; id?: string } {
  const id = ev.thread ?? ev.prefill ?? (ev.box !== undefined ? String(ev.box) : undefined)
  return id === undefined ? { page: ev.page } : { page: ev.page, id }
}

const THREAD_ID = /^[A-Za-z0-9_-]{1,64}$/
const SLUG = /^[a-z0-9-]{1,100}$/
const BOX_ID = /^\d{1,9}$/

/** M11, Waypoint.app: a deep link's fields as the page event to run, or null (just show the app). An unknown
 * page opens the Map; an id that isn't right for its page is dropped. */
export function targetEvent(t: { page?: unknown; id?: unknown } | null | undefined): LinkEvent | null {
  if (!t || t.page === undefined || t.page === null) return null
  if (t.page === 'settings') return { type: 'settings', open: true }
  if (!isPageId(t.page)) return { type: 'page', page: 'map' }
  const id = typeof t.id === 'string' ? t.id : ''
  if (t.page === 'inbox' && THREAD_ID.test(id)) return { type: 'page', page: 'inbox', thread: id }
  if (t.page === 'prep' && SLUG.test(id)) return { type: 'page', page: 'prep', prefill: id }
  if (t.page === 'workspaces' && BOX_ID.test(id)) return { type: 'page', page: 'workspaces', box: Number(id) }
  return { type: 'page', page: t.page }
}

/** M11, Waypoint.app: where a show lands. A deep link wins; else the first show of a day (or after a load) is
 * the morning digest on Today (A1); else the page stays. The app never opens the palette by itself. */
export function onAppShow(state: {
  page: PageId
  lastDay: string | null
  today: string
  target: LinkEvent | null
}): PageId {
  if (state.target) return state.target.type === 'settings' ? state.page : state.target.page
  if (state.lastDay !== state.today) return 'today'
  return state.page
}

/** Esc with the palette open belongs to the palette (close actions, back, clear) until its empty root,
 * where it closes the palette; in a page's field (Today's to do) it leaves the field; on a page it hides. */
export function pageEsc(
  paletteOpen: boolean,
  atRoot: boolean,
  queryEmpty: boolean,
  inField = false,
): 'palette' | 'close-palette' | 'hide' | 'blur' {
  if (!paletteOpen) return inField ? 'blur' : 'hide'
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

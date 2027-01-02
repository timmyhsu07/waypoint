// Providers and pages are made once, so they reach the app through one DOM event: open a palette view,
// report a finished action (status, then refresh), finish a pushed view (status, back or home, refresh),
// refuse, pick a theme, go to a page (K7; with a thread, the Inbox shows it; with a prefill, Prep fills its add
// row; with a box, Workspaces selects it), say the palette just opened, or sync Google and start the Google
// sign-in (C5), record a hand-off to Chrome (C6, B4), show a page status, or say a to do changed (D1: Today
// and the palette reload), open Waypoint.app (M11, the popup's Open Waypoint), or start the footer timer on a
// to do (O10). P10: a page event can carry a calendar event (the Calendar shows its week) or a note's path, and
// guide picks the palette's search tab. settings opens a design's Settings over its page, or leaves it (a link).

import type { CalEvent } from './api'
import type { View } from './nav'
import type { MoveEvent } from './popup/move'
import type { PageId } from './pages'
import type { StyleId } from './styles/styles'
import type { ThemeId } from './themes'

const UI_EVENT = 'waypoint:ui'

export type UiEvent =
  | { type: 'open'; view: View }
  | { type: 'done'; status: string }
  | { type: 'finish'; status: string; toRoot: boolean }
  | { type: 'fail'; message: string }
  /** Say something in the palette's status, and do nothing else. */
  | { type: 'note'; text: string }
  /** 0.22, the popup: a window was put in another box, or a save of that came back. */
  | ({ type: 'moved' } & MoveEvent)
  | { type: 'theme'; id: ThemeId }
  | { type: 'style'; id: StyleId }
  | { type: 'page'; page: PageId; thread?: string; prefill?: string; box?: number; event?: CalEvent; path?: string }
  /** `sync`: the Sync page, which opens the same way. */
  | { type: 'settings'; open: boolean; sync?: boolean }
  | { type: 'palette' }
  | { type: 'popup-hidden' }
  | { type: 'sync' }
  | { type: 'connect' }
  | { type: 'handoff'; status: string }
  | { type: 'status'; text: string }
  | { type: 'tasks' }
  | { type: 'open-app' }
  | { type: 'timer'; task: { id: number; title: string } }
  | { type: 'guide'; tab: string }

export function emit(detail: UiEvent): void {
  window.dispatchEvent(new CustomEvent<UiEvent>(UI_EVENT, { detail }))
}

/** Listen for UI events; returns the unsubscribe function. */
export function onUi(fn: (ev: UiEvent) => void): () => void {
  const listener = (e: Event) => fn((e as CustomEvent<UiEvent>).detail)
  window.addEventListener(UI_EVENT, listener)
  return () => window.removeEventListener(UI_EVENT, listener)
}

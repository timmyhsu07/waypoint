// What every design shares (build 0.18): the zoom of the whole page, like a browser tab's, and whether tips show.
// Waypoint.app does the zooming (WKWebView.pageZoom), so the page only gets a bigger or smaller window; the number
// lives here and in the settings. The app connects the store to the settings; the gallery keeps it in memory.

import { useSyncExternalStore } from 'react'
import { inShell, post, shellMode } from './shell'
import { colorPickFrom, lookPickFrom, MATCH, POPUP_COLOR, POPUP_LOOK, type LookPick } from './popup/looks'
import { lookKey, styleFrom } from './styles/styles'

export const PAGE_ZOOM = 'page_zoom'
export const POPUP_ZOOM = 'popup_zoom'
export const TIPS = 'tips'
export const OLD_NOTES = 'dev_old_notes'
export const FRAMES = 'dev_frames'

/** Chrome's steps, in percent. Link.swift lets through the same range. */
export const STEPS = [50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200]

export const nearStep = (z: number): number => STEPS.reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a))
export function zoomStep(z: number, dir: 1 | -1 | 0): number {
  if (dir === 0) return 100
  const at = STEPS.indexOf(nearStep(z)) + dir
  return STEPS[Math.max(0, Math.min(STEPS.length - 1, at))]
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? nearStep(v) : null)

/** The saved zoom. Before 0.18 each design had its own size (70 to 130%): the one of the design that is on carries over. */
export function pageZoomFrom(s: Record<string, unknown>): number {
  const { style } = styleFrom(s)
  return num(s[PAGE_ZOOM]) ?? num(s[style === 'terminal' ? 'app_zoom' : lookKey(style, 'zoom')]) ?? 100
}
export const popupZoomFrom = (s: Record<string, unknown>): number => num(s[POPUP_ZOOM]) ?? 100

/** Cmd with + (or =), − and 0, as in a browser. Null for any other key. */
export function zoomKey(e: { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean }): 1 | -1 | 0 | null {
  if (!e.metaKey || e.ctrlKey || e.altKey) return null
  if (e.key === '+' || e.key === '=') return 1
  if (e.key === '-' || e.key === '_') return -1
  return e.key === '0' ? 0 : null
}

/** Whether this window can zoom its page. A browser tab does that by itself. */
export const canZoom = () => typeof window !== 'undefined' && shellMode() === 'app' && inShell()

/** `asked` counts the zooms asked for by key, menu or click: the box with the percent shows after each. */
type Prefs = { zoom: number; popup: number; popupLook: LookPick; popupColor: string; tips: boolean; oldNotes: boolean; frames: boolean; asked: number }
const START: Prefs = { zoom: 100, popup: 100, popupLook: MATCH, popupColor: MATCH, tips: true, oldNotes: false, frames: false, asked: 0 }
let prefs = START
let save: (key: string, value: number | boolean | string) => void = () => {}
const listeners = new Set<() => void>()

function put(next: Partial<Prefs>) {
  prefs = { ...prefs, ...next }
  // WebKit counts the zoom twice in a font size made of cq units; the styles divide by this.
  if (next.zoom && canZoom()) document.documentElement.style.setProperty('--pz', String(next.zoom / 100))
  listeners.forEach((l) => l())
}

export const usePrefs = (): Prefs =>
  useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => prefs, () => START)

export const zoomNow = () => prefs.zoom
/** The settings were read: take what they say, and tell Waypoint.app its zoom. */
export function loadPrefs(s: Record<string, unknown>) {
  const zoom = pageZoomFrom(s)
  put({ zoom, popup: popupZoomFrom(s), popupLook: lookPickFrom(s), popupColor: colorPickFrom(s), tips: s[TIPS] !== false, oldNotes: s[OLD_NOTES] === true, frames: s[FRAMES] === true })
  if (!canZoom()) return
  post({ type: 'zoom', percent: zoom })
  // Kept from the first read on, or a size from before 0.18 would come back with each change of design.
  if (num(s[PAGE_ZOOM]) === null) save(PAGE_ZOOM, zoom)
}
export function connectPrefs(to: typeof save) {
  save = to
}
export function setZoom(zoom: number) {
  const changed = zoom !== prefs.zoom
  put({ zoom, asked: prefs.asked + 1 })
  if (canZoom()) post({ type: 'zoom', percent: zoom })
  if (changed) save(PAGE_ZOOM, zoom)
}
export const zoomBy = (dir: 1 | -1 | 0) => setZoom(zoomStep(prefs.zoom, dir))
export const showZoom = () => put({ asked: prefs.asked + 1 })
export function setPopupZoom(popup: number) {
  put({ popup })
  save(POPUP_ZOOM, popup)
}
export function setPopupLook(popupLook: LookPick) {
  put({ popupLook })
  save(POPUP_LOOK, popupLook)
}
export function setPopupColor(popupColor: string) {
  put({ popupColor })
  save(POPUP_COLOR, popupColor)
}
export function setTips(tips: boolean) {
  put({ tips })
  save(TIPS, tips)
}
export function setOldNotes(oldNotes: boolean) {
  put({ oldNotes })
  save(OLD_NOTES, oldNotes)
}
export function setFrames(frames: boolean) {
  put({ frames })
  save(FRAMES, frames)
}
/** Tests start from the same place. */
export function resetPrefs() {
  save = () => {}
  put(START)
}

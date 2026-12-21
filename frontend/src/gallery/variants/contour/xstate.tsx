// Contour: the local state the shared demo does not hold (windows closed, locked or filed elsewhere, where the
// Map's boxes and the Workspaces cards sit, the canvases' pan and zoom, to dos edited or deleted, a palette
// request from a box). It lives in the frame, so every screen sees it and a screen change keeps it.

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Demo } from '../../useDemo'
import type { DemoData, WorkspaceId } from '../../sample'

export type View = { x: number; y: number; z: number }
export type Rect = { x: number; y: number; w: number; h: number }
export type TabId = 'workspaces' | 'windows' | 'tabs' | 'todos' | 'inbox' | 'calendar' | 'notes' | 'prep' | 'commands'

export type NotePage = { id: string; title: string; folder: string; text: string; edited: string; gone?: boolean; created?: boolean }

export type Extra = {
  /** True in the gallery, which tells a story with seeded times and counts; false on real data. */
  seeded: boolean
  closed: Record<string, boolean>
  locked: Record<string, boolean>
  moved: Record<string, string>
  boxPos: Record<string, { x: number; y: number }>
  mapView: View
  cardRect: Record<string, Rect>
  boardView: View
  todoEdit: Record<string, string>
  todoGone: Record<string, boolean>
  /** A request to the palette from a box header or a command: which tab and box to open on. */
  ask: { tab?: TabId; box?: string; query?: string } | null
  backendDown: boolean
  googleSynced: string
  /** Workspace names the user closed on the board (cards) and the left-off times. */
  leftAt: Record<string, string>
  openedAt: Record<string, string>
  /** Saved tabs forgotten or opened live are in the demo; these are the Chrome windows that are open. */
  chrome: Record<string, boolean>
  sheetLink: string
  spotify: 'on' | 'idle' | 'closed'
  /** Notes edited, created or deleted here, by page id. */
  notePages: Record<string, NotePage>
  /** Pages whose file changed outside Waypoint. */
  noteExternal: Record<string, boolean>
  links: Record<string, { label: string; url: string }[]>
  /** Saved times for the Recent and Stats tabs. */
  savedAt: Record<string, string>
}

/**
 * The frame's own state at the start. `seeded` is the gallery's story (a closed window, a locked one, times
 * of the last visits); with real data the frame starts without them, and links and "left off" come from the data.
 */
export function initialExtra(data: DemoData, seeded: boolean): Extra {
  return {
    seeded,
    closed: seeded ? { 'prep:1': true } : {},
    locked: seeded ? { 'research:0': true } : {},
    moved: {},
    boxPos: {},
    mapView: { x: 0, y: 0, z: 1 },
    cardRect: {},
    boardView: { x: 0, y: 0, z: 1 },
    todoEdit: {},
    todoGone: {},
    ask: null,
    backendDown: false,
    googleSynced: seeded ? '2 min ago' : '',
    leftAt: seeded ? { research: 'Fri 6:40 PM', academic: 'Sun 9:10 PM', internships: 'Sat 4:15 PM', realtorch: 'Thu 8:00 PM', prep: 'Sun 11:30 AM' } : {},
    openedAt: seeded ? { research: 'Today 9:02 AM', academic: 'Today 9:20 AM', internships: 'Today 1:45 PM', realtorch: 'Mon 10:05 AM', prep: 'Sun 11:00 AM' } : {},
    chrome: seeded ? { research: true, academic: true, internships: true, realtorch: false, prep: false } : {},
    sheetLink: '',
    spotify: 'on',
    notePages: {},
    noteExternal: seeded ? { 'time-series': true } : {},
    links: Object.fromEntries(Object.entries(data.wsLinks).map(([k, v]) => [k, v.map((l) => ({ label: l.label, url: l.url }))])),
    savedAt: {},
  }
}

export type XApi = { x: Extra; set: (patch: Partial<Extra> | ((x: Extra) => Partial<Extra>)) => void }

const Ctx = createContext<XApi | null>(null)

export function XProvider({ children, data, seeded }: { children: ReactNode; data: DemoData; seeded: boolean }) {
  const [x, setX] = useState<Extra>(() => initialExtra(data, seeded))
  const set = useCallback((patch: Partial<Extra> | ((x: Extra) => Partial<Extra>)) => {
    setX((cur) => ({ ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) }))
  }, [])
  const api = useMemo(() => ({ x, set }), [x, set])
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useX(): XApi {
  const v = useContext(Ctx)
  if (!v) throw new Error('XProvider missing')
  return v
}

// ---- windows

export type WinStatus = 'OPEN' | 'HIDDEN' | 'CLOSED'
export type WinRow = {
  key: string
  /** The box it sits in now (it may have been filed elsewhere). */
  ws: string
  origWs: WorkspaceId
  index: number
  app: string
  title: string
  memGb: number
  mode: 'live' | 'asleep'
  status: WinStatus
  space: number
  locked: boolean
}

export const winKey = (ws: string, index: number) => `${ws}:${index}`

/** Every window by the box it sits in, with its status (open, hidden, closed), Space and lock. */
export function windowsByBox(d: Demo, x: Extra): Record<string, WinRow[]> {
  const out: Record<string, WinRow[]> = {}
  d.view.workspaces.forEach((w) => {
    w.windows.forEach((win) => {
      const key = winKey(w.id, win.index)
      const ws = x.moved[key] ?? w.id
      const row: WinRow = {
        key,
        ws,
        origWs: w.id,
        index: win.index,
        app: win.app,
        title: win.title,
        memGb: win.memGb,
        mode: win.mode,
        status: x.closed[key] ? 'CLOSED' : win.mode === 'live' ? 'OPEN' : 'HIDDEN',
        space: 1 + ((win.index + w.id.length) % 3),
        locked: !!x.locked[key],
      }
      ;(out[ws] ??= []).push(row)
    })
  })
  return out
}

export function allWindows(d: Demo, x: Extra): WinRow[] {
  return Object.entries(windowsByBox(d, x))
    .filter(([ws]) => ws !== '_forgotten')
    .flatMap(([, rows]) => rows)
}

/** What clicking a window row does: jump to it, or reopen a closed one. */
export function jumpTo(d: Demo, x: XApi, w: WinRow) {
  if (w.status === 'CLOSED') {
    x.set((cur) => ({ closed: { ...cur.closed, [w.key]: false } }))
    d.doAct('Reopened', `${w.app} window`)
    if (w.mode !== 'live') d.flipWindow(w.origWs, w.index)
  } else if (w.status === 'HIDDEN') d.flipWindow(w.origWs, w.index)
  else d.doAct('Jumped to', `${w.app} window on Space ${w.space}`)
}

export function boxName(d: Demo, id: string): string {
  return d.view.workspaceList.find((w) => w.id === id)?.name ?? d.state.data.workspaces.find((w) => w.id === id)?.name ?? id
}

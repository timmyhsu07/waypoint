// Build 0.11 (DEC3): the hub's live half. In the app `d.hub` holds the real actions (live/hubWork.ts) and the notes
// store (live/hubNotes.ts); what this returns replaces the session versions in hub.ts, so all three designs work on
// real data through the same calls. In the gallery `d.hub` is not there and nothing here runs.

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { Group } from '../../live/actions'
import type { HubMore } from '../../live/hubMore'
import type { HubWork } from '../../live/hubWork'
import type { NotesSnapshot, NotesStore } from '../../live/hubNotes'
import type { Demo } from '../useDemo'
import type { LinkRow, Win, Ws } from './hub'
import { stateWord } from './state'
import { BLANK, openOld } from './blank'
import type { Page } from './notes'
import { FOCUS_S, type FocusState, type Timer } from './timer'
import type { Todo } from './todo'

/** `more` (build 0.12) is what is read or done on demand; the hooks in liveMore.ts read it. */
export type LiveHub = { work: HubWork; notes: NotesStore; more?: HubMore }
/** The live data's groups that have answered at least once; a group not there yet is still loading. */
export type Loads = Partial<Record<Group, 'ready' | 'failed'>>
/** Whether a group of data is there, so an empty list is only called empty once it loaded. Always ready in the gallery. */
export const loadOf = (d: Demo, group: Group): 'loading' | 'ready' | 'failed' => (d.loads ? (d.loads[group] ?? 'loading') : 'ready')

const NO_NOTES: NotesSnapshot = { pages: [], ready: false }
const never = () => () => {}
const noNotes = () => NO_NOTES
/** Shown while the list loads: no path, so nothing can be saved to it. */
const NO_PAGE: Page = { id: '', path: '', title: '', folder: '', edited: '', blocks: [], md: '', rev: 0, loaded: false, state: 'saved' }

/** The app's one focus timer behind the kit's timer calls: `set` takes what the state says, the rest ask the app. */
export function sharedTimer(): Timer & { set: (s: FocusState, act: { toggle: () => unknown; reset: () => unknown }) => void } {
  let s: FocusState = { running: false, leftS: FOCUS_S, what: null }
  let act = { toggle: (): unknown => undefined, reset: (): unknown => undefined }
  const subs = new Set<() => void>()
  return {
    get: () => s,
    subscribe: (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    start: () => {
      if (!s.running) act.toggle()
    },
    pause: () => {
      if (s.running) act.toggle()
    },
    reset: () => act.reset(),
    set: (next, a) => {
      act = a
      if (next.running === s.running && next.leftS === s.leftS && next.what === s.what) return
      s = next
      subs.forEach((f) => f())
    },
  }
}

/** Every workspace with its real windows, closed ones too, each known by the server's id. */
export function liveWorkspaces(d: Demo): Ws[] {
  const v = d.view
  const rows = d.state.data.hubWindows
  return v.workspaceList.map((w) => {
    const index = v.workspaces.findIndex((x) => x.id === w.id)
    const windows = (rows?.[w.id] ?? []).map((x, i): Win => ({ key: String(x.id), app: x.app, title: x.title, memGb: x.memGb, estimated: x.estimated, status: x.status, locked: x.locked, from: { ws: w.id, index: i } }))
    return { id: w.id, name: w.name, sub: v.workspaces[index]?.sub ?? '', fixed: w.fixed, index, word: stateWord(windows), windows, todos: v.todos.filter((t) => t.ws === w.id), tabs: w.tabs, leftOff: w.leftOff }
  })
}

export function useLiveParts(d: Demo, at: { selected: string | null; noteId: string | null; openNote: (id: string | null) => void; oldOpen: boolean }) {
  const live = d.hub
  const { focus, focusWhat, data } = d.state
  const { toggleFocus, resetFocus } = d
  const [timer] = useState(sharedTimer)
  useEffect(() => {
    if (live) timer.set({ running: focus.running, leftS: focus.leftS, what: focusWhat }, { toggle: toggleFocus, reset: resetFocus })
  })

  const snap = useSyncExternalStore(live?.notes.subscribe ?? never, live?.notes.get ?? noNotes)
  const all: Page[] = useMemo(() => snap.pages.map((p) => ({ ...p, blocks: [] })), [snap])
  const pages = useMemo(() => all.filter((p) => p.path !== BLANK), [all])
  const blank = useMemo(() => {
    const p = snap.ready ? all.find((x) => x.path === BLANK) : undefined
    return p ? { ...p, title: BLANK } : NO_PAGE
  }, [all, snap.ready])
  const page = at.oldOpen ? pages.find((p) => p.id === (at.noteId ?? d.view.note.id)) ?? pages[0] ?? NO_PAGE : blank
  // The open page's text loads when it is picked, and again when the file's time changes.
  const { id: pageId, edited } = page
  useEffect(() => {
    if (live && pageId) void live.notes.open(pageId)
  }, [live, pageId, edited])

  const workspaces = useMemo(() => (live ? liveWorkspaces(d) : []), [live, d])
  if (!live) return null

  const { work, notes, more } = live
  const times = Object.entries(data.wsTimes ?? {})
  const timesOf = (k: 'opened' | 'closed'): Record<string, string> => Object.fromEntries(times.flatMap(([ws, t]) => (t[k] ? [[ws, t[k]]] : [])))
  const id = (w: Win) => Number(w.key)
  const linksOf = (ws: string): LinkRow[] => (data.wsLinks[ws] ?? []).map((l) => ({ label: l.label, url: l.url }))
  const mail = new Map(data.mail.map((m) => [m.id, m.unread]))
  return {
    todos: d.view.todos,
    workspaces,
    ws: workspaces.find((w) => w.id === (at.selected ?? d.view.workspace.id)) ?? workspaces[0],
    pages,
    page,
    blank,
    timer,
    /** What Gmail says; opening a thread here does not mark it read there. */
    unread: (m: string) => mail.get(m) ?? false,
    markRead: () => {},
    /** The link is only ever written: what Sheet it points at is never shown (useSheet in liveMore.ts says if one is). */
    canSheet: !!more,
    sheet: '',
    setSheet: (link: string) => {
      if (link.trim()) void more?.linkSheet(link)
    },
    opened: timesOf('opened'),
    closed: timesOf('closed'),
    linksOf,

    openWindow: (w: Win) => void work.openWindow(id(w)),
    flip: (w: Win) => void work.flip(id(w)),
    closeWindow: (w: Win) => void work.closeWindow(id(w)),
    forgetWindow: (w: Win) => void work.forgetWindow(id(w)),
    lockWindow: (w: Win) => void work.lockWindow(id(w)),
    fileWindow: (key: string, to: string) => void work.fileWindow(Number(key), to),

    addWorkspace: (name: string) => void d.addWorkspace(name),
    openAll: (w: Ws) => void work.openAll(w.id),
    closeAll: (w: Ws, note: string) => void work.closeAll(w.id, note),

    editTodo: (t: Todo, line: string) => work.editTodo(t, line),
    todoToday: (t: Todo) => void work.todoToday(t.id),
    deleteTodo: (t: Todo) => void work.deleteTodo(t.id),
    focusOn: (t: Todo) => void d.startTodo(t.id),

    setLinks: (ws: string, rows: LinkRow[]) => {
      const node = data.workspaces.find((w) => w.id === ws)?.nodeId
      if (node !== undefined) void notes.applyLinks(node, linksOf(ws), rows)
    },

    openPage: (p: string) => {
      openOld(p !== BLANK)
      if (p === BLANK) return
      at.openNote(p)
      if (d.view.notes.some((n) => n.id === p)) d.selectNote(p)
    },
    // `rev` says which file text the edit started from; the store refuses a save over a newer one.
    savePage: (p: string, md: string, rev?: number) => void notes.save(p, md, rev ?? -1),
    fileDiffers: (p: string) => all.some((x) => x.id === p && x.state === 'conflict'),
    reloadPage: (p: string) => void notes.reload(p),
    keepMine: (p: string) => void notes.keepMine(p),
    flushNotes: () => notes.flush(),
    addPage: (title: string, _folder: string, path: string) => {
      void notes.create(path, `# ${title}\n`).then((made) => made && (at.openNote(path), openOld(true)))
    },
    deletePage: (p: Page) => {
      if (p.path === BLANK) return
      at.openNote(null)
      void notes.remove(p.path)
    },
    linksHere: (p: Page) => {
      const from = snap.pages.find((x) => x.id === p.id)?.backlinks ?? []
      return pages.filter((x) => x.id !== p.id && from.includes(x.path))
    },
  }
}

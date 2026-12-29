// Gallery kit: the shared demo state plus what a full design keeps itself, as one object the pages read. The kit
// (useDemo) holds the sample day; closing, locking and filing windows, editing to dos, links and pages are kept
// here for the session, and each writes the status line through the kit like any other action. In the live app
// hubLive.ts replaces those with the real ones.

import { useCallback, useMemo, useState } from 'react'
import { mails, notePanels, week, type DemoView } from '../demo'
import type { WorkspaceId } from '../sample'
import type { Demo } from '../useDemo'
import { useLiveParts } from './hubLive'
import { BLANK, openOld, useOldOpen } from './blank'
import { linksOut, toMarkdown, type Page } from './notes'
import { stateWord } from './state'
import { createTimer, type Timer } from './timer'
import { readLine, type Boxes, type Todo } from './todo'

export { stateWord }

export type WinStatus = 'open' | 'asleep' | 'closed'
export type Win = { key: string; app: string; title: string; memGb: number; estimated?: boolean; status: WinStatus; locked: boolean; from: { ws: WorkspaceId; index: number } }
export type Ws = {
  id: string
  name: string
  sub: string
  fixed: boolean
  /** Its place in the kit's list; -1 for one made here. */
  index: number
  word: string
  windows: Win[]
  todos: Todo[]
  tabs: DemoView['workspaceList'][number]['tabs']
  leftOff: string
}
export type LinkRow = { label: string; url: string }

type WinEdit = { closed?: boolean; gone?: boolean; locked?: boolean; ws?: string }
type Local = {
  win: Record<string, WinEdit>
  todo: Record<string, Partial<Pick<Todo, 'text' | 'ws' | 'when' | 'length' | 'urgent'>>>
  todoGone: Record<string, boolean>
  links: Record<string, LinkRow[]>
  text: Record<string, string>
  saved: Record<string, string>
  pages: Page[]
  pageGone: Record<string, boolean>
  noteId: string | null
  opened: Record<string, string>
  closed: Record<string, string>
  sheet: string
  selected: string | null
  /** Mail opened this session; the rest reads as unread. */
  read: Record<string, boolean>
  /** The file's text after Keep mine wrote it. */
  file: Record<string, string>
  /** A review whose form Prep should open. */
  attempt: string | null
}
/** A page of the session is always loaded and saved. */
const HERE = { rev: 0, loaded: true, state: 'saved' } as const
const EMPTY: Local = { win: {}, todo: {}, todoGone: {}, links: {}, text: {}, saved: {}, pages: [], pageGone: {}, noteId: null, opened: {}, closed: {}, sheet: '', selected: null, read: {}, file: {}, attempt: null }

/** The to dos with this session's edits and deletions. */
export function editTodos(v: DemoView, l: Pick<Local, 'todo' | 'todoGone'>): Todo[] {
  const name = (id: string) => v.workspaces.find((w) => w.id === id)?.name ?? id
  return v.todos.filter((t) => !l.todoGone[t.id]).map((t) => {
    const e = l.todo[t.id]
    return e ? { ...t, ...e, wsName: name(e.ws ?? t.ws) } : t
  })
}

/** Every workspace with its windows where they are filed now. */
export function buildWorkspaces(v: DemoView, l: Pick<Local, 'win' | 'todo' | 'todoGone'>): Ws[] {
  const todos = editTodos(v, l)
  const wins = v.workspaces.flatMap((w) =>
    w.windows.map((x): Win & { ws: string } => {
      const key = `${w.id}:${x.index}`
      const e = l.win[key] ?? {}
      return { key, app: x.app, title: x.title, memGb: x.memGb, estimated: x.estimated && !e.closed, status: e.closed ? 'closed' : x.mode === 'live' ? 'open' : 'asleep', locked: !!e.locked, from: { ws: w.id, index: x.index }, ws: e.ws ?? w.id }
    }),
  )
  return v.workspaceList.map((w) => {
    const index = v.workspaces.findIndex((x) => x.id === w.id)
    const windows = wins.filter((x) => x.ws === w.id && !l.win[x.key]?.gone)
    return { id: w.id, name: w.name, sub: v.workspaces[index]?.sub ?? '', fixed: w.fixed, index, word: stateWord(windows), windows, todos: todos.filter((t) => t.ws === w.id), tabs: w.tabs, leftOff: w.leftOff }
  })
}

export function useHub(d: Demo) {
  const v = d.view
  const [l, setL] = useState<Local>(EMPTY)
  const patch = useCallback((f: (l: Local) => Partial<Local>) => setL((x) => ({ ...x, ...f(x) })), [])
  const { doAct } = d
  const [timer] = useState<Timer>(() => createTimer((what) => doAct('Finished', what ? `focus on ${what}` : 'focus')))

  const workspaces = useMemo(() => buildWorkspaces(v, l), [v, l])
  const todos = useMemo(() => editTodos(v, l), [v, l])
  const boxes: Boxes = useMemo(() => v.workspaces.map((w, i) => ({ id: i + 1, name: w.name })), [v.workspaces])
  const selectedId = l.selected && workspaces.some((w) => w.id === l.selected) ? l.selected : v.workspace.id
  const ws = workspaces.find((w) => w.id === selectedId) ?? workspaces[0]

  const pages: Page[] = useMemo(
    () =>
      [...v.notes.map((n) => ({ ...n, path: v.notePaths[n.id] ?? `${n.id}.md`, md: toMarkdown(n.blocks), ...HERE })), ...l.pages]
        .filter((p) => !l.pageGone[p.id])
        .map((p) => ({ ...p, md: l.text[p.id] ?? p.md, edited: l.saved[p.id] ?? p.edited })),
    [v.notes, v.notePaths, l.pages, l.pageGone, l.text, l.saved],
  )
  // This week whatever week the Calendar is turned to: Today and the Map always read the day itself.
  const { addedEvents, data } = d.state
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const events = useMemo(() => week({ ...d.state, weekOffset: 0 }).events, [addedEvents, data])
  const blank: Page = { id: BLANK, path: BLANK, title: BLANK, folder: '', blocks: [], ...HERE, md: l.text[BLANK] ?? d.state.data.blank ?? '', edited: l.saved[BLANK] ?? '' }
  const oldOpen = useOldOpen()
  const page = oldOpen ? pages.find((p) => p.id === (l.noteId ?? v.note.id)) ?? pages[0] : blank

  const editWin = (key: string, e: WinEdit) => patch((x) => ({ win: { ...x.win, [key]: { ...x.win[key], ...e } } }))
  const winOf = (key: string) => workspaces.flatMap((w) => w.windows).find((w) => w.key === key)
  const fileText = (id: string): string => {
    if (id === BLANK) return l.file[id] ?? d.state.data.blank ?? ''
    const n = v.notes.find((x) => x.id === id)
    return l.file[id] ?? (n ? toMarkdown(n.blocks) : (pages.find((p) => p.id === id)?.md ?? ''))
  }
  const nameOf = (id: string) => workspaces.find((w) => w.id === id)?.name ?? id

  const session = {
    v,
    todos,
    workspaces,
    ws,
    boxes,
    /** The old notes: every page but the blank one. */
    pages,
    /** The page that is open: the blank one, or one of the old notes. */
    page,
    blank,
    events,
    /** Whether the internships Sheet can be linked here; live that is the page's own job (Page tools). */
    canSheet: true,
    /** Every thread, whichever Inbox tab is open. */
    mail: mails({ ...d.state, mailFilter: 'all' }),
    unread: (id: string) => !l.read[id],
    markRead: (id: string) => patch((x) => (x.read[id] ? {} : { read: { ...x.read, [id]: true } })),
    timer,
    attempt: l.attempt,
    logAttempt: (problem: string | null) => patch(() => ({ attempt: problem })),
    opened: l.opened,
    closed: l.closed,
    sheet: l.sheet,
    /** A workspace's website links (the kit gives them through one of its notes). */
    linksOf: (id: string): LinkRow[] => {
      const n = v.notes.find((x) => x.folder === nameOf(id))
      return l.links[id] ?? (n ? notePanels({ ...d.state, noteId: n.id }).links : [])
    },

    // ---- windows
    /** Goes to an open window; wakes a sleeping one; reopens a closed one. */
    openWindow: (w: Win) => {
      if (w.status === 'closed') {
        editWin(w.key, { closed: false })
        doAct('Reopened', w.title)
      } else if (w.status === 'asleep') d.flipWindow(w.from.ws, w.from.index)
      else doAct('Went to', `${w.app}, ${w.title}`)
    },
    /** Sleeps an open window, or wakes one. */
    flip: (w: Win) => {
      if (w.status === 'closed') {
        editWin(w.key, { closed: false })
        doAct('Reopened', w.title)
      } else if (w.locked && w.status === 'open') doAct('Kept', `${w.title}, it is locked`)
      else d.flipWindow(w.from.ws, w.from.index)
    },
    closeWindow: (w: Win) => {
      editWin(w.key, { closed: true })
      doAct('Closed', w.title)
    },
    forgetWindow: (w: Win) => {
      editWin(w.key, { gone: true })
      doAct('Forgot', w.title)
    },
    lockWindow: (w: Win) => {
      editWin(w.key, { locked: !w.locked })
      doAct(w.locked ? 'Unlocked' : 'Locked', w.title)
    },
    fileWindow: (key: string, to: string) => {
      const w = winOf(key)
      if (!w) return
      editWin(key, { ws: to })
      doAct('Filed', `${w.title} to ${nameOf(to)}`)
    },

    // ---- workspaces
    select: (id: string) => {
      patch(() => ({ selected: id }))
      const i = v.workspaces.findIndex((w) => w.id === id)
      if (i >= 0) d.selectWorkspace(i)
    },
    addWorkspace: (name: string) => {
      const id = `w${d.state.wsExtra.length + 1}`
      d.addWorkspace(name)
      patch(() => ({ selected: id }))
    },
    openAll: (w: Ws) => {
      patch((x) => ({ win: { ...x.win, ...Object.fromEntries(w.windows.map((y) => [y.key, { ...x.win[y.key], closed: false }])) }, opened: { ...x.opened, [w.id]: v.now.time } }))
      for (const y of w.windows) if (!v.workspaces.find((z) => z.id === y.from.ws)?.windows.some((q) => q.index === y.from.index && q.mode === 'live')) d.flipWindow(y.from.ws, y.from.index)
      doAct('Opened', `${w.name}: its windows, ChatGPT and Claude`)
    },
    closeAll: (w: Ws, note: string) => {
      d.closeWorkspace(w.id, note)
      patch((x) => ({ closed: { ...x.closed, [w.id]: v.now.time } }))
    },

    // ---- to dos
    editTodo: (t: Todo, line: string): string | null => {
      const r = readLine(line, boxes, v.now.iso)
      if (!r.ok) return r.error
      const to = v.workspaces.find((w) => w.name === r.typed.box)?.id ?? t.ws
      patch((x) => ({ todo: { ...x.todo, [t.id]: { text: r.typed.title, ws: to, when: r.typed.when ?? (/late|stale/i.test(t.when) ? t.when : 'No date'), length: r.typed.length, urgent: r.typed.urgent } } }))
      doAct('Changed', r.typed.title)
      return null
    },
    todoToday: (t: Todo) => {
      patch((x) => ({ todo: { ...x.todo, [t.id]: { ...x.todo[t.id], when: 'Today' } } }))
      doAct('Moved', `${t.text} to today`)
    },
    deleteTodo: (t: Todo) => {
      patch((x) => ({ todoGone: { ...x.todoGone, [t.id]: true } }))
      doAct('Deleted', t.text)
    },
    /** Adds a line, filed under `box` unless it names one. */
    addTodo: (line: string, box?: string, day?: string) => {
      const r = readLine(line, boxes, v.now.iso)
      const extra = [box && r.ok && !r.typed.box ? `#${box.replace(/\s+/g, '')}` : '', day && r.ok && !r.typed.when ? day : ''].filter(Boolean)
      d.addTodo([line, ...extra].join(' '))
    },
    focusOn: (t: Todo) => {
      timer.start(t.text)
      doAct('Started', `focus on ${t.text}`)
    },

    // ---- links, sheet
    setLinks: (id: string, rows: LinkRow[], verb: string, what: string) => {
      patch((x) => ({ links: { ...x.links, [id]: rows } }))
      doAct(verb, what)
    },
    setSheet: (sheet: string) => {
      patch(() => ({ sheet }))
      doAct(sheet ? 'Linked' : 'Unlinked', 'the internships Sheet')
    },

    // ---- pages
    openPage: (id: string) => {
      openOld(id !== BLANK)
      if (id === BLANK) return
      patch(() => ({ noteId: id }))
      if (v.notes.some((n) => n.id === id)) d.selectNote(id)
    },
    /** `rev` is the page's rev when the editor opened. */
    savePage: (id: string, md: string, _rev?: number) => patch((x) => ({ text: { ...x.text, [id]: md }, saved: { ...x.saved, [id]: v.now.time } })),
    /** True when the file differs from the page (in the gallery, saves never reach the file, so the two can). */
    fileDiffers: (id: string): boolean => fileText(id) !== (id === BLANK ? blank : pages.find((p) => p.id === id))?.md,
    /** Takes the file's text. */
    reloadPage: (id: string) => patch((x) => ({ text: { ...x.text, [id]: fileText(id) }, saved: { ...x.saved, [id]: v.now.time } })),
    /** Writes this page over the file. */
    keepMine: (id: string) => patch((x) => ({ file: { ...x.file, [id]: (id === BLANK ? blank : pages.find((p) => p.id === id))?.md ?? '' } })),
    /** Settles when nothing is being saved; editors run it when the window hides (flush.ts). */
    flushNotes: (): Promise<void> => Promise.resolve(),
    addPage: (title: string, folder: string, path: string) => {
      const id = `p${l.pages.length + 1}`
      patch((x) => ({ pages: [...x.pages, { id, title, folder, path, edited: v.now.time, blocks: [], md: '', ...HERE }], noteId: id }))
      openOld(true)
      doAct('Added', `page ${title}`)
    },
    deletePage: (p: Page) => {
      if (p.id === BLANK) return
      patch((x) => ({ pageGone: { ...x.pageGone, [p.id]: true }, noteId: null }))
      doAct('Deleted', `page ${p.title}`)
    },
    linksHere: (p: Page) => pages.filter((x) => x.id !== p.id && linksOut(x.md).includes(p.title)),
  }
  const live = useLiveParts(d, { selected: l.selected, noteId: l.noteId, openNote: (id) => patch(() => ({ noteId: id })), oldOpen })
  return live ? { ...session, ...live } : session
}
export type Hub = ReturnType<typeof useHub>

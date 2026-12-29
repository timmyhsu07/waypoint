// Code editor direction: the building blocks every file is made of. A line is a list of segments; a segment's
// `a` names an action ("todo:t1", "ws:0", "go:today"...) and `h` a hover peek; adjacent segments with the same
// action become one button in index.tsx. A line can be a CodeLens (`lens`, drawn small above the code, without
// a line number) and carry a git gutter mark (`mark`) for what changed this session. Pure, no React.

import type { Group } from '../../../live/actions'
import { clockOf, initialState, type DemoState } from '../../demo'
import { hourLabel12, type DemoData, type SampleEvent, type WorkspaceId } from '../../sample'
import type { Hub } from '../../kit/hub'
import type { Demo } from '../../useDemo'
import { spaceOf } from './extras'
import type { Cols } from './layout'

export type View = Demo['view']
export type Mark = 'add' | 'mod'
export type Seg = { t: string; c?: string; a?: string; h?: string }
export type Slot =
  | 'addTodo' | 'editTodo' | 'addWsTodo' | 'addProblem' | 'closeNote' | 'weekTodo' | 'newWs' | 'renameWs' | 'sheet' | 'apiKey'
  | 'newNote' | 'newPage' | 'linkAdd' | 'mailBody' | 'problemNote'
/** `id` anchors a line (the Problems panel jumps to it). `due`: days left, for the sign at its end. `hang`: a row that wraps only because the pane is narrow. */
export type Line = { s: Seg[]; wrap?: boolean; hang?: boolean; slot?: Slot; lens?: boolean; mark?: Mark; id?: string; due?: number }
export type Crumb = { t: string; a?: string }
export type Doc = { file: string; crumbs: Crumb[]; lines: Line[]; fit?: boolean; source?: boolean; canvas?: 'map' | 'board' }

/** The Map's right-hand panels (the app's Control [+]): each is a block of stats.json. */
export type Panels = { stats: boolean; tokens: boolean; playing: boolean; status: boolean; log: boolean }

export type Place = { x: number; y: number; w?: number; h?: number }
export type Verdict = 'Accepted' | 'Not accepted' | 'Hint'
export type Link = { label: string; url: string; site: string }
export type NewPage = { id: string; title: string; path: string }

/** More editor state that lives in the variant: canvas places, local window and to do edits, open panels. */
export type Extra = {
  /** Map and board zoom, percent (25 to 200). */
  zoom: number
  bzoom: number
  /** Where boxes, the hub and board cards were moved or resized to, by id (offsets in cells). */
  place: Record<string, Place>
  closedWin: Record<string, boolean>
  lockedWin: Record<string, boolean>
  movedWin: Record<string, WorkspaceId>
  spotify: 'on' | 'idle' | 'off'
  tokRange: 7 | 14 | 30
  tokDay: number | null
  editTodo: string | null
  todoGone: Record<string, boolean>
  todoText: Record<string, string>
  reviewOpen: string | null
  verdict: Verdict
  conf: number
  addVerdict: Verdict
  addConf: number
  noteView: string | null
  writeAsk: boolean
  acctOpen: string | null
  jobOpen: string | null
  renaming: boolean
  deleting: boolean
  /** Demo switches: the backend is down; the open note changed outside Waypoint. */
  down: boolean
  outside: boolean
  images: boolean
  pages: NewPage[]
  goneNotes: Record<string, boolean>
  noteDelete: boolean
  linkAdd: boolean
  linkEdit: number | null
  links: Partial<Record<string, Link[]>>
  /** An added workspace shown in the editor instead of the five fixed ones. */
  extraSel: string | null
  /** A page made here that is open in Notes (the shared state only knows the sample pages). */
  openPage: string | null
  /** The day picked on the calendar (0 is Monday of the shown week). */
  pickDay: number | null
  /** Auto-date for a new page in a workspace folder. */
  newPageDate: boolean
  /** The notes tree: folders by date (year, month, week) or by workspace. */
  treeView: 'dates' | 'workspaces'
  /** The Sheet link, once saved. */
  sheet: string
  /** What waits for a second click before it goes: a to do's id, or `tab:`, `link:`, `model:`, `key`. */
  delAsk: string | null
  /** The job whose list of models is open. */
  modelPick: string | null
  /** Live: the window (server id) whose "file to" row is open. */
  winFile: string | null
}

export const defaultExtra = (): Extra => ({
  zoom: 100, bzoom: 100, place: {}, closedWin: {}, lockedWin: {}, movedWin: {}, spotify: 'on', tokRange: 14, tokDay: null,
  editTodo: null, todoGone: {}, todoText: {}, reviewOpen: null, verdict: 'Accepted', conf: 3, addVerdict: 'Accepted', addConf: 3,
  noteView: null, writeAsk: false, acctOpen: null, jobOpen: null, renaming: false, deleting: false, down: false, outside: false,
  images: false, pages: [], goneNotes: {}, noteDelete: false, linkAdd: false, linkEdit: null, links: {}, extraSel: null, openPage: null, pickDay: null, newPageDate: true, treeView: 'dates', sheet: '', delAsk: null, modelPick: null, winFile: null,
})

/** Editor state that lives in the variant, not in the shared demo. */
export type Ui = {
  x: Extra
  /** Map boxes unfolded to show their window rows. */
  folds: WorkspaceId[]
  panels: Panels
  noteMode: 'edit' | 'preview'
  /** The open note's markdown, as edited here (nothing is written anywhere). */
  noteText: string
  /** Seed text of the open note, to mark the lines that changed. */
  noteSeed: string
  noteDirty: boolean
  noteSavedAt: string | null
  /** The one-line note field for Close is open. */
  closing: boolean
  /** Folded folders in the notes tree, by path. */
  tree: Record<string, boolean>
  /** The headings of Today that are closed, by name. */
  closed: string[]
}
/** `live`: the live app's data: hide what it can't back (invented calendar names, places, usage numbers). `more`: the app
 * can read threads and problem notes and open things. `load` and `stale`: whether a group of data is there, and how old
 * it is when its last reload failed; both absent in the gallery. */
export type Ctx = {
  view: View; state: DemoState; narrow: boolean; ui: Ui; live?: boolean; more?: boolean; load?: (g: Group) => LoadState; stale?: (g: Group) => string | null
  /** Live with the app's actions behind it (kit/hub.ts); absent in the gallery, which keeps its own session state. */
  hub?: Hub
  /** Live: when the open page was last committed, in words; whether the internships Sheet is linked (null: not read). */
  committed?: string | null
  sheetLinked?: boolean | null
  /** The characters each file has at the chosen text size (layout.ts); absent on phones and in tests: no limit. */
  cols?: Cols
  /** Off: the comments that explain a page are left out (their class is `tip`). */
  tips?: boolean
}

export type LoadState = 'loading' | 'ready' | 'failed'
export const loadState = (ctx: Ctx, g: Group): LoadState => ctx.load?.(g) ?? 'ready'
/** Words for "there is nothing", only once the group loaded. */
export const emptyWord = (ctx: Ctx, g: Group, words: string) => ({ ready: words, loading: 'loading', failed: "couldn't load" })[loadState(ctx, g)]
/** The line for an empty list: `ready` once loaded, else that it is loading, or failed with a retry. */
export function emptySegs(ctx: Ctx, g: Group, ...ready: Seg[]): Seg[] {
  const st = loadState(ctx, g)
  if (st === 'ready') return ready
  return st === 'loading' ? [s('  // loading', 'com')] : [s("  // couldn't load  ", 'hot'), s('▸ retry', 'lens', `retry:${g}`)]
}
/** A problem's slug, from its review or the log; live data only. */
export const slugOf = (data: DemoData, problem: string) =>
  data.reviews.find((r) => r.problem === problem)?.slug ?? data.attempts.find((a) => a.problem === problem && a.slug)?.slug

export const DEFAULT_PANELS: Panels = { stats: true, tokens: true, playing: true, status: true, log: false }

// ---- small helpers

export const s = (t: string, c = '', a = '', h = ''): Seg => {
  const g: Seg = { t, c }
  if (a) g.a = a
  if (h) g.h = h
  return g
}
export const ln = (...segs: Seg[]): Line => ({ s: segs })
export const blank = (): Line => ({ s: [] })
export const prose = (t: string, c = 'txt'): Line => ({ s: [{ t, c }], wrap: true })
/** A CodeLens: small chrome text above the line it acts on. */
export const lens = (...segs: Seg[]): Line => ({ s: segs, lens: true })
export const marked = (l: Line, m: Mark | undefined): Line => (m ? { ...l, mark: m } : l)
export const lc = (x: string) => x.toLowerCase()
/** "7:00 pm": the app's 12-hour times, in this direction's lowercase. */
export const t12 = (h: number) => lc(hourLabel12(h))
export const t12c = (h: number) => lc(hourLabel12(h, true))
export const pad = (x: string, n: number) => x + ' '.repeat(Math.max(0, n - len(x)))
export const len = (x: string) => Array.from(x).length
const KNOWN_WS = new Set(['research', 'academic', 'internships', 'realtorch', 'prep'])
/** A workspace's color class; one the design has no color for reads as dim. */
export const wsCls = (id: WorkspaceId) => (KNOWN_WS.has(id) ? `w-${id}` : 'w-other')
export const wsIndex = (data: DemoData, id: WorkspaceId) => data.workspaces.findIndex((w) => w.id === id)
export const mm = (x: string) => x.padStart(5, '0')
export const key = (x: string) => lc(x).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
/** Text and its padding as two segments, so a strikethrough stops at the words. */
export const padded = (t: string, n: number, c: string, a = ''): Seg[] => [s(t, c, a), s(' '.repeat(Math.max(0, n - len(t))), '', a)]
/** Lens buttons separated by a dim " · ", like VS Code's CodeLens row. */
export function lensRow(indent: string, items: (Seg | null | false)[]): Line {
  const out: Seg[] = [s(indent)]
  items.filter((x): x is Seg => !!x).forEach((g, i) => {
    if (i) out.push(s('  ·  ', 'faint'))
    out.push(g)
  })
  return lens(...out)
}

/** Cut at a word and add an ellipsis, like the draft's builder. */
export function trunc(t: string, n: number): string {
  if (len(t) <= n) return t
  let cut = Array.from(t).slice(0, n - 1).join('')
  const sp = cut.lastIndexOf(' ')
  if (sp > n / 2) cut = cut.slice(0, sp)
  return cut.replace(/[,·\s]+$/, '') + '…'
}

export function bar(frac: number, cells: number, on = '█', off = '░'): string {
  const k = Math.max(0, Math.min(cells, Math.round(frac * cells)))
  return on.repeat(k) + off.repeat(cells - k)
}

const SPARK = '▁▂▃▄▅▆▇█'
export function spark(vals: number[]): string {
  const m = Math.max(1e-9, ...vals)
  return vals.map((v) => SPARK[Math.max(0, Math.min(7, Math.floor((v / m) * 7.999)))]).join('')
}

/** Columns a line takes (code points). */
export function lineWidth(l: Line): number {
  return l.s.reduce((n, g) => n + len(g.t), 0)
}

/** Rows longer than the pane go on to a second line instead of off its edge. */
export function wrapTo(lines: Line[], cols: number): Line[] {
  return lines.map((l) => (l.wrap || l.lens || l.slot || len(l.s.map((g) => g.t).join('').trimEnd()) <= cols ? l : { ...l, wrap: true, hang: true }))
}

// ---- a character grid that becomes colored, clickable segments (the map)

export class Grid {
  readonly w: number
  readonly h: number
  private ch: string[][]
  private cl: string[][]
  private ac: string[][]

  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.ch = Array.from({ length: h }, () => Array<string>(w).fill(' '))
    this.cl = Array.from({ length: h }, () => Array<string>(w).fill(''))
    this.ac = Array.from({ length: h }, () => Array<string>(w).fill(''))
  }

  put(x: number, y: number, text: string, c = '', a = '') {
    Array.from(text).forEach((g, i) => {
      if (x + i >= 0 && x + i < this.w && y >= 0 && y < this.h) {
        this.ch[y][x + i] = g
        this.cl[y][x + i] = c
        this.ac[y][x + i] = a
      }
    })
  }

  hline(x0: number, x1: number, y: number, c: string, g = '─') {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.put(x, y, g, c)
  }

  vline(x: number, y0: number, y1: number, c: string, g = '│') {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) this.put(x, y, g, c)
  }

  box(x: number, y: number, w: number, h: number, c: string, double = false) {
    const [tl, tr, bl, br, hz, vt] = double ? ['╔', '╗', '╚', '╝', '═', '║'] : ['┌', '┐', '└', '┘', '─', '│']
    this.put(x, y, tl + hz.repeat(w - 2) + tr, c)
    this.put(x, y + h - 1, bl + hz.repeat(w - 2) + br, c)
    for (let yy = y + 1; yy < y + h - 1; yy++) {
      this.put(x, yy, vt, c)
      this.put(x + w - 1, yy, vt, c)
      this.put(x + 1, yy, ' '.repeat(w - 2))
    }
  }

  charAt(x: number, y: number): string {
    return this.ch[y]?.[x] ?? ' '
  }

  lines(): Line[] {
    return this.ch.map((row, y) => {
      let n = row.length
      while (n > 0 && row[n - 1] === ' ' && !this.ac[y][n - 1]) n--
      const segs: Seg[] = []
      let x = 0
      while (x < n) {
        const c = this.cl[y][x]
        const a = this.ac[y][x]
        let x2 = x
        while (x2 < n && this.cl[y][x2] === c && this.ac[y][x2] === a) x2++
        segs.push(s(row.slice(x, x2).join(''), c, a))
        x = x2
      }
      return { s: segs }
    })
  }
}

// ---- shared facts

/** A workspace's to dos in the sample's order (added ones last), with their state. */
export function wsTodos(ctx: Ctx, id: WorkspaceId) {
  const byId = new Map(ctx.view.todos.map((t) => [t.id, t]))
  return [...ctx.state.data.todos, ...ctx.state.added].filter((t) => t.ws === id).map((t) => byId.get(t.id) ?? { ...t, wsName: id })
}

export function urgentOpen(ctx: Ctx) {
  return ctx.view.todos.filter((t) => t.urgent && !t.done)
}

/** What focus is for: the to do the timer was started from, else the first open one due today, else the first. */
export function focusTarget(ctx: Ctx): string {
  if (ctx.view.focus.running && ctx.view.focus.what) return ctx.view.focus.what
  const open = ctx.view.todos.filter((t) => !t.done)
  return (open.find((t) => t.when === 'Today') ?? open[0])?.text ?? 'no open to do'
}

/** The shown moment in this design's words: the clock plus weekday and short and long dates. */
export function nowOf(data: DemoData) {
  const c = clockOf(data.now)
  const d = new Date(data.now)
  const weekday = d.toLocaleString('en-US', { weekday: 'long' })
  const month = d.toLocaleString('en-US', { month: 'long' })
  return { ...c, weekday, dateShort: `${weekday.slice(0, 3)} ${c.date} ${month.slice(0, 3)}`, dateLong: `${weekday}, ${c.date} ${month}` }
}

/** The next event today after now. The gallery falls back to the last one; live there is none then (see noNext). */
export const nextEvent = (data: DemoData): SampleEvent | undefined => {
  const hour = clockOf(data.now).hour
  return data.events.find((e) => e.start > hour) ?? (data.otherWeeks ? undefined : data.events[data.events.length - 1])
}
/** Words for no next event: the day may have had some. */
export const noNext = (data: DemoData) => (data.events.length ? 'nothing more today' : 'no events')

export const stateGlyph = (w: View['workspace']) => (w.state === 'Live' ? '●' : w.state === 'Hidden' ? '○' : '◐')
/** "◐ mixed": the app's state word with its shape. */
export const wsState = (w: View['workspace']) => `${stateGlyph(w)} ${lc(w.state)}`

/** Mail that still needs a reply. */
export function repliesWaiting(ctx: Ctx): number {
  return ctx.state.data.mail.filter((m) => m.needsReply).length
}

export function overdueReviews(ctx: Ctx): number {
  return ctx.view.reviews.filter((r) => r.due.includes('late') && !r.reviewed).length
}

/** Hours to the next event, as "1 h 40 min". */
export function untilNext(data: DemoData): string {
  const ev = nextEvent(data)
  if (!ev) return 'no events'
  const m = Math.max(0, Math.round((ev.start - clockOf(data.now).hour) * 60))
  return `${Math.floor(m / 60)} h ${m % 60} min`
}

// ---- what changed this session (the git gutter): the state compared with the day's starting state

const BASE = new WeakMap<DemoData, { init: DemoState; todo: Map<string, boolean> }>()
function baseOf(data: DemoData) {
  let b = BASE.get(data)
  if (!b) {
    b = { init: initialState('map', data), todo: new Map(data.todos.map((t) => [t.id, t.done])) }
    BASE.set(data, b)
  }
  return b
}

export const changes = {
  todo(st: DemoState, id: string): Mark | undefined {
    const todo0 = baseOf(st.data).todo
    if (!todo0.has(id)) return 'add'
    return !!st.done[id] !== todo0.get(id) ? 'mod' : undefined
  },
  window(st: DemoState, ws: WorkspaceId, i: number): Mark | undefined {
    const now = st.modes[`${ws}:${i}`]
    const was = st.data.workspaces.find((w) => w.id === ws)?.windows[i]?.mode
    return now && now !== was ? 'mod' : undefined
  },
  tab(st: DemoState, ws: WorkspaceId, i: number): Mark | undefined {
    const now = st.wsTabs[ws]?.[i]?.mode
    return now && now !== st.data.savedTabs[ws]?.[i]?.mode ? 'mod' : undefined
  },
  priority(st: DemoState, id: string): Mark | undefined {
    return !!st.priority[id] !== !!baseOf(st.data).init.priority[id] ? 'mod' : undefined
  },
  cap(st: DemoState): Mark | undefined {
    return st.capK !== st.data.tokenCapK ? 'mod' : undefined
  },
  job(st: DemoState, job: string): Mark | undefined {
    return st.jobModel[job] !== baseOf(st.data).init.jobModel[job] ? 'mod' : undefined
  },
}

/** The UI's starting state for a demo state (tests use it; index.tsx keeps its own). */
export function defaultUi(): Ui {
  return {
    folds: [],
    panels: DEFAULT_PANELS,
    noteMode: 'edit',
    noteText: '',
    noteSeed: '',
    noteDirty: false,
    noteSavedAt: null,
    closing: false,
    tree: {},
    closed: [],
    x: defaultExtra(),
  }
}

// ---- windows by box (a window filed into another box moves there; a closed one stays listed as CLOSED)

export type WinRow = {
  ws: WorkspaceId
  i: number
  app: string
  title: string
  status: 'OPEN' | 'HIDDEN' | 'CLOSED'
  space?: number
  locked: boolean
}

/** A window's state word, with its Space when known. Live without the app's actions only the word shows. */
export const winWord = (ctx: Ctx, r: WinRow) => (r.space === undefined || (ctx.live && !ctx.hub) ? lc(r.status) : `${lc(r.status)} s${r.space}`)

const LIVE_STATUS = { open: 'OPEN', asleep: 'HIDDEN', closed: 'CLOSED' } as const

/** Live, `i` is the server's window id, so it stays the same window when the list changes. */
export function winRows(ctx: Ctx, id: WorkspaceId): WinRow[] {
  if (ctx.hub) {
    const shown = ctx.state.data.hubWindows?.[id] ?? []
    return (ctx.hub.workspaces.find((w) => w.id === id)?.windows ?? []).map((w) => ({
      ws: id, i: Number(w.key), app: w.app, title: w.title, status: LIVE_STATUS[w.status], space: shown.find((x) => String(x.id) === w.key)?.space, locked: w.locked,
    }))
  }
  const out: WinRow[] = []
  ctx.view.workspaces.forEach((w, wi) => {
    w.windows.forEach((win) => {
      const k = `${w.id}:${win.index}`
      if ((ctx.ui.x.movedWin[k] ?? w.id) !== id) return
      const closed = !!ctx.ui.x.closedWin[k]
      out.push({ ws: w.id, i: win.index, app: win.app, title: win.title, status: closed ? 'CLOSED' : win.mode === 'live' ? 'OPEN' : 'HIDDEN', space: spaceOf(wi + win.index), locked: !!ctx.ui.x.lockedWin[k] })
    })
  })
  return out
}

/** Mail not yet read: the sample marks the ones that came in the last hours. */
export const isUnread = (m: { age: string; unread?: boolean }) => m.unread ?? m.age.endsWith('h')

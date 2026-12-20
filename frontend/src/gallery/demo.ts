// Design gallery: the state and actions every variant shares, kept pure so the behavior is tested once
// (demo.test.ts) and each variant only draws it. Same sample day, same rules: to dos toggle and add, windows
// sleep and wake, mail saves drafts and never sends, the switcher filters and runs a row.

import { parseTask } from '../tasks/parse'
import {
  JOBS,
  LOG,
  MAIL,
  MEM_BUDGET_GB,
  MODEL_CHOICES,
  NOTES,
  NOW,
  REVIEWS,
  SWITCH_ROWS,
  TODOS,
  TOKEN_CAP_K,
  TRACKS,
  TRACK_START_S,
  WEEK,
  WORKSPACES,
  hourLabel12,
  type LogEntry,
  type SampleEvent,
  type SampleSwitchRow,
  type SampleTodo,
  type WindowMode,
  type WorkspaceId,
} from './sample'

export type Screen = 'map' | 'today' | 'workspaces' | 'notes' | 'inbox' | 'calendar' | 'prep' | 'models'

/** The app's own page order (src/pages.ts). */
export const SCREENS: { id: Screen; label: string }[] = [
  { id: 'map', label: 'Map' },
  { id: 'today', label: 'Today' },
  { id: 'workspaces', label: 'Workspaces' },
  { id: 'notes', label: 'Notes' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'prep', label: 'Prep' },
  { id: 'models', label: 'Models' },
]

export function isScreen(v: unknown): v is Screen {
  return SCREENS.some((s) => s.id === v)
}

export type MailFilter = 'reply' | 'fyi' | 'all'
export const FOCUS_S = 25 * 60

export type DemoState = {
  screen: Screen
  switcherOpen: boolean
  query: string
  switcherIndex: number
  done: Record<string, boolean>
  added: SampleTodo[]
  wsIndex: number
  modes: Record<string, WindowMode>
  mailFilter: MailFilter
  mailId: string
  drafts: Record<string, string>
  saved: Record<string, boolean>
  weekOffset: number
  eventText: string
  addedEvents: SampleEvent[]
  reviewed: Record<string, boolean>
  noteId: string
  capK: number
  jobModel: Record<string, string>
  focus: { running: boolean; leftS: number }
  track: { playing: boolean; posS: number; index: number }
  log: LogEntry[]
  /** The last action, for a status line; null when nothing happened yet. */
  status: string | null
}

export function initialState(screen: Screen = 'map'): DemoState {
  return {
    screen,
    switcherOpen: false,
    query: '',
    switcherIndex: 0,
    done: Object.fromEntries(TODOS.map((t) => [t.id, t.done])),
    added: [],
    wsIndex: 0,
    modes: {},
    mailFilter: 'all',
    mailId: MAIL[0].id,
    drafts: Object.fromEntries(MAIL.map((m) => [m.id, m.suggested])),
    saved: {},
    weekOffset: 0,
    eventText: 'Lunch with lab Friday 12:30',
    addedEvents: [],
    reviewed: {},
    noteId: NOTES[0].id,
    capK: TOKEN_CAP_K,
    jobModel: Object.fromEntries(JOBS.map((j) => [j.job, j.models[0]])),
    focus: { running: false, leftS: FOCUS_S },
    track: { playing: false, posS: TRACK_START_S, index: 0 },
    log: LOG,
    status: null,
  }
}

export type DemoAction =
  | { type: 'go'; screen: Screen }
  | { type: 'switcher'; open: boolean }
  | { type: 'query'; text: string }
  | { type: 'switcherMove'; by: number }
  | { type: 'switcherRun'; index?: number }
  | { type: 'toggleTodo'; id: string }
  | { type: 'addTodo'; text: string }
  | { type: 'selectWorkspace'; index: number }
  | { type: 'flipWindow'; ws: WorkspaceId; index: number }
  | { type: 'openAll' }
  | { type: 'park' }
  | { type: 'fileHere' }
  | { type: 'mailFilter'; filter: MailFilter }
  | { type: 'selectMail'; id: string }
  | { type: 'draft'; id: string; text: string }
  | { type: 'saveDraft' }
  | { type: 'week'; by: number }
  | { type: 'eventText'; text: string }
  | { type: 'addEvent' }
  | { type: 'review'; problem: string }
  | { type: 'selectNote'; id: string }
  | { type: 'cap'; byK: number }
  | { type: 'cycleModel'; job: string }
  | { type: 'focus' }
  | { type: 'play' }
  | { type: 'track'; by: number }
  | { type: 'openSpotify' }
  | { type: 'tick' }

const clockNow = () => NOW.time

function logged(s: DemoState, verb: string, what: string, patch: Partial<DemoState> = {}): DemoState {
  return { ...s, ...patch, log: [{ time: clockNow(), verb, what }, ...s.log].slice(0, 8), status: `${verb} ${what}` }
}

const modeKey = (ws: WorkspaceId, i: number) => `${ws}:${i}`

export function reduce(s: DemoState, a: DemoAction): DemoState {
  switch (a.type) {
    case 'go':
      return { ...s, screen: a.screen, switcherOpen: false }
    case 'switcher':
      return { ...s, switcherOpen: a.open, query: a.open ? s.query : '', switcherIndex: 0 }
    case 'query':
      return { ...s, query: a.text, switcherIndex: 0 }
    case 'switcherMove': {
      const n = switcherRows(s).length
      if (n === 0) return s
      return { ...s, switcherIndex: (s.switcherIndex + a.by + n) % n }
    }
    case 'switcherRun':
      return runRow(s, a.index ?? s.switcherIndex)
    case 'toggleTodo': {
      const was = !!s.done[a.id]
      const t = allTodos(s).find((x) => x.id === a.id)
      return logged(s, was ? 'Reopened' : 'Done', t?.text ?? 'to do', { done: { ...s.done, [a.id]: !was } })
    }
    case 'addTodo':
      return addTodo(s, a.text)
    case 'selectWorkspace':
      return { ...s, wsIndex: Math.max(0, Math.min(WORKSPACES.length - 1, a.index)) }
    case 'flipWindow': {
      const ws = WORKSPACES.find((w) => w.id === a.ws)
      const win = ws?.windows[a.index]
      if (!ws || !win) return s
      const key = modeKey(a.ws, a.index)
      const now = s.modes[key] ?? win.mode
      const next: WindowMode = now === 'live' ? 'asleep' : 'live'
      return logged(s, next === 'live' ? 'Woke' : 'Slept', win.title, { modes: { ...s.modes, [key]: next } })
    }
    case 'openAll': {
      const ws = WORKSPACES[s.wsIndex]
      const modes = { ...s.modes }
      ws.windows.forEach((_, i) => (modes[modeKey(ws.id, i)] = 'live'))
      return logged(s, 'Opened', ws.name, { modes })
    }
    case 'park': {
      const ws = WORKSPACES[s.wsIndex]
      const modes = { ...s.modes }
      ws.windows.forEach((_, i) => (modes[modeKey(ws.id, i)] = 'asleep'))
      return logged(s, 'Parked', ws.name, { modes })
    }
    case 'fileHere':
      return logged(s, 'Filed', `front window to ${WORKSPACES[s.wsIndex].name}`)
    case 'mailFilter': {
      const next = { ...s, mailFilter: a.filter }
      const list = mails(next)
      return list.some((m) => m.id === s.mailId) || list.length === 0 ? next : { ...next, mailId: list[0].id }
    }
    case 'selectMail':
      return { ...s, mailId: a.id }
    case 'draft':
      return { ...s, drafts: { ...s.drafts, [a.id]: a.text }, saved: { ...s.saved, [a.id]: false } }
    case 'saveDraft': {
      const m = MAIL.find((x) => x.id === s.mailId)
      if (!m || !(s.drafts[m.id] ?? '').trim()) return { ...s, status: 'Write a reply first' }
      return logged(s, 'Saved draft', `to ${m.from}, not sent`, { saved: { ...s.saved, [m.id]: true } })
    }
    case 'week':
      return { ...s, weekOffset: s.weekOffset + a.by }
    case 'eventText':
      return { ...s, eventText: a.text }
    case 'addEvent': {
      const ev = parseEvent(s.eventText)
      if (!ev) return { ...s, status: 'Add a day and a time, like "Friday 12:30"' }
      return logged(s, 'Added', `${ev.title}, ${dayName(ev.day)} ${hourLabel12(ev.start)}`, {
        addedEvents: [...s.addedEvents, ev],
        eventText: '',
        weekOffset: 0,
      })
    }
    case 'review':
      return logged(s, 'Reviewed', a.problem, { reviewed: { ...s.reviewed, [a.problem]: true } })
    case 'selectNote':
      return NOTES.some((n) => n.id === a.id) ? { ...s, noteId: a.id } : s
    case 'cap': {
      const capK = Math.max(10, Math.min(200, s.capK + a.byK))
      return logged(s, 'Set', `daily cap to ${capK}K tokens`, { capK })
    }
    case 'cycleModel': {
      const now = s.jobModel[a.job]
      if (now === undefined) return s
      const next = MODEL_CHOICES[(MODEL_CHOICES.indexOf(now) + 1) % MODEL_CHOICES.length]
      return logged(s, 'Changed', `${a.job} to ${next}`, { jobModel: { ...s.jobModel, [a.job]: next } })
    }
    case 'focus':
      return s.focus.running
        ? logged(s, 'Stopped', 'focus', { focus: { running: false, leftS: FOCUS_S } })
        : logged(s, 'Started', 'focus, 25 min', { focus: { running: true, leftS: FOCUS_S } })
    case 'play':
      return { ...s, track: { ...s.track, playing: !s.track.playing } }
    case 'track': {
      const index = (s.track.index + a.by + TRACKS.length) % TRACKS.length
      return { ...s, track: { ...s.track, index, posS: 0 } }
    }
    case 'openSpotify':
      return logged(s, 'Opened', 'Spotify')
    case 'tick': {
      let next = s
      if (s.focus.running) {
        const leftS = s.focus.leftS - 1
        next = leftS <= 0 ? logged(next, 'Finished', 'focus', { focus: { running: false, leftS: FOCUS_S } }) : { ...next, focus: { running: true, leftS } }
      }
      if (s.track.playing) {
        const len = TRACKS[s.track.index].lengthS
        const posS = s.track.posS + 1
        next = posS >= len ? { ...next, track: { playing: true, index: (s.track.index + 1) % TRACKS.length, posS: 0 } } : { ...next, track: { ...s.track, posS } }
      }
      return next
    }
  }
}

// ---- to dos

export function allTodos(s: DemoState): SampleTodo[] {
  return [...TODOS, ...s.added]
}

/** Open first, urgent first, then the sample order; `done` follows the state. */
export function todos(s: DemoState): (SampleTodo & { done: boolean; wsName: string })[] {
  const list = allTodos(s).map((t) => ({ ...t, done: !!s.done[t.id], wsName: wsName(t.ws) }))
  return list
    .map((t, i) => ({ t, i }))
    .sort((a, b) => Number(a.t.done) - Number(b.t.done) || Number(b.t.urgent) - Number(a.t.urgent) || a.i - b.i)
    .map((x) => x.t)
}

export function doneCount(s: DemoState): { done: number; total: number } {
  const list = allTodos(s)
  return { done: list.filter((t) => s.done[t.id]).length, total: list.length }
}

const BOXES = WORKSPACES.map((w, i) => ({ id: i + 1, name: w.name }))
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function addTodo(s: DemoState, text: string): DemoState {
  const parsed = parseTask(text, BOXES, NOW.iso)
  if (!parsed.ok) return { ...s, status: parsed.error }
  const t = parsed.task
  const ws = t.node_id ? WORKSPACES[t.node_id - 1].id : 'prep'
  const when = t.due === null ? 'No date' : t.due === NOW.iso ? 'Today' : WEEKDAY[new Date(`${t.due}T12:00:00`).getDay()]
  const length = t.minutes === null ? '' : t.minutes >= 60 && t.minutes % 30 === 0 ? `${t.minutes / 60}h` : `${t.minutes}m`
  const todo: SampleTodo = { id: `a${s.added.length + 1}`, text: t.title, ws, length, when, urgent: t.importance === 3, done: false }
  return logged(s, 'Added', t.title, { added: [...s.added, todo], done: { ...s.done, [todo.id]: false } })
}

// ---- workspaces

export function wsName(id: WorkspaceId): string {
  return WORKSPACES.find((w) => w.id === id)?.name ?? id
}

export type WindowView = { app: string; title: string; memGb: number; mode: WindowMode; index: number }
export type WorkspaceView = {
  id: WorkspaceId
  name: string
  short: string
  sub: string
  memGb: number
  /** Memory as a share of the budget, 0 to 1. */
  memShare: number
  windows: WindowView[]
  live: number
  state: 'Live' | 'Mixed' | 'Asleep'
  todos: ReturnType<typeof todos>
  next: string | null
  urgent: boolean
}

export function workspaceView(s: DemoState, index: number): WorkspaceView {
  const ws = WORKSPACES[index]
  const windows = ws.windows.map((w, i) => ({ ...w, index: i, mode: s.modes[modeKey(ws.id, i)] ?? w.mode }))
  const live = windows.filter((w) => w.mode === 'live').length
  const open = todos(s).filter((t) => t.ws === ws.id)
  const firstOpen = open.find((t) => !t.done)
  return {
    id: ws.id,
    name: ws.name,
    short: ws.short,
    sub: ws.sub,
    memGb: ws.memGb,
    memShare: Math.min(1, ws.memGb / MEM_BUDGET_GB),
    windows,
    live,
    state: live === windows.length ? 'Live' : live === 0 ? 'Asleep' : 'Mixed',
    todos: open,
    next: firstOpen ? firstOpen.text : null,
    urgent: open.some((t) => t.urgent && !t.done),
  }
}

export function workspaces(s: DemoState): WorkspaceView[] {
  return WORKSPACES.map((_, i) => workspaceView(s, i))
}

// ---- mail

export function mails(s: DemoState) {
  return MAIL.filter((m) => s.mailFilter === 'all' || (s.mailFilter === 'reply' ? m.needsReply : !m.needsReply))
}

export function mail(s: DemoState) {
  const m = MAIL.find((x) => x.id === s.mailId) ?? MAIL[0]
  return { ...m, draft: s.drafts[m.id] ?? '', saved: !!s.saved[m.id] }
}

// ---- calendar

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
function dayName(d: number) {
  return DAY_NAMES[d].slice(0, 3)
}

/** The sample week, or an empty week with its label when the user steps away from it. */
export function week(s: DemoState): { label: string; range: string; events: SampleEvent[]; sample: boolean } {
  if (s.weekOffset === 0) return { label: NOW.weekLabel, range: NOW.weekRange, events: [...WEEK, ...s.addedEvents], sample: true }
  const start = new Date(2026, 11, 14 + 7 * s.weekOffset)
  const end = new Date(2026, 11, 20 + 7 * s.weekOffset)
  const fmt = (d: Date) => `${d.getDate()} ${d.toLocaleString('en-US', { month: 'long' })}`
  return { label: `Week ${NOW.week + s.weekOffset}`, range: `${fmt(start)} to ${fmt(end)}`, events: [], sample: false }
}

/** "Lunch with lab Friday 12:30" -> Friday 12:30 PM for 1 hour. A bare hour under 8 means PM. */
export function parseEvent(text: string): SampleEvent | null {
  const t = text.trim()
  const day = DAY_NAMES.findIndex((d) => new RegExp(`\\b(${d}|${d.slice(0, 3)})\\b`, 'i').test(t))
  const time = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i.exec(t.replace(/\b\d{1,2}\.\d{1,2}\b/, ''))
  if (day < 0 || !time) return null
  let h = Number(time[1]) + (time[2] ? Number(time[2]) / 60 : 0)
  const ap = time[3]?.toLowerCase()
  if (ap === 'pm' && h < 12) h += 12
  if (ap === 'am' && h >= 12) h -= 12
  if (!ap && h < 8) h += 12
  if (h < 0 || h >= 24) return null
  const title = t
    .replace(new RegExp(`\\b(on\\s+)?(${DAY_NAMES[day]}|${DAY_NAMES[day].slice(0, 3)})\\b`, 'i'), '')
    .replace(time[0], '')
    .replace(/\s+at\s*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
  return { day, start: h, end: Math.min(24, h + 1), title: title || 'New event', ws: 'research', kind: 'event' }
}

// ---- prep, notes, models

export function reviews(s: DemoState) {
  return REVIEWS.map((r) => ({ ...r, reviewed: !!s.reviewed[r.problem] }))
}

export function note(s: DemoState) {
  return NOTES.find((n) => n.id === s.noteId) ?? NOTES[0]
}

export function jobs(s: DemoState) {
  return JOBS.map((j) => ({ ...j, model: s.jobModel[j.job] ?? j.models[0] }))
}

// ---- now playing and focus

export function mmss(totalS: number): string {
  const s = Math.max(0, Math.round(totalS))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function nowPlaying(s: DemoState) {
  const t = TRACKS[s.track.index]
  return {
    ...t,
    playing: s.track.playing,
    posS: s.track.posS,
    progress: s.track.posS / t.lengthS,
    pos: mmss(s.track.posS),
    length: mmss(t.lengthS),
  }
}

/** A text progress bar, e.g. "[######......]". */
export function asciiBar(progress: number, cells = 24, on = '#', off = '.'): string {
  const n = Math.max(0, Math.min(cells, Math.round(progress * cells)))
  return `[${on.repeat(n)}${off.repeat(cells - n)}]`
}

export function focusView(s: DemoState) {
  return { running: s.focus.running, left: mmss(s.focus.leftS), label: s.focus.running ? `Focus ${mmss(s.focus.leftS)}` : 'Start focus' }
}

// ---- switcher

export type SwitcherRow = SampleSwitchRow & { index: number; head: boolean; active: boolean }

export function switcherRows(s: DemoState): SwitcherRow[] {
  const q = s.query.trim().toLowerCase()
  const rows = SWITCH_ROWS.filter((r) => !q || `${r.label} ${r.meta} ${r.group}`.toLowerCase().includes(q))
  let last = ''
  return rows.map((r, index) => {
    const head = r.group !== last
    last = r.group
    return { ...r, index, head, active: index === s.switcherIndex }
  })
}

/** With a query and nothing found, Enter adds the query as a to do. */
export function switcherEmptyAdd(s: DemoState): string | null {
  const q = s.query.trim()
  return q && switcherRows(s).length === 0 ? q : null
}

function runRow(s: DemoState, index: number): DemoState {
  const add = switcherEmptyAdd(s)
  if (add) return reduce({ ...s, switcherOpen: false, query: '' }, { type: 'addTodo', text: add })
  const row = switcherRows(s)[index]
  if (!row) return s
  const closed = { ...s, switcherOpen: false, query: '', switcherIndex: 0 }
  switch (row.kind) {
    case 'workspace':
    case 'window':
    case 'tab': {
      const wsIndex = WORKSPACES.findIndex((w) => w.id === row.target)
      return wsIndex < 0 ? closed : { ...closed, screen: 'workspaces', wsIndex }
    }
    case 'todo':
      return { ...closed, screen: 'today' }
    case 'mail':
      return { ...closed, screen: 'inbox', mailFilter: 'all', mailId: row.target }
    case 'command':
      if (row.target === 'focus') return reduce(closed, { type: 'focus' })
      if (row.target === 'park-prep') return reduce({ ...closed, wsIndex: WORKSPACES.findIndex((w) => w.id === 'prep') }, { type: 'park' })
      return isScreen(row.target) ? { ...closed, screen: row.target } : closed
  }
}

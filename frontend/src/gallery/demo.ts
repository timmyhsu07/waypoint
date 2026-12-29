// Design gallery: the state and actions every variant shares, kept pure so the behavior is tested once
// (demo.test.ts) and each variant only draws it. Same sample day, same rules: to dos toggle and add, windows
// sleep and wake, mail saves drafts and never sends, the switcher filters and runs a row.

import { parseTask } from '../tasks/parse'
import { duesInWeek } from './kit/dues'
import { atText, SOURCES, syncedNow, type SyncId } from './kit/sync'
import type { ThemeId } from '../themes'
import {
  SAMPLE_DATA,
  hourLabel12,
  type DemoData,
  type LogEntry,
  type SampleAttempt,
  type SampleEvent,
  type SampleMail,
  type SampleNote,
  type SampleQuestion,
  type SampleReview,
  type SampleTopic,
  type SampleSwitchRow,
  type SampleTab,
  type TabMode,
  type SampleTodo,
  type SampleWorkspace,
  type WindowMode,
  type WorkspaceId,
  type OtherWeek,
  type SampleAllDay,
  type RemovedEvent,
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

export type MailFilter = 'all' | 'priority'
export type CalView = 'week' | 'month'
export type NotesTabId = 'links' | 'outline' | 'both' | 'recent' | 'history' | 'stats'
export type PanelKey = 'stats' | 'tokens' | 'playing' | 'status' | 'log'
export type Look = { theme: ThemeId; wordmark: 'full' | 'w'; timerShown: boolean; scanlines: boolean; glow: boolean }
export type PracticeSession = { day: number; start: number; minutes: number }
export type Practice = { running: boolean; startedS: number | null; weekMin: number; sessions: PracticeSession[] }
/** `Hint` means solved with a hint. */
export type ReviewResult = { result: 'Accepted' | 'Wrong answer' | 'Hint'; confidence: number }
export type WsExtra = { id: string; name: string }
export type ActAction = { type: 'act'; verb: string; what: string }

export const DEFAULT_LOOK: Look = { theme: 'mono', wordmark: 'full', timerShown: true, scanlines: true, glow: true }
export const DEFAULT_PANELS: Record<PanelKey, boolean> = { stats: true, tokens: true, playing: true, status: false, log: false }
const jobOrderSeed = (data: DemoData) => Object.fromEntries(data.jobs.map((j) => [j.job, [...j.models]]))
export const FOCUS_S = 25 * 60

/** What the server says about state the data does not carry (live app): the key, write-back, practice, focus timer. */
export type ServerState = {
  keySaved?: boolean
  writeBack?: boolean
  practice?: { running: boolean; startedS: number | null }
  focus?: { running: boolean; paused?: boolean; leftS: number; what: string | null }
}

/** Where an account's test stands: its sign-in first, then one call if asked for (kit/TestAccount.tsx). */
export type AccountTest = { stage: 'checking' | 'ready' | 'no' | 'calling' | 'passed' | 'failed'; says: string; time: string }

export type DemoState = {
  tested: Record<string, AccountTest>
  /** Everything the screens show; the live app swaps this for real data (action `data`). */
  data: DemoData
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
  focus: { running: boolean; paused?: boolean; leftS: number }
  track: { playing: boolean; posS: number; index: number }
  priority: Record<string, boolean>
  practice: Practice
  calView: CalView
  eventDone: Record<string, boolean>
  /** A repeating event that is asked about: only this one, or every one. */
  removing: AnyEvent | null
  /** The event just removed, for Undo. */
  removedNow: RemovedEvent | null
  /** The gallery's own copy of what was removed, to put back. Live, the server has it. */
  removedKept: Record<string, Pick<DemoData, 'week' | 'events' | 'allDay'>>
  miniMonth: number
  pickedEvent: string | null
  notesTab: NotesTabId
  noteMode: 'edit' | 'preview'
  controlOpen: boolean
  look: Look
  panels: Record<PanelKey, boolean>
  wsLeftOff: Record<string, string>
  wsTabs: Record<string, SampleTab[]>
  wsExtra: WsExtra[]
  wsRename: Record<string, string>
  wsGone: Record<string, boolean>
  reviewResult: Record<string, ReviewResult>
  prepAdded: string[]
  prepUrl: string
  prepSynced: boolean
  writeBack: boolean
  patternEdit: Record<string, string>
  keySaved: boolean
  jobOrder: Record<string, string[]>
  log: LogEntry[]
  /** The last action, for a status line; null when nothing happened yet. */
  status: string | null
  // ---- gallery round 2 (2026-12-20)
  /** Inbox reader shows the email as sent. */
  original: boolean
  /** Problems added this session, as a log row and a first review. */
  addedProblems: { attempt: SampleAttempt; review: SampleReview }[]
  /** Probability questions added and deleted here; live they are in the data. */
  addedQuestions: SampleQuestion[]
  goneQuestions: string[]
  /** Suggested internships by index: added to the Sheet or skipped. */
  suggestions: Record<number, 'added' | 'skipped'>
  /** The to do the focus timer was started from, if any. */
  focusWhat: string | null
}

export function initialState(screen: Screen = 'map', data: DemoData = SAMPLE_DATA): DemoState {
  return {
    data,
    tested: {},
    screen,
    switcherOpen: false,
    query: '',
    switcherIndex: 0,
    done: Object.fromEntries(data.todos.map((t) => [t.id, t.done])),
    added: [],
    wsIndex: 0,
    modes: {},
    mailFilter: 'all',
    mailId: data.mail[0]?.id ?? '',
    drafts: Object.fromEntries(data.mail.map((m) => [m.id, m.suggested])),
    saved: {},
    weekOffset: 0,
    eventText: 'Lunch with lab Friday 12:30',
    addedEvents: [],
    reviewed: {},
    noteId: data.notes[0]?.id ?? '',
    capK: data.tokenCapK,
    jobModel: Object.fromEntries(data.jobs.map((j) => [j.job, j.models[0]])),
    focus: { running: false, leftS: FOCUS_S },
    track: { playing: false, posS: data.trackStartS, index: 0 },
    priority: { m1: true, m2: true },
    practice: {
      running: false,
      startedS: null,
      weekMin: seedMinutes(data),
      sessions: data.practiceSeed.map((x) => ({ ...x })),
    },
    calView: 'week',
    eventDone: {},
    removing: null,
    removedNow: null,
    removedKept: {},
    miniMonth: 0,
    pickedEvent: null,
    notesTab: 'links',
    noteMode: 'edit',
    controlOpen: false,
    look: { ...DEFAULT_LOOK },
    panels: { ...DEFAULT_PANELS },
    wsLeftOff: { ...data.wsLeftOff },
    wsTabs: Object.fromEntries(Object.entries(data.savedTabs).map(([k, v]) => [k, v.map((x) => ({ ...x }))])),
    wsExtra: [],
    wsRename: {},
    wsGone: {},
    reviewResult: {},
    prepAdded: [],
    prepUrl: '',
    prepSynced: false,
    writeBack: false,
    patternEdit: {},
    keySaved: true,
    jobOrder: jobOrderSeed(data),
    log: data.log,
    status: null,
    original: false,
    addedProblems: [],
    addedQuestions: [],
    goneQuestions: [],
    suggestions: {},
    focusWhat: null,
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
  | { type: 'pickModel'; job: string; model: string }
  | { type: 'focus' }
  | { type: 'resetFocus' }
  | { type: 'play' }
  | { type: 'track'; by: number }
  | { type: 'openSpotify' }
  | { type: 'tick' }
  | ActAction
  | { type: 'togglePriority'; id: string }
  | { type: 'addQuestion'; question: Omit<SampleQuestion, 'id' | 'day'> }
  | { type: 'removeQuestion'; id: string }
  | { type: 'practiceStart' }
  | { type: 'practiceStop' }
  | { type: 'calView'; view: CalView }
  | { type: 'eventDone'; key: string }
  | { type: 'askRemove'; event: AnyEvent | null }
  | { type: 'removeEvent'; event: AnyEvent; every?: boolean }
  | { type: 'dropEvent'; event: AnyEvent }
  /** S3, the live app: a change shown before it is saved, or taken back. Nothing goes in the log. */
  | { type: 'atOnce'; patch: (s: DemoState) => Partial<DemoState> }
  | { type: 'removedNow'; event: RemovedEvent | null }
  | { type: 'putBackEvent'; id: string }
  | { type: 'miniMonth'; by: number }
  | { type: 'pickEvent'; key: string | null }
  | { type: 'notesTab'; tab: NotesTabId }
  | { type: 'noteMode'; mode: 'edit' | 'preview' }
  | { type: 'controlOpen'; open: boolean }
  | { type: 'look'; patch: Partial<Look> }
  | { type: 'resetLook' }
  | { type: 'panel'; id: PanelKey; on: boolean }
  /** `id` defaults to the selected workspace. */
  | { type: 'closeWorkspace'; id?: string; note: string }
  | { type: 'cycleTabMode'; ws: string; index: number }
  | { type: 'forgetTab'; ws: string; index: number }
  | { type: 'addWorkspace'; name: string }
  | { type: 'renameWorkspace'; id: string; name: string }
  | { type: 'deleteWorkspace'; id: string }
  | { type: 'reviewResult'; problem: string; result: ReviewResult['result']; confidence: number }
  | { type: 'prepUrl'; text: string }
  /** `text` defaults to the Prep link field (`prepUrl`). */
  | { type: 'addProblem'; text?: string }
  | { type: 'prepSync' }
  | { type: 'syncOne'; id: SyncId }
  | { type: 'daily'; patch: { on?: boolean; at?: string } }
  | { type: 'writeBack'; on: boolean }
  | { type: 'editPatterns'; problem: string; pattern: string }
  | { type: 'saveKey'; saved: boolean }
  | { type: 'jobUp'; job: string; index: number }
  | { type: 'jobRemove'; job: string; index: number }
  | { type: 'jobBackup'; job: string }
  | { type: 'jobReset'; job: string }
  // ---- gallery round 2 (2026-12-20)
  | { type: 'original' }
  | { type: 'syncMail' }
  | { type: 'openInGmail' }
  | { type: 'tabMode'; ws: string; index: number; mode: TabMode }
  | { type: 'saveTabs' }
  | { type: 'addLastWindow' }
  | { type: 'prepTimer' }
  | { type: 'testAccount'; name: string }
  | { type: 'callAccount'; name: string }
  | { type: 'accountTest'; name: string; stage: AccountTest['stage']; says: string }
  | { type: 'startTodo'; id: string }
  | { type: 'suggestion'; index: number; verdict: 'added' | 'skipped' }
  | { type: 'checkStory' }
  /** Replaces part of the data (the live app pushes real data this way); keeps every other field. */
  | { type: 'data'; data: Partial<DemoData>; fresh?: boolean; eventDone?: Record<string, boolean>; server?: ServerState }

/** This week's practice minutes in the data: the server's count live, else the sample's sessions. */
const seedMinutes = (data: DemoData) => data.practiceMin ?? data.practiceSeed.reduce((n, x) => n + x.minutes, 0)

/** The ISO week of a date (its Thursday's year decides), as the Notes pages and the server count. */
export function isoWeek(d: Date): number {
  const thursday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - ((d.getDay() + 6) % 7))
  return Math.floor(Math.round((thursday.getTime() - new Date(thursday.getFullYear(), 0, 1).getTime()) / 86400000) / 7) + 1
}
/** The shown moment's dates and words, worked out from `data.now` (local time). */
export function clockOf(now: number) {
  const d = new Date(now)
  const pad = (n: number) => String(n).padStart(2, '0')
  const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  const hour = d.getHours() + d.getMinutes() / 60
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)
  const week = isoWeek(d)
  return { iso, hour, time: hourLabel12(hour), week, weekLabel: `Week ${week}`, monday, sunday, year: d.getFullYear(), month: d.getMonth(), date: d.getDate() }
}
const monthName = (d: Date) => d.toLocaleString('en-US', { month: 'long' })
/** "14 to 20 December", or both months when the week spans two. */
function rangeText(a: Date, b: Date): string {
  return a.getMonth() === b.getMonth() ? `${a.getDate()} to ${b.getDate()} ${monthName(b)}` : `${a.getDate()} ${monthName(a)} to ${b.getDate()} ${monthName(b)}`
}
const clockNow = (s: DemoState) => clockOf(s.data.now).time
/** The shown moment as the clock plus its words: "Monday", "Mon 14 Dec", "Monday, 14 December", "14 to 20 December". */
export function nowView(now: number) {
  const c = clockOf(now)
  const d = new Date(now)
  const weekday = d.toLocaleString('en-US', { weekday: 'long' })
  const month = monthName(d)
  // `day` counts like an event's day: Monday is 0.
  return { ...c, day: (d.getDay() + 6) % 7, weekday, dateShort: `${weekday.slice(0, 3)} ${c.date} ${month.slice(0, 3)}`, dateLong: `${weekday}, ${c.date} ${month}`, weekRange: rangeText(c.monday, c.sunday) }
}

const synced = (s: DemoState, ids: SyncId[]) => ({ ...s.data, sync: syncedNow(s.data.sync, ids, clockNow(s)) })

function logged(s: DemoState, verb: string, what: string, patch: Partial<DemoState> = {}): DemoState {
  return { ...s, ...patch, log: [{ time: clockNow(s), verb, what }, ...s.log].slice(0, 8), status: `${verb} ${what}` }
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
      return { ...s, wsIndex: Math.max(0, Math.min(s.data.workspaces.length - 1, a.index)) }
    case 'flipWindow': {
      const ws = s.data.workspaces.find((w) => w.id === a.ws)
      const win = ws?.windows[a.index]
      if (!ws || !win) return s
      const key = modeKey(a.ws, a.index)
      const now = s.modes[key] ?? win.mode
      const next: WindowMode = now === 'live' ? 'asleep' : 'live'
      return logged(s, next === 'live' ? 'Woke' : 'Slept', win.title, { modes: { ...s.modes, [key]: next } })
    }
    case 'openAll': {
      const ws = s.data.workspaces[s.wsIndex]
      if (!ws) return s
      const modes = { ...s.modes }
      ws.windows.forEach((_, i) => (modes[modeKey(ws.id, i)] = 'live'))
      return logged(s, 'Opened', ws.name, { modes })
    }
    case 'park': {
      const ws = s.data.workspaces[s.wsIndex]
      if (!ws) return s
      const modes = { ...s.modes }
      ws.windows.forEach((_, i) => (modes[modeKey(ws.id, i)] = 'asleep'))
      return logged(s, 'Parked', ws.name, { modes })
    }
    case 'fileHere':
      if (!s.data.workspaces[s.wsIndex]) return s
      return logged(s, 'Filed', `front window to ${s.data.workspaces[s.wsIndex].name}`)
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
      const m = s.data.mail.find((x) => x.id === s.mailId)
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
      return s.data.notes.some((n) => n.id === a.id) ? { ...s, noteId: a.id } : s
    case 'cap': {
      const capK = Math.max(10, Math.min(1000, s.capK + a.byK))
      return logged(s, 'Set', `daily cap to ${capK}K tokens`, { capK })
    }
    case 'cycleModel':
    case 'pickModel': {
      const now = s.jobModel[a.job]
      if (now === undefined) return s
      const next = a.type === 'pickModel' ? a.model : s.data.modelChoices[(s.data.modelChoices.indexOf(now) + 1) % s.data.modelChoices.length]
      const order = [next, ...(s.jobOrder[a.job] ?? []).slice(1).filter((m) => m !== next)]
      return logged(s, 'Changed', `${a.job} to ${next}`, { jobModel: { ...s.jobModel, [a.job]: next }, jobOrder: { ...s.jobOrder, [a.job]: order } })
    }
    case 'focus':
      if (s.focus.running) return logged(s, 'Paused', 'focus', { focus: { running: false, paused: true, leftS: s.focus.leftS } })
      if (s.focus.paused) return logged(s, 'Resumed', 'focus', { focus: { running: true, leftS: s.focus.leftS } })
      return logged(s, 'Started', 'focus, 25 min', { focus: { running: true, leftS: FOCUS_S } })
    case 'resetFocus':
      return logged(s, 'Reset', 'focus', { focus: { running: false, leftS: FOCUS_S }, focusWhat: null })
    case 'play':
      return { ...s, track: { ...s.track, playing: !s.track.playing } }
    case 'track': {
      const index = (s.track.index + a.by + s.data.tracks.length) % s.data.tracks.length
      return { ...s, track: { ...s.track, index, posS: 0 } }
    }
    case 'openSpotify':
      return logged(s, 'Opened', 'Spotify')
    case 'tick': {
      let next = s
      if (s.focus.running) {
        const leftS = s.focus.leftS - 1
        next = leftS <= 0 ? logged(next, 'Finished', 'focus', { focus: { running: false, leftS: FOCUS_S }, focusWhat: null }) : { ...next, focus: { running: true, leftS } }
      }
      if (s.track.playing && s.data.tracks[s.track.index]) {
        const len = s.data.tracks[s.track.index].lengthS
        const posS = s.track.posS + 1
        next = posS >= len ? { ...next, track: { playing: true, index: (s.track.index + 1) % s.data.tracks.length, posS: 0 } } : { ...next, track: { ...s.track, posS } }
      }
      if (s.practice.running && s.practice.startedS !== null) next = { ...next, practice: { ...next.practice, startedS: s.practice.startedS + 1 } }
      return next
    }
    case 'act':
      return logged(s, a.verb, a.what)
    case 'togglePriority': {
      const on = !s.priority[a.id]
      const m = s.data.mail.find((x) => x.id === a.id)
      return keepMailInView(logged(s, on ? 'Flagged' : 'Unflagged', m?.subject ?? 'thread', { priority: { ...s.priority, [a.id]: on } }))
    }
    case 'practiceStart':
      return s.practice.running ? s : logged(s, 'Started', 'practice timer', { practice: { ...s.practice, running: true, startedS: 0 } })
    case 'practiceStop': {
      if (!s.practice.running) return s
      const minutes = Math.max(1, Math.round((s.practice.startedS ?? 0) / 60))
      const session = { day: 0, start: Math.floor(clockOf(s.data.now).hour), minutes }
      return logged(s, 'Logged', `${minutes} min of practice`, {
        practice: { running: false, startedS: null, weekMin: s.practice.weekMin + minutes, sessions: [...s.practice.sessions, session] },
      })
    }
    case 'calView':
      return { ...s, calView: a.view }
    case 'eventDone': {
      const was = !!s.eventDone[a.key]
      return logged(s, was ? 'Reopened' : 'Done', 'event', { eventDone: { ...s.eventDone, [a.key]: !was } })
    }
    case 'askRemove':
      return asked(s, a.event)
    case 'atOnce':
      return { ...s, ...a.patch(s) }
    case 'dropEvent':
      return { ...s, ...dropEvent(s, (e) => refOf(e) === refOf(a.event)), removing: null }
    case 'removeEvent': {
      if (a.event.repeats && a.every === undefined) return asked(s, a.event)
      const gone = (e: AnyEvent) => refOf(e) === refOf(a.event) || (!!a.every && !!e.repeats && e.title === a.event.title)
      const id = `r${Object.keys(s.removedKept).length + 1}:${refOf(a.event)}`
      const removed: RemovedEvent = { id, title: a.event.title, when: s.data.weekDays[a.event.day] ?? '', every: !!a.every }
      const kept = { week: s.data.week.filter(gone), events: s.data.events.filter(gone), allDay: (s.data.allDay ?? []).filter(gone) }
      const next = dropEvent(s, gone)
      return logged(s, 'Removed', a.event.title, {
        ...next, data: { ...next.data, removed: [removed, ...(s.data.removed ?? [])] }, removing: null, removedNow: removed, removedKept: { ...s.removedKept, [id]: kept },
      })
    }
    case 'removedNow':
      return { ...s, removedNow: a.event }
    case 'putBackEvent': {
      const kept = s.removedKept[a.id]
      if (!kept) return s
      const byTime = (list: SampleEvent[]) => [...list].sort((x, y) => x.day - y.day || x.start - y.start)
      const data = {
        ...s.data, week: byTime([...s.data.week, ...kept.week]), events: byTime([...s.data.events, ...kept.events]), allDay: [...(s.data.allDay ?? []), ...(kept.allDay ?? [])],
        removed: (s.data.removed ?? []).filter((x) => x.id !== a.id),
      }
      return logged(s, 'Put back', 'event', { data, removedNow: null })
    }
    case 'miniMonth':
      return { ...s, miniMonth: s.miniMonth + a.by }
    case 'pickEvent':
      return { ...s, pickedEvent: a.key, removing: null, removedNow: null }
    case 'notesTab':
      return { ...s, notesTab: a.tab }
    case 'noteMode':
      return { ...s, noteMode: a.mode }
    case 'controlOpen':
      return { ...s, controlOpen: a.open }
    case 'look': {
      const look = { ...s.look, ...a.patch }
      return { ...s, look }
    }
    case 'resetLook':
      return logged(s, 'Reset', 'look', { look: { ...DEFAULT_LOOK }, panels: { ...DEFAULT_PANELS } })
    case 'panel':
      return { ...s, panels: { ...s.panels, [a.id]: a.on } }
    case 'closeWorkspace': {
      const id = a.id ?? s.data.workspaces[s.wsIndex]?.id
      if (id === undefined) return s
      const ws = s.data.workspaces.find((w) => w.id === id)
      const modes = { ...s.modes }
      ws?.windows.forEach((_, i) => (modes[modeKey(ws.id, i)] = 'asleep'))
      const tabs = s.wsTabs[id] ?? []
      const count = (m: TabMode) => tabs.filter((t) => t.mode === m).length
      const what = `${wsLabel(s, id)}: saved ${tabs.length} tabs, closed ${count('close')}, slept ${count('sleep')}`
      return logged(s, 'Closed', what, { modes, wsLeftOff: { ...s.wsLeftOff, [id]: a.note.trim() || 'No note' } })
    }
    case 'cycleTabMode': {
      const tabs = s.wsTabs[a.ws] ?? []
      if (!tabs[a.index]) return s
      const order: TabMode[] = ['close', 'sleep', 'live']
      const mode = order[(order.indexOf(tabs[a.index].mode) + 1) % order.length]
      return { ...s, wsTabs: { ...s.wsTabs, [a.ws]: tabs.map((x, i) => (i === a.index ? { ...x, mode } : x)) } }
    }
    case 'forgetTab': {
      const tabs = s.wsTabs[a.ws] ?? []
      if (!tabs[a.index]) return s
      return logged(s, 'Forgot', `tab ${tabs[a.index].title}`, { wsTabs: { ...s.wsTabs, [a.ws]: tabs.filter((_, i) => i !== a.index) } })
    }
    case 'addWorkspace': {
      const name = a.name.trim()
      if (!name) return { ...s, status: 'Name the workspace' }
      const id = `w${s.wsExtra.length + 1}`
      return logged(s, 'Added', `workspace ${name}`, { wsExtra: [...s.wsExtra, { id, name }], wsTabs: { ...s.wsTabs, [id]: [] }, wsLeftOff: { ...s.wsLeftOff, [id]: '' } })
    }
    case 'renameWorkspace': {
      const name = a.name.trim()
      if (s.data.fixedWs.includes(a.id as WorkspaceId)) return { ...s, status: `${wsLabel(s, a.id)} is fixed` }
      if (!name) return s
      return logged(s, 'Renamed', `workspace to ${name}`, { wsRename: { ...s.wsRename, [a.id]: name } })
    }
    case 'deleteWorkspace':
      if (s.data.fixedWs.includes(a.id as WorkspaceId)) return { ...s, status: `${wsLabel(s, a.id)} is fixed` }
      return logged(s, 'Deleted', `workspace ${wsLabel(s, a.id)}`, { wsGone: { ...s.wsGone, [a.id]: true } })
    case 'reviewResult':
      return logged(s, 'Reviewed', `${a.problem}, ${a.result}, confidence ${a.confidence}`, {
        reviewed: { ...s.reviewed, [a.problem]: true },
        reviewResult: { ...s.reviewResult, [a.problem]: { result: a.result, confidence: Math.max(1, Math.min(5, a.confidence)) } },
      })
    case 'prepUrl':
      return { ...s, prepUrl: a.text }
    case 'addProblem': {
      const slug = problemSlug(a.text ?? s.prepUrl)
      if (!slug) return { ...s, status: 'Paste a LeetCode or NeetCode link, or a slug like two-sum' }
      const title = slugTitle(slug)
      if (s.prepAdded.includes(slug) || s.data.reviews.some((r) => r.problem === title)) return { ...s, status: `${title} is already in the log`, prepUrl: '' }
      return logged(s, 'Added', `${title}, review due Tue`, {
        prepAdded: [...s.prepAdded, slug],
        prepUrl: '',
        addedProblems: [
          ...s.addedProblems,
          { attempt: { day: 'Mon', problem: title, result: 'Accepted', tries: 1 }, review: { problem: title, pattern: 'Not set', due: 'Tue', step: 1 } },
        ],
      })
    }
    case 'addQuestion': {
      const q = { ...a.question, id: `q-${s.addedQuestions.length + 1}`, day: 'Today' }
      return logged(s, 'Added', '1 probability question', { addedQuestions: [q, ...s.addedQuestions] })
    }
    case 'removeQuestion':
      return logged(s, 'Deleted', '1 probability question', { goneQuestions: [...s.goneQuestions, a.id] })
    case 'prepSync':
      return logged(s, 'Synced', `Obsidian NeetCode notes, ${PREP_SYNC_COUNT} marked done${s.writeBack ? ', wrote done back' : ''}`, { prepSynced: true, data: synced(s, ['prep']) })
    case 'syncOne':
      return logged(s, 'Synced', SOURCES[a.id].name, { data: synced(s, [a.id]) })
    case 'daily': {
      const daily = { ...s.data.sync.daily, ...a.patch }
      return logged(s, 'Set', daily.on ? `the daily sync to ${atText(daily.at)}` : 'the daily sync off', { data: { ...s.data, sync: { ...s.data.sync, daily } } })
    }
    case 'writeBack':
      return logged(s, a.on ? 'Turned on' : 'Turned off', 'write done to Obsidian', { writeBack: a.on })
    case 'editPatterns':
      return logged(s, 'Set', `${a.problem} patterns to ${a.pattern}`, { patternEdit: { ...s.patternEdit, [a.problem]: a.pattern } })
    case 'saveKey':
      return logged(s, a.saved ? 'Saved' : 'Removed', 'API key', { keySaved: a.saved })
    case 'jobUp': {
      const o = [...(s.jobOrder[a.job] ?? [])]
      if (a.index < 1 || a.index >= o.length) return s
      ;[o[a.index - 1], o[a.index]] = [o[a.index], o[a.index - 1]]
      return setOrder(s, a.job, o)
    }
    case 'jobRemove': {
      const o = (s.jobOrder[a.job] ?? []).filter((_, i) => i !== a.index)
      return o.length === 0 ? s : setOrder(s, a.job, o)
    }
    case 'jobBackup': {
      const o = s.jobOrder[a.job] ?? []
      const add = s.data.modelChoices.find((m) => !o.includes(m))
      return add ? setOrder(s, a.job, [...o, add]) : s
    }
    case 'jobReset': {
      const j = s.data.jobs.find((x) => x.job === a.job)
      return j ? setOrder(s, a.job, [...j.models]) : s
    }
    // ---- gallery round 2 (2026-12-20)
    case 'original':
      return { ...s, original: !s.original }
    case 'syncMail':
      return logged(s, 'Synced', 'mail and calendar, nothing new', { data: synced(s, ['mail', 'calendar']) })
    case 'openInGmail': {
      const m = s.data.mail.find((x) => x.id === s.mailId)
      return logged(s, 'Opened', `${m?.subject ?? 'thread'} in Gmail, classwork tab group`)
    }
    case 'tabMode': {
      const tabs = s.wsTabs[a.ws] ?? []
      if (!tabs[a.index]) return s
      return logged(s, 'Set', `${tabs[a.index].title} to ${TAB_MODE_WORD[a.mode]}`, {
        wsTabs: { ...s.wsTabs, [a.ws]: tabs.map((x, i) => (i === a.index ? { ...x, mode: a.mode } : x)) },
      })
    }
    case 'saveTabs': {
      const id = s.data.workspaces[s.wsIndex]?.id
      if (id === undefined) return s
      return logged(s, 'Saved', `${(s.wsTabs[id] ?? []).length} tabs to ${wsLabel(s, id)}`)
    }
    case 'addLastWindow':
      if (!s.data.workspaces[s.wsIndex]) return s
      return logged(s, 'Added', `last window to ${wsLabel(s, s.data.workspaces[s.wsIndex].id)}`)
    case 'prepTimer':
      return reduce(s, { type: s.practice.running ? 'practiceStop' : 'practiceStart' })
    case 'testAccount': {
      const off = ACCOUNT_OFF[a.name]
      return logged(s, 'Checked', `${a.name}: ${off ?? 'signed in'}`, tested(s, a.name, off ? 'no' : 'ready', off ? `${a.name}: ${off}` : 'Signed in'))
    }
    case 'callAccount': {
      const r = ACCOUNT_CALL[a.name]
      return r ? logged(s, 'Tested', `${a.name}: ${r}`, tested(s, a.name, r.startsWith('passed') ? 'passed' : 'failed', `${r[0].toUpperCase()}${r.slice(1)}`)) : s
    }
    case 'accountTest':
      return { ...s, ...tested(s, a.name, a.stage, a.says) }
    case 'startTodo': {
      const t = allTodos(s).find((x) => x.id === a.id)
      if (!t) return s
      return logged(s, 'Started', `focus on ${t.text}`, { focus: { running: true, leftS: FOCUS_S }, focusWhat: t.text })
    }
    case 'suggestion': {
      const sug = s.data.suggested[a.index]
      if (!sug || s.suggestions[a.index]) return s
      return logged(s, a.verdict === 'added' ? 'Added' : 'Skipped', `${sug.company}, ${sug.role}${a.verdict === 'added' ? ' to the Sheet' : ''}`, {
        suggestions: { ...s.suggestions, [a.index]: a.verdict },
      })
    }
    case 'checkStory':
      return logged(s, 'Checked', 'zero2sudo story, nothing new since 3:40 PM')
    case 'data':
      return mergeData(s, a.data, a.fresh === true, a.eventDone, a.server)
  }
}

/**
 * A 'data' load replaces the fields it carries. State seeded from data at the start (to do ticks, tabs, left-off, jobs,
 * priority, the cap, practice, the track position) is seeded here for new ids only, so a reload never wipes an edit;
 * selections are kept in range.
 */
function mergeData(s: DemoState, part: Partial<DemoData>, fresh = false, eventDone?: Record<string, boolean>, server?: ServerState): DemoState {
  const data = { ...s.data, ...part }
  const n: DemoState = { ...s, data }
  // A fresh load (the live app, ST-F4) drops what the reducer kept on top of the data, so the screen shows the server.
  const keep = <T extends object>(seed: T, mine: T): T => (fresh ? seed : { ...seed, ...mine })
  if (part.todos) {
    n.done = keep(Object.fromEntries(part.todos.map((t) => [t.id, t.done])), s.done)
    if (fresh) n.added = []
  }
  if (part.mail) n.priority = keep(Object.fromEntries(part.mail.filter((m) => m.needsReply).map((m) => [m.id, true])), s.priority)
  if (part.savedTabs) n.wsTabs = keep(Object.fromEntries(Object.entries(part.savedTabs).map(([k, v]) => [k, v.map((x) => ({ ...x }))])), s.wsTabs)
  if (part.wsLeftOff) n.wsLeftOff = keep({ ...part.wsLeftOff }, s.wsLeftOff)
  if (part.workspaces && fresh) Object.assign(n, { modes: {}, wsExtra: [], wsRename: {}, wsGone: {} })
  if (part.reviews && fresh) Object.assign(n, { reviewed: {}, reviewResult: {}, patternEdit: {}, prepAdded: [], addedProblems: [] })
  if (part.suggested && fresh) n.suggestions = {}
  if (eventDone) n.eventDone = keep(eventDone, s.eventDone)
  if (server?.keySaved !== undefined) n.keySaved = server.keySaved
  if (server?.writeBack !== undefined) n.writeBack = server.writeBack
  if (server?.practice) n.practice = { ...s.practice, running: server.practice.running, startedS: server.practice.startedS }
  if (server?.focus) {
    n.focus = { running: server.focus.running, paused: !!server.focus.paused, leftS: server.focus.leftS }
    n.focusWhat = server.focus.what
  }
  if (part.jobs) {
    n.jobOrder = keep(jobOrderSeed(data), s.jobOrder)
    n.jobModel = keep(Object.fromEntries(data.jobs.map((j) => [j.job, j.models[0]])), s.jobModel)
  }
  if (part.tokenCapK !== undefined && (fresh || s.capK === s.data.tokenCapK)) n.capK = part.tokenCapK
  if (part.practiceSeed && !n.practice.running) {
    n.practice = { ...n.practice, weekMin: seedMinutes(data), sessions: part.practiceSeed.map((x) => ({ ...x })) }
  }
  if (part.trackStartS !== undefined && !s.track.playing) n.track = { ...s.track, posS: part.trackStartS }
  if (part.tracks) n.track = { ...n.track, index: part.tracks.length ? Math.min(n.track.index, part.tracks.length - 1) : 0 }
  if (part.workspaces) n.wsIndex = Math.max(0, Math.min(part.workspaces.length - 1, s.wsIndex))
  if (!data.mail.some((m) => m.id === s.mailId)) n.mailId = data.mail[0]?.id ?? ''
  if (!data.notes.some((x) => x.id === s.noteId)) n.noteId = data.notes[0]?.id ?? ''
  return n
}

const TAB_MODE_WORD: Record<TabMode, string> = { close: 'close', sleep: 'sleep', live: 'keep live' }
const PREP_SYNC_COUNT = 2
const tested = (s: DemoState, name: string, stage: AccountTest['stage'], says: string) => ({ tested: { ...s.tested, [name]: { stage, says, time: clockNow(s) } } })
const ACCOUNT_OFF: Record<string, string> = { Ollama: 'not running' }
const ACCOUNT_CALL: Record<string, string> = {
  'Claude Pro': 'passed in 2.4 s',
  'Anthropic API': 'passed in 1.1 s',
  ChatGPT: 'cooling down until 6:05 PM',
  Gemini: 'passed in 3.1 s',
}

/** A LeetCode or NeetCode link ("leetcode.com/problems/two-sum/", "neetcode.io/two-sum") or a bare slug -> "two-sum". */
export function problemSlug(text: string): string | null {
  const t = text.trim().toLowerCase()
  const m = /(?:leetcode|neetcode)\.[a-z]+\/(?:problems\/)?([a-z0-9-]+)/.exec(t) ?? /^([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(t)
  return m ? m[1] : null
}

const slugTitle = (slug: string) => slug.split('-').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ')

/** "https://leetcode.com/problems/two-sum/" or "two-sum" -> "Two Sum". */
export function problemTitle(text: string): string | null {
  const slug = problemSlug(text)
  return slug ? slugTitle(slug) : null
}

function keepMailInView(s: DemoState): DemoState {
  const list = mails(s)
  return list.some((m) => m.id === s.mailId) || list.length === 0 ? s : { ...s, mailId: list[0].id }
}

function setOrder(s: DemoState, job: string, order: string[]): DemoState {
  return logged(s, 'Changed', `${job} models`, { jobOrder: { ...s.jobOrder, [job]: order }, jobModel: { ...s.jobModel, [job]: order[0] } })
}

function wsLabel(s: DemoState, id: string): string {
  return s.wsRename[id] ?? s.data.workspaces.find((w) => w.id === id)?.name ?? s.wsExtra.find((w) => w.id === id)?.name ?? id
}

// ---- to dos

export function allTodos(s: DemoState): SampleTodo[] {
  return [...s.data.todos, ...s.added]
}

/** Open first, urgent first, then the sample order; `done` follows the state. */
export function todos(s: DemoState): (SampleTodo & { done: boolean; wsName: string })[] {
  const list = allTodos(s).map((t) => ({ ...t, done: !!s.done[t.id], wsName: wsName(t.ws, s.data.workspaces) }))
  return list
    .map((t, i) => ({ t, i }))
    .sort((a, b) => Number(a.t.done) - Number(b.t.done) || Number(b.t.urgent) - Number(a.t.urgent) || a.i - b.i)
    .map((x) => x.t)
}

export function doneCount(s: DemoState): { done: number; total: number } {
  const list = allTodos(s)
  return { done: list.filter((t) => s.done[t.id]).length, total: list.length }
}

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function addTodo(s: DemoState, text: string): DemoState {
  const today = clockOf(s.data.now).iso
  const boxes = s.data.workspaces.map((w, i) => ({ id: i + 1, name: w.name }))
  const parsed = parseTask(text, boxes, today)
  if (!parsed.ok) return { ...s, status: parsed.error }
  const t = parsed.task
  const ws = t.node_id ? (s.data.workspaces[t.node_id - 1]?.id ?? 'prep') : 'prep'
  const when = t.due === null ? 'No date' : t.due === today ? 'Today' : WEEKDAY[new Date(`${t.due}T12:00:00`).getDay()]
  const length = t.minutes === null ? '' : t.minutes >= 60 && t.minutes % 30 === 0 ? `${t.minutes / 60}h` : `${t.minutes}m`
  const todo: SampleTodo = { id: `a${s.added.length + 1}`, text: t.title, ws, length, when, urgent: t.importance === 3, done: false }
  return logged(s, 'Added', t.title, { added: [...s.added, todo], done: { ...s.done, [todo.id]: false } })
}

// ---- workspaces

export function wsName(id: WorkspaceId, workspaces: SampleWorkspace[] = SAMPLE_DATA.workspaces): string {
  return workspaces.find((w) => w.id === id)?.name ?? id
}

export type WindowView = { app: string; title: string; memGb: number; estimated?: boolean; mode: WindowMode; index: number }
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
  state: 'Live' | 'Mixed' | 'Hidden'
  todos: ReturnType<typeof todos>
  next: string | null
  urgent: boolean
}

const BLANK_WS: SampleWorkspace = { id: '', name: '', short: '', sub: '', memGb: 0, windows: [] }
const BLANK_MAIL: SampleMail = { id: '', from: '', subject: '', age: '', needsReply: false, ws: '', body: [], suggested: '' }
const BLANK_NOTE: SampleNote = { id: '', title: '', folder: '', edited: '', blocks: [] }

export function workspaceView(s: DemoState, index: number): WorkspaceView {
  const ws = s.data.workspaces[index] ?? BLANK_WS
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
    memShare: Math.min(1, ws.memGb / s.data.memBudgetGb),
    windows,
    live,
    state: live === 0 ? 'Hidden' : live === windows.length ? 'Live' : 'Mixed',
    todos: open,
    next: firstOpen ? firstOpen.text : null,
    urgent: open.some((t) => t.urgent && !t.done),
  }
}

export function workspaces(s: DemoState): WorkspaceView[] {
  return s.data.workspaces.map((_, i) => workspaceView(s, i))
}

// ---- mail

export function mails(s: DemoState) {
  return s.data.mail.filter((m) => s.mailFilter === 'all' || !!s.priority[m.id]).map((m) => ({ ...m, priority: !!s.priority[m.id] }))
}

/** Each tab's count: ALL and NEEDS REPLY / PRIORITY. */
export function mailCounts(s: DemoState): Record<MailFilter, number> {
  return { all: s.data.mail.length, priority: s.data.mail.filter((m) => s.priority[m.id]).length }
}

export function mail(s: DemoState) {
  const m = s.data.mail.find((x) => x.id === s.mailId) ?? s.data.mail[0] ?? BLANK_MAIL
  return { ...m, draft: s.drafts[m.id] ?? '', saved: !!s.saved[m.id], priority: !!s.priority[m.id], original: s.original, sent: s.data.mailSent[m.id] }
}

// ---- calendar

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
function dayName(d: number) {
  return DAY_NAMES[d].slice(0, 3)
}

/** This week's rows above the hours: what Notes says is due, then the all-day events. */
export const wholeDays = (data: DemoData): SampleAllDay[] => [...duesInWeek(data.dues, clockOf(clockOf(data.now).monday.getTime()).iso), ...(data.allDay ?? [])]

export type WeekView = { label: string; range: string; events: SampleEvent[]; allDay: SampleAllDay[]; state: OtherWeek['state']; sample: boolean }

/**
 * This week, or the week the user stepped to: the live app's cached one (`data.otherWeeks`, by Monday; 'loading' until
 * it is there). The gallery has no cache, so its other weeks are empty.
 */
export function week(s: DemoState): WeekView {
  const c = clockOf(s.data.now)
  if (s.weekOffset === 0) return { label: c.weekLabel, range: rangeText(c.monday, c.sunday), events: [...s.data.week, ...s.addedEvents], allDay: wholeDays(s.data), state: 'ready', sample: true }
  const start = new Date(c.monday.getFullYear(), c.monday.getMonth(), c.monday.getDate() + 7 * s.weekOffset)
  const end = new Date(c.monday.getFullYear(), c.monday.getMonth(), c.monday.getDate() + 6 + 7 * s.weekOffset)
  const fmt = (d: Date) => `${d.getDate()} ${monthName(d)}`
  const other = s.data.otherWeeks?.[clockOf(start.getTime()).iso]
  const state = other?.state ?? (s.data.otherWeeks ? 'loading' : 'ready')
  return { label: `Week ${s.data.otherWeeks ? isoWeek(start) : c.week + s.weekOffset}`, range: `${fmt(start)} to ${fmt(end)}`, events: other?.events ?? [], allDay: [...duesInWeek(s.data.dues, clockOf(start.getTime()).iso), ...(other?.allDay ?? [])], state, sample: false }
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
  return [...s.data.reviews, ...s.addedProblems.map((p) => p.review)].map((r) => ({ ...r, pattern: s.patternEdit[r.problem] ?? r.pattern, reviewed: !!s.reviewed[r.problem], result: s.reviewResult[r.problem] ?? null }))
}

export function note(s: DemoState) {
  return s.data.notes.find((n) => n.id === s.noteId) ?? s.data.notes[0] ?? BLANK_NOTE
}

export function jobs(s: DemoState) {
  return s.data.jobs.map((j) => ({ ...j, models: s.jobOrder[j.job] ?? j.models, model: s.jobModel[j.job] ?? j.models[0] }))
}

// ---- calendar extras, notes tabs, practice, free time, workspace words

/** An event of another week carries `week`, so the same weekly event has its own key there. */
export type AnyEvent = SampleEvent | SampleAllDay
/** Which event it is: the real one's reference, or in the gallery its place in the week. */
export const refOf = (e: AnyEvent) => e.ref ?? ('start' in e ? eventKey(e) : `all:${e.day}:${e.title}`)
/** The event that is asked about is picked too, so the page shows which one it is. */
const asked = (s: DemoState, event: AnyEvent | null): DemoState => ({ ...s, removing: event, removedNow: null, ...(event && 'start' in event && { pickedEvent: eventKey(event) }) })
/** Takes events off every list at once; the picked one is let go when it was among them. */
function dropEvent(s: DemoState, gone: (e: AnyEvent) => boolean): Pick<DemoState, 'data' | 'pickedEvent'> {
  const stay = <T extends AnyEvent>(list: T[]) => list.filter((e) => !gone(e))
  const d = s.data
  const otherWeeks = d.otherWeeks && Object.fromEntries(Object.entries(d.otherWeeks).map(([k, w]) => [k, { ...w, events: stay(w.events), allDay: stay(w.allDay) }]))
  const data = { ...d, week: stay(d.week), events: stay(d.events), ...(d.allDay && { allDay: stay(d.allDay) }), ...(otherWeeks && { otherWeeks }) }
  return { data, pickedEvent: pickedEvent({ ...s, data }) ? s.pickedEvent : null }
}

/** Puts one event back on each list it stood on in `before`, at its old place; a list that has it already stays. */
export function bringBack(now: DemoData, before: DemoData, event: AnyEvent): DemoData {
  const ref = refOf(event)
  const back = <T extends AnyEvent>(list: T[], old: T[]): T[] => {
    const at = old.findIndex((e) => refOf(e) === ref)
    if (at < 0 || list.some((e) => refOf(e) === ref)) return list
    // After the nearest one before it that is still there.
    const prev = old.slice(0, at).reverse().find((e) => list.some((x) => refOf(x) === refOf(e)))
    const i = prev ? list.findIndex((x) => refOf(x) === refOf(prev)) + 1 : 0
    return [...list.slice(0, i), old[at], ...list.slice(i)]
  }
  const otherWeeks = now.otherWeeks && Object.fromEntries(Object.entries(now.otherWeeks).map(([k, w]) => {
    const old = before.otherWeeks?.[k]
    return [k, old ? { ...w, events: back(w.events, old.events), allDay: back(w.allDay, old.allDay) } : w]
  }))
  return {
    ...now, week: back(now.week, before.week), events: back(now.events, before.events),
    ...(now.allDay && { allDay: back(now.allDay, before.allDay ?? []) }), ...(otherWeeks && { otherWeeks }),
  }
}

export const eventKey = (e: SampleEvent) => `${e.week ? `${e.week}:` : ''}${e.day}:${e.start}:${e.title}`

/** What is on one date, for a month grid. `state` is that date's week: live, 'loading' until it was read. */
export function dayEvents(s: DemoState, date: Date): Pick<WeekView, 'events' | 'allDay' | 'state'> {
  const { monday } = clockOf(s.data.now)
  const days = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - monday.getTime()) / 864e5)
  const w = week({ ...s, weekOffset: Math.floor(days / 7) })
  const day = ((days % 7) + 7) % 7
  return { events: w.events.filter((e) => e.day === day).sort((a, b) => a.start - b.start), allDay: w.allDay.filter((e) => e.day === day), state: w.state }
}

/** The dates (YYYY-MM-DD) with an event, all-day ones too, in any week the live app has loaded. */
function eventDates(s: DemoState): Set<string> {
  const { monday } = clockOf(s.data.now)
  const dates = new Set((s.data.dues ?? []).map((x) => x.date))
  const add = (from: Date, list: { day: number }[]) =>
    list.forEach((e) => dates.add(clockOf(new Date(from.getFullYear(), from.getMonth(), from.getDate() + e.day).getTime()).iso))
  add(monday, [...s.data.week, ...(s.data.allDay ?? [])])
  for (const [key, w] of Object.entries(s.data.otherWeeks ?? {})) add(new Date(`${key}T12:00:00`), [...w.events, ...w.allDay])
  return dates
}

/** The mini month: day numbers of the shown month with a dot on days that have events: live, in any loaded week; in the gallery, the sample week. */
export function miniMonthView(s: DemoState) {
  const c = clockOf(s.data.now)
  const first = new Date(c.year, c.month + s.miniMonth, 1)
  const days = new Date(c.year, c.month + s.miniMonth + 1, 0).getDate()
  const label = `${first.toLocaleString('en-US', { month: 'long' })} ${first.getFullYear()}`
  const lead = (first.getDay() + 6) % 7
  const dates = s.data.otherWeeks ? eventDates(s) : null
  const cells = Array.from({ length: days }, (_, i) => {
    const d = i + 1
    const t = new Date(first.getFullYear(), first.getMonth(), d).getTime()
    const inWeek = s.miniMonth === 0 && t >= c.monday.getTime() && t <= c.sunday.getTime()
    return { day: d, today: s.miniMonth === 0 && d === c.date, dot: dates ? dates.has(clockOf(t).iso) : inWeek }
  })
  return { label, lead, cells }
}

export function pickedEvent(s: DemoState): (SampleEvent & { key: string; done: boolean }) | null {
  if (s.pickedEvent === null) return null
  const e = [...week({ ...s, weekOffset: 0 }).events, ...Object.values(s.data.otherWeeks ?? {}).flatMap((w) => w.events)].find((x) => eventKey(x) === s.pickedEvent)
  return e ? { ...e, key: eventKey(e), done: !!s.eventDone[eventKey(e)] } : null
}

export function notePanels(s: DemoState) {
  const n = note(s)
  const text = n.blocks.map((b) => b.text).join('\n')
  const outline = n.blocks.filter((b) => b.kind === 'h').map((b) => b.text)
  const linksOut = [...text.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => ({ name: m[1], missing: !s.data.notes.some((x) => x.title === m[1]) }))
  const backlinks = s.data.notes.filter((x) => x.id !== n.id && x.blocks.some((b) => b.text.includes(`[[${n.title}]]`))).map((x) => x.title)
  const wsId = s.data.noteWs[n.folder] ?? 'research'
  return {
    links: s.data.wsLinks[wsId] ?? [],
    outline,
    linksOut,
    backlinks,
    recent: s.data.notes.map((x) => ({ id: x.id, title: x.title, edited: x.edited })),
    history: s.data.noteCommits,
    stats: {
      words: text.split(/\s+/).filter(Boolean).length,
      open: n.blocks.filter((b) => b.kind === 'check' && !b.done).length,
      done: n.blocks.filter((b) => b.kind === 'check' && b.done).length,
    },
  }
}

export function practiceView(s: DemoState) {
  const live = s.practice.running ? Math.round((s.practice.startedS ?? 0) / 60) : 0
  const hours = Math.round(((s.practice.weekMin + live) / 60) * 10) / 10
  return { running: s.practice.running, elapsed: mmss(s.practice.startedS ?? 0), hours, target: '12-15 h', sessions: s.practice.sessions }
}

const lengthMin = (l: string) => (l.endsWith('h') ? parseFloat(l) * 60 : l.endsWith('m') ? parseFloat(l) : 0)

/** Free time left today after the sample events, and the to dos due today. */
export function freeTime(s: DemoState) {
  const after = (x: { start: number; end: number }) => Math.max(0, x.end - Math.max(x.start, clockOf(s.data.now).hour))
  const freeMin = Math.round(s.data.free.reduce((n, f) => n + after(f), 0) * 60)
  const dueMin = todos(s).filter((t) => !t.done && t.when === 'Today').reduce((n, t) => n + lengthMin(t.length), 0)
  const fmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`)
  return { freeMin, dueMin, text: `${fmt(freeMin)} free, ${fmt(dueMin)} of to dos due` }
}

/** Each day's hours of events plus to dos due that day, with a text bar. */
export function weekLoad(s: DemoState) {
  const list = week({ ...s, weekOffset: 0 }).events
  // Always seven days: the live app's week has none until it loads.
  return (s.data.weekDays.length ? s.data.weekDays : DAY_NAMES).map((label, day) => {
    const short = label.slice(0, 3)
    const ev = list.filter((e) => e.day === day && e.kind === 'event').reduce((n, e) => n + (e.end - e.start), 0)
    const td = todos(s).filter((t) => !t.done && t.when === short).reduce((n, t) => n + lengthMin(t.length) / 60, 0)
    const hours = Math.round((ev + td) * 10) / 10
    const filled = Math.min(9, Math.round((hours / 8) * 10))
    return { label: short.toUpperCase(), hours, hot: hours > 8, bar: '#'.repeat(filled) + '.'.repeat(10 - filled), text: `${hours}h` }
  })
}

export type WsWord = 'LIVE' | 'MIXED' | 'ASLEEP' | 'EMPTY'
export function wsWord(s: DemoState, id: string): WsWord {
  const i = s.data.workspaces.findIndex((w) => w.id === id)
  if (i < 0) return (s.wsTabs[id] ?? []).length === 0 ? 'EMPTY' : 'MIXED'
  const none = !s.data.workspaces[i].windows.length && !s.data.hubWindows?.[id]?.length && !(s.wsTabs[id] ?? []).length
  return none ? 'EMPTY' : (workspaceView(s, i).state.toUpperCase() as WsWord)
}

/** Every workspace the user sees: the five fixed ones plus added, minus deleted, with renames applied. */
export function workspaceList(s: DemoState) {
  const all = [...s.data.workspaces.map((w) => ({ id: w.id as string, name: w.name })), ...s.wsExtra]
  return all
    .filter((w) => !s.wsGone[w.id])
    .map((w) => ({
      id: w.id,
      name: s.wsRename[w.id] ?? w.name,
      fixed: s.data.fixedWs.includes(w.id as WorkspaceId),
      word: wsWord(s, w.id),
      leftOff: s.wsLeftOff[w.id] ?? '',
      tabs: s.wsTabs[w.id] ?? [],
    }))
}

// ---- now playing and focus

export function mmss(totalS: number): string {
  const s = Math.max(0, Math.round(totalS))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function nowPlaying(s: DemoState) {
  const t = s.data.tracks[s.track.index]
  if (!t) return { title: '', artist: '', album: '', lengthS: 0, playing: false, posS: 0, progress: 0, pos: '0:00', length: '0:00' }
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
  return {
    running: s.focus.running,
    left: mmss(s.focus.leftS),
    label: s.focus.running ? `Focus ${mmss(s.focus.leftS)}` : s.focus.paused ? 'Resume focus' : 'Start focus',
    /** The to do the timer was started from (Start timer on a to do), else null. */
    what: s.focusWhat,
  }
}

// ---- gallery round 2 selectors (2026-12-20)

/** Logged attempts, newest first, with problems added this session on top. */
/** The probability questions tried, newest first, and each topic with those added here counted in, weakest first. */
export function questions(s: DemoState): SampleQuestion[] {
  return [...s.addedQuestions, ...s.data.questions].filter((q) => !s.goneQuestions.includes(q.id))
}
export function topics(s: DemoState): SampleTopic[] {
  const here = s.addedQuestions.filter((q) => !s.goneQuestions.includes(q.id))
  const names = [...new Set([...s.data.topics.map((t) => t.name), ...here.map((q) => q.topic)])]
  return names
    .map((name) => {
      const t = s.data.topics.find((x) => x.name === name)
      const mine = here.filter((q) => q.topic === name)
      return { name, right: (t?.right ?? 0) + mine.filter((q) => q.result === 'right').length, total: (t?.total ?? 0) + mine.length }
    })
    .sort((a, b) => a.right / a.total - b.right / b.total || b.total - a.total)
}

export function attempts(s: DemoState): SampleAttempt[] {
  return [...s.addedProblems.map((p) => p.attempt).reverse(), ...s.data.attempts]
}

/** This week's practice for Prep: hours (sample sessions plus any logged here), the 12 to 15 h goal, the running timer. */
export function prepView(s: DemoState) {
  const seedMin = seedMinutes(s.data)
  const p = practiceView(s)
  return {
    hours: p.hours,
    target: s.data.prepHours.target,
    targetHigh: s.data.prepHours.targetHigh,
    /** Share of the low end of the goal, 0 to 1. */
    share: s.data.prepHours.target > 0 ? Math.min(1, p.hours / s.data.prepHours.target) : 0,
    running: p.running,
    run: p.elapsed,
    loggedMin: s.practice.weekMin - seedMin,
    nextMock: s.data.prepHours.nextMock,
  }
}

export type TabView = SampleTab & { index: number }
/** The workspace's saved tabs with what Close does with each. */
export function tabsView(s: DemoState, index: number): TabView[] {
  const ws = s.data.workspaces[index]
  if (!ws) return []
  return (s.wsTabs[ws.id] ?? []).map((t, i) => ({ ...t, index: i }))
}

export function suggestions(s: DemoState) {
  return s.data.suggested.map((x, index) => ({ ...x, index, state: s.suggestions[index] ?? null }))
}

// ---- switcher

export type SwitcherRow = SampleSwitchRow & { index: number; head: boolean; active: boolean }

export function switcherRows(s: DemoState): SwitcherRow[] {
  const q = s.query.trim().toLowerCase()
  const rows = s.data.switchRows.filter((r) => !q || `${r.label} ${r.meta} ${r.group}`.toLowerCase().includes(q))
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
      const wsIndex = s.data.workspaces.findIndex((w) => w.id === row.target)
      return wsIndex < 0 ? closed : { ...closed, screen: 'workspaces', wsIndex }
    }
    case 'todo':
      return { ...closed, screen: 'today' }
    case 'mail':
      return { ...closed, screen: 'inbox', mailFilter: 'all', mailId: row.target }
    case 'command':
      if (row.target === 'focus') return reduce(closed, { type: 'focus' })
      if (row.target === 'park-prep') return reduce({ ...closed, wsIndex: s.data.workspaces.findIndex((w) => w.id === 'prep') }, { type: 'park' })
      return isScreen(row.target) ? { ...closed, screen: row.target } : closed
  }
}

/** Everything a screen draws, computed from the state (useDemo's `view`; tests build it the same way). */
export function viewOf(s: DemoState) {
  return {
    todos: todos(s),
    doneCount: doneCount(s),
    workspaces: workspaces(s),
    workspace: workspaceView(s, s.wsIndex),
    mails: mails(s),
    mailCounts: mailCounts(s),
    practice: practiceView(s),
    miniMonth: miniMonthView(s),
    pickedEvent: pickedEvent(s),
    notePanels: notePanels(s),
    freeTime: freeTime(s),
    weekLoad: weekLoad(s),
    workspaceList: workspaceList(s),
    mail: mail(s),
    week: week(s),
    reviews: reviews(s),
    note: note(s),
    jobs: jobs(s),
    nowPlaying: nowPlaying(s),
    focus: focusView(s),
    switcherRows: switcherRows(s),
    switcherAdd: switcherEmptyAdd(s),
    tabs: tabsView(s, s.wsIndex),
    attempts: attempts(s),
    questions: questions(s),
    topics: topics(s),
    prep: prepView(s),
    suggestions: suggestions(s),
    /** What the round 5 designs read straight from the view: the moment, and the lists drawn as they come. */
    now: nowView(s.data.now),
    accounts: s.data.accounts,
    runs: s.data.runs,
    cooldowns: s.data.cooldowns,
    patterns: s.data.patterns,
    status: s.data.status,
    sync: s.data.sync,
    prepSync: s.data.prepSync,
    storyCheck: s.data.storyCheck,
    notePaths: s.data.notePaths,
    notes: s.data.notes,
    tokensTodayK: s.data.tokensTodayK,
    tokens14d: s.data.tokens14d,
    memBudgetGb: s.data.memBudgetGb,
  }
}
export type DemoView = ReturnType<typeof viewOf>

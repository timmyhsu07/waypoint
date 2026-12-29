// ST-F2: pure functions from the API's responses to the gallery's DemoData fields (docs/build-0.10-prompt.md DEC1,
// DEC3). Nothing here fetches, logs or keeps state; useLive.ts calls the API and hands the answers to these.

import type {
  CalEvent, Coverage, DueReview, HiddenEvent, JobStatus, ModelsStatus, NodeRow, NoteDoc, NoteHistory, NotesIndex, Practice, Prep, ProbLog,
  PrepAttempt, PrepSyncPreview, ProviderStatus, RunRow, SpotifyState, Status, StoryCheck, Suggestion, SyncPart, SyncSummary, Task, Usage, Week,
  Workspace, WorkspaceItem, WindowRow, MailThread, LinkRow,
} from '../api'
import type { SyncData, SyncId, SyncRow } from '../gallery/kit/sync'
import { hourLabel12 } from '../gallery/sample'
import { jobName } from '../panels/tokens'
import type {
  DemoData, HubWindow, NoteBlock, RemovedEvent, SampleAccount, SampleAllDay, SampleAttempt, SampleEvent, SampleJob, SampleMail, SampleNote, SamplePattern,
  SampleReview, SampleRun, SampleTab, SampleTodo, SampleTrack, SampleWindow, SampleWorkspace,
} from '../gallery/sample'

export const MEM_BUDGET_GB = 16
const WINDOW_GB = 0.25
const LIVE_TAB_GB = 0.05
const DAY3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const pad = (n: number) => String(n).padStart(2, '0')
const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const hourOf = (ms: number) => {
  const d = new Date(ms)
  return d.getHours() + d.getMinutes() / 60
}
const round1 = (n: number) => Math.round(n * 10) / 10

/** A workspace's id: its node's name as a slug ("RealTorch" -> "realtorch"). */
export function slugOf(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

/** A moment as 12-hour text when it is today, else the weekday ("Fri"). */
export function whenText(ms: number, now: number): string {
  const same = dateKey(new Date(ms)) === dateKey(new Date(now))
  return same ? hourLabel12(hourOf(ms)) : DAY3[new Date(ms).getDay()]
}

/** Like whenText, with a date once a weekday no longer says which: "5:20 PM", "Tue", "12.3". */
export function dayText(ms: number, now: number): string {
  const d = new Date(ms)
  const days = Math.round((new Date(`${dateKey(new Date(now))}T12:00:00`).getTime() - new Date(`${dateKey(d)}T12:00:00`).getTime()) / 864e5)
  return days >= 7 ? `${d.getMonth() + 1}.${d.getDate()}` : whenText(ms, now)
}

/** "3h", "1d", "12m". */
export function ageText(ms: number, now: number): string {
  const min = Math.max(0, Math.round((now - ms) / 60_000))
  if (min < 60) return `${min}m`
  if (min < 1440) return `${Math.floor(min / 60)}h`
  return `${Math.floor(min / 1440)}d`
}

/** 5 -> "5", 3100 -> "3.1K". */
const kText = (tokens: number) => `${round1(tokens / 1000).toFixed(1)}K`

/** The start of the data: empty lists and no sample content. */
export function emptyData(now: number = Date.now()): DemoData {
  return {
    now, todos: [], workspaces: [], savedTabs: {} as DemoData['savedTabs'], wsLeftOff: {} as DemoData['wsLeftOff'], wsLinks: {} as DemoData['wsLinks'], fixedWs: [], memBudgetGb: MEM_BUDGET_GB,
    mail: [], mailSent: {}, events: [], free: [], weekDays: [], week: [], allDay: [], otherWeeks: {}, notes: [], notePaths: {}, noteWs: {},
    backlinks: [], noteCommits: [], reviews: [], attempts: [], patterns: [],
    questions: [], topics: [], allTopics: [], prepHours: { done: 0, target: 0, targetHigh: 0, nextMock: '' },
    prepSync: { vault: '', folder: '', wouldMarkDone: [] }, practiceSeed: [], practiceTarget: { min: 0, max: 0 },
    accounts: [], jobs: [], modelChoices: [], runs: [], cooldowns: [], tokens14d: [], tokensTodayK: 0, tokenCapK: 0,
    stats: { freeHours: 0, repliesWaiting: 0, tokensToday: '', memoryGb: 0 }, status: [],
    sync: { rows: [], connected: true, sheet: 'none', daily: { on: true, at: '00:00', started: false, from: '2027-01-01' } },
    storyCheck: { last: '', frames: 0, found: 0 }, suggested: [], log: [], tracks: [], trackStartS: 0, switchRows: [],
  }
}

// ---- workspaces, windows, saved tabs, left-off, links

/** What the Terminal calls a window: the mode bar is open; a window with no id any more counts as closed. */
export function windowStatus(x: WindowRow): HubWindow['status'] {
  return x.mode === 'closed' || x.wid === null ? 'closed' : x.mode === 'bar' ? 'open' : 'asleep'
}

export type WorkspaceInput = {
  workspaces: Workspace[]
  nodes: NodeRow[]
  windows: WindowRow[]
  /** Saved tabs by workspace id. */
  items: Record<number, WorkspaceItem[]>
  /** Website links by node id. */
  links: Record<number, LinkRow[]>
}

const hostOf = (url: string) => {
  try {
    return new URL(url).host
  } catch {
    return url.split('/')[0]
  }
}

export function toWorkspaceData(i: WorkspaceInput): Pick<DemoData, 'workspaces' | 'savedTabs' | 'wsLeftOff' | 'wsLinks' | 'fixedWs' | 'memBudgetGb' | 'hubWindows' | 'wsTimes'> {
  const workspaces: SampleWorkspace[] = []
  const savedTabs = {} as DemoData['savedTabs']
  const wsLeftOff = {} as DemoData['wsLeftOff']
  const wsLinks = {} as DemoData['wsLinks']
  const hubWindows = {} as NonNullable<DemoData['hubWindows']>
  const wsTimes = {} as NonNullable<DemoData['wsTimes']>
  const now = Date.now()
  for (const w of i.workspaces) {
    const id = slugOf(w.name)
    const tabs = i.items[w.id] ?? []
    const open = i.windows.filter((x) => x.node_id === w.id && x.mode !== 'closed')
    const liveTabs = tabs.filter((t) => t.park_mode === 'live').length
    // No per-window memory: 0.25 GB per open window plus 0.05 GB per live saved tab, spread over the windows.
    const share = open.length ? (WINDOW_GB * open.length + LIVE_TAB_GB * liveTabs) / open.length : 0
    const gb = (x: WindowRow) => (typeof x.mem_mb === 'number' ? x.mem_mb / 1024 : share)
    const windows: SampleWindow[] = open.map((x) => ({
      app: x.app,
      title: x.title,
      mode: x.mode === 'bar' ? 'live' : 'asleep',
      estimated: typeof x.mem_mb !== 'number',
      memGb: gb(x),
    }))
    hubWindows[id] = i.windows
      .filter((x) => x.node_id === w.id)
      .map((x) => {
        const status = windowStatus(x)
        return { id: x.id, app: x.app, title: x.title, memGb: status === 'closed' ? 0 : gb(x), estimated: status !== 'closed' && typeof x.mem_mb !== 'number', status, locked: x.locked, ...(status !== 'closed' && x.space_index !== null ? { space: x.space_index } : {}) }
      })
    workspaces.push({
      nodeId: w.id,
      id,
      name: w.name,
      short: w.name.slice(0, 3).toUpperCase(),
      sub: `${open.length} ${open.length === 1 ? 'window' : 'windows'}, ${w.todos} to dos`,
      memGb: windows.reduce((n, x) => n + x.memGb, 0),
      windows,
    })
    savedTabs[id] = tabs.map((t): SampleTab => ({ title: t.title, site: hostOf(t.url), mode: t.park_mode, url: t.url }))
    wsLeftOff[id] = w.note ?? ''
    wsTimes[id] = {
      chrome: w.window_open,
      ...(w.last_opened_ms ? { opened: dayText(w.last_opened_ms, now) } : {}),
      ...(w.last_closed_ms ? { closed: dayText(w.last_closed_ms, now) } : {}),
    }
    wsLinks[id] = (i.links[w.id] ?? []).map((l) => ({ label: l.title, url: l.url, site: hostOf(l.url) }))
  }
  const fixedWs = i.nodes.filter((n) => n.fixed).map((n) => slugOf(n.name))
  return { workspaces, savedTabs, wsLeftOff, wsLinks, fixedWs, memBudgetGb: MEM_BUDGET_GB, hubWindows, wsTimes }
}

// ---- to dos

const lengthText = (min: number | null) => (min === null ? '' : min >= 60 && min % 60 === 0 ? `${min / 60}h` : `${min}m`)

export function toTodos(tasks: Task[], now: number): Pick<DemoData, 'todos'> {
  const today = dateKey(new Date(now))
  const day = (iso: string) => new Date(`${iso}T12:00:00`)
  const todos = tasks.map((t): SampleTodo => {
    let when = 'No date'
    if (t.due) {
      const gap = Math.round((day(t.due).getTime() - day(today).getTime()) / 86_400_000)
      when = gap === 0 ? 'Today' : gap < 0 ? `Late ${-gap}d` : gap < 7 ? DAY3[day(t.due).getDay()] : `${day(t.due).getMonth() + 1}.${day(t.due).getDate()}`
    }
    return { id: String(t.id), text: t.title, ws: t.box ? slugOf(t.box) : '', length: lengthText(t.minutes), when, urgent: t.importance === 3, done: t.status === 'done' }
  })
  return { todos }
}

// ---- mail

const MAIL_MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function toMail(threads: MailThread[], now: number): Pick<DemoData, 'mail' | 'mailSent'> {
  const mailSent: DemoData['mailSent'] = {}
  const mail = threads.map((t): SampleMail => {
    const d = new Date(t.date_ms)
    mailSent[t.thread_id] = { to: '', date: `${DAY3[d.getDay()]} ${d.getDate()} ${MAIL_MONTH[d.getMonth()]}, ${hourLabel12(hourOf(t.date_ms))}` }
    return {
      id: t.thread_id,
      from: t.from_name || t.from_addr,
      subject: t.subject,
      age: ageText(t.date_ms, now),
      needsReply: !!t.priority,
      unread: t.unread,
      count: t.count,
      ws: '',
      body: t.snippet ? [t.snippet] : [],
      suggested: '',
    }
  })
  return { mail, mailSent }
}

// ---- calendar: today's events, the week, free blocks

const DAY_FROM = 8
const DAY_TO = 22

const refTo = (e: CalEvent) => ({ ref: JSON.stringify([e.calendar_id, e.id]), ...(e.repeats ? { repeats: true } : {}) })
/** The real event behind a shown one, or null for one that has none. */
export function eventOf(ref: string | undefined): { calendar_id: string; id: string } | null {
  if (!ref) return null
  const [calendar_id, id] = JSON.parse(ref) as [string, string]
  return { calendar_id, id }
}
export function toRemoved(list: HiddenEvent[]): RemovedEvent[] {
  return list.map((h) => {
    const at = new Date(h.start.length === 10 ? `${h.start}T12:00:00` : h.start)
    return { id: String(h.id), title: h.summary, when: `${DAY3[at.getDay()]} ${at.toLocaleString('en-US', { month: 'short' })} ${at.getDate()}`, every: h.every }
  })
}

/** `monday` is given for a week other than this one; its events carry it as `week`. */
export function toWeekData(week: Week, now: number, monday?: string): Pick<DemoData, 'events' | 'free' | 'weekDays' | 'week' | 'allDay'> {
  const events: SampleEvent[] = []
  const allDay: SampleAllDay[] = []
  const weekDays: string[] = []
  week.days.forEach((d, day) => {
    const date = new Date(`${d.date}T12:00:00`)
    weekDays.push(`${DAY3[date.getDay()]} ${date.getDate()}`)
    for (const e of d.events as CalEvent[]) {
      if (e.all_day && !e.declined) allDay.push({ day, title: e.summary, ...(e.calendar ? { calendar: e.calendar } : {}), ...refTo(e) })
      if (e.all_day || e.declined) continue
      const s = new Date(e.start).getTime()
      const f = new Date(e.end).getTime()
      const sameDay = dateKey(new Date(f)) === dateKey(new Date(s))
      events.push({
        day, start: hourOf(s), end: sameDay ? hourOf(f) || 24 : 24, title: e.summary, ws: '', kind: 'event',
        ...(e.location ? { place: e.location } : {}), ...(e.calendar ? { calendar: e.calendar } : {}), ...(monday ? { week: monday } : {}), ...refTo(e),
      })
    }
  })
  const todayIdx = week.days.findIndex((d) => d.date === dateKey(new Date(now)))
  const today = events.filter((e) => e.day === todayIdx).sort((a, b) => a.start - b.start)
  const free: DemoData['free'] = []
  let at = DAY_FROM
  if (todayIdx >= 0) {
    for (const e of today) {
      if (e.start > at) free.push({ start: at, end: Math.min(e.start, DAY_TO) })
      at = Math.max(at, e.end)
    }
    if (at < DAY_TO) free.push({ start: at, end: DAY_TO })
  }
  return { events: today, free: free.filter((f) => f.end > f.start), weekDays, week: events, allDay }
}

// ---- notes

const titleOf = (path: string) => path.replace(/\.[^.]+$/, '').split('/').pop() ?? path

/** Markdown lines to blocks: "#" headings, "- [ ]" checks, any other non-empty line a paragraph. */
export function noteBlocks(text: string): NoteBlock[] {
  const out: NoteBlock[] = []
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line || line === '---' || line.startsWith('<!--')) continue
    const check = /^[-*]\s+\[( |x|X)\]\s+(.*)$/.exec(line)
    if (check) out.push({ kind: 'check', text: check[2], done: check[1] !== ' ' })
    else if (/^#{1,6}\s/.test(line)) out.push({ kind: 'h', text: line.replace(/^#{1,6}\s+/, '') })
    else out.push({ kind: 'p', text: line.replace(/^[-*]\s+/, '') })
  }
  return out
}

export type NotesInput = {
  index: NotesIndex
  /** The pages read (the most recent ones). */
  docs: NoteDoc[]
  /** The first page's history, if it was read. */
  history: NoteHistory | null
  nodes: NodeRow[]
  now: number
}

export function toNotes(i: NotesInput): Pick<DemoData, 'notes' | 'notePaths' | 'noteWs' | 'backlinks' | 'noteCommits'> {
  const mtime = new Map(i.index.pages.map((p) => [p.path, p.mtime_ms]))
  const nameOfSlug = new Map(i.nodes.map((n) => [slugOf(n.name), n.name]))
  const notePaths: DemoData['notePaths'] = {}
  const noteWs: DemoData['noteWs'] = {}
  const notes = i.docs.map((d): SampleNote => {
    const parts = d.path.split('/')
    const slug = parts[0] === 'workspaces' && parts.length > 2 ? parts[1] : parts[0] === 'workspaces' ? slugOf(titleOf(d.path)) : ''
    const isWeek = parts[0] === 'week'
    notePaths[d.path] = d.path
    noteWs[d.path] = nameOfSlug.has(slug) ? slug : ''
    const folder = isWeek ? 'This week' : (nameOfSlug.get(slug) ?? parts[0] ?? '')
    if (nameOfSlug.has(slug)) noteWs[folder] = slug
    const blocks = noteBlocks(d.text)
    const heading = blocks.find((b) => b.kind === 'h')
    return {
      id: d.path,
      title: heading ? heading.text : titleOf(d.path),
      folder,
      edited: mtime.has(d.path) ? whenText(mtime.get(d.path) as number, i.now) : '',
      blocks,
    }
  })
  const first = i.docs[0]
  const backlinks = (first?.backlinks ?? []).map(titleOf)
  const noteCommits = (i.history?.recent ?? []).map((ms) => ({ time: whenText(ms, i.now), note: first ? titleOf(first.path) : '', files: 1 }))
  return { notes, notePaths, noteWs, backlinks, noteCommits }
}

// ---- prep

function dueText(date: string, now: number): string {
  const gap = Math.round((new Date(`${date}T12:00:00`).getTime() - new Date(`${dateKey(new Date(now))}T12:00:00`).getTime()) / 86_400_000)
  return gap === 0 ? 'Today' : gap < 0 ? `${-gap}d late` : gap < 7 ? DAY3[new Date(`${date}T12:00:00`).getDay()] : `${gap}d`
}

function toReviews(due: DueReview[], now: number, noted: Set<string>): SampleReview[] {
  // The server counts steps from 0; the designs from 1 (step 1 is the 1 day review, 6 the 60 day check).
  return due.map((r) => ({ problem: r.title, pattern: r.patterns?.[0] ?? '', due: dueText(r.due_date, now), step: r.step + 1, slug: r.slug, hasNote: noted.has(r.slug), done: !!r.done, ...(r.difficulty ? { difficulty: r.difficulty } : {}) }))
}

function toAttempts(recent: PrepAttempt[], now: number, noted: Set<string>): SampleAttempt[] {
  const seen = new Map<string, number>()
  // Oldest first, so the tries count up; shown newest first.
  const oldestFirst = [...recent].sort((a, b) => a.at_ms - b.at_ms)
  const tries = new Map<number, number>()
  for (const a of oldestFirst) {
    const n = (seen.get(a.slug) ?? 0) + 1
    seen.set(a.slug, n)
    tries.set(a.id, n)
  }
  return [...recent]
    .sort((a, b) => b.at_ms - a.at_ms)
    .map((a) => ({
      day: whenText(a.at_ms, now),
      problem: a.title,
      result: a.verdict === 'Accepted' ? ('Accepted' as const) : ('Wrong answer' as const),
      tries: tries.get(a.id) ?? 1,
      ...(a.patterns?.[0] ? { pattern: a.patterns[0] } : {}),
      slug: a.slug,
      hasNote: noted.has(a.slug),
      done: !!a.done,
      ...(a.difficulty ? { difficulty: a.difficulty } : {}),
    }))
}

function toQuestions(log: ProbLog | undefined, now: number): Pick<DemoData, 'questions' | 'topics' | 'allTopics'> {
  return {
    questions: (log?.recent ?? []).map((q) => ({ id: String(q.id), question: q.question, topic: q.topic, day: whenText(q.at_ms, now), result: q.result, ...(q.minutes ? { minutes: q.minutes } : {}), ...(q.confidence ? { sure: q.confidence } : {}) })),
    topics: (log?.topics ?? []).map((t) => ({ name: t.topic, right: t.right, total: t.total })),
    allTopics: log?.all_topics ?? [],
  }
}

function toPatterns(coverage: Coverage[]): SamplePattern[] {
  // Weakest first already: the server also weighs confidence and how long ago.
  return coverage.map((c) => ({ name: c.pattern, solved: c.solved, total: c.total, confidence: c.avg_confidence, lastMs: c.last_ms, weak: c.weak }))
}

export function toPrep(prep: Prep, practice: Practice, now: number): Pick<DemoData, 'reviews' | 'attempts' | 'patterns' | 'questions' | 'topics' | 'allTopics' | 'prepHours' | 'practiceSeed' | 'practiceMin' | 'practiceTarget'> {
  // The server counts the goal in minutes; the designs show hours.
  const [lo, hi] = prep.week.target.map((m) => round1(m / 60))
  const noted = new Set(prep.notes ?? [])
  const practiceSeed = practice.sessions.map((s) => {
    const d = new Date(s.start_ms)
    return { day: (d.getDay() + 6) % 7, start: hourOf(s.start_ms), minutes: s.minutes }
  })
  return {
    reviews: toReviews(prep.due, now, noted),
    attempts: toAttempts(prep.recent, now, noted),
    patterns: toPatterns(prep.coverage),
    ...toQuestions(prep.probability, now),
    prepHours: { done: round1(prep.week.minutes / 60), target: lo, targetHigh: hi, nextMock: '' },
    practiceSeed,
    practiceMin: prep.week.minutes,
    practiceTarget: { min: lo, max: hi },
  }
}

/** The notes write-back would mark done in Obsidian, by file name; none while write-back is off. The vault's path stays in Page tools. */
export function toPrepSync(p: PrepSyncPreview | null): DemoData['prepSync'] {
  const name = (path: string) => (path.split('/').pop() ?? path).replace(/\.md$/, '')
  return { vault: '', folder: '', wouldMarkDone: p?.write ? p.changes.map((c) => name(c.path)) : [] }
}

// ---- models

const accountNote = (p: ProviderStatus) => {
  if (p.cooldown) {
    const t = Date.parse(p.cooldown.until)
    return `Cooling down until ${Number.isNaN(t) ? p.cooldown.until : hourLabel12(hourOf(t))}`
  }
  return p.connected ? '' : 'Not connected'
}

export function toModels(m: ModelsStatus, usage: Usage, now: number): Pick<DemoData, 'accounts' | 'jobs' | 'modelChoices' | 'runs' | 'cooldowns' | 'tokens14d' | 'tokens30d' | 'apiUsdToday' | 'tokensTodayK' | 'tokenCapK'> {
  const accounts = m.providers.map((p): SampleAccount => ({ name: p.name, via: p.kind, connected: p.connected, note: accountNote(p), today: { calls: p.today.calls, tokensK: round1(p.today.tokens / 1000), usd: p.today.est_cost_usd } }))
  // The Test job's models can't be changed, so it has no row to change them in.
  const jobs = m.jobs.filter((j) => j.editable).map((j: JobStatus): SampleJob => ({ job: jobName(j.job), models: j.order.map((o) => o.spec), fallback: '' }))
  const runs = m.runs.map((r: RunRow): SampleRun => ({ time: whenText(Date.parse(r.ts), now), job: jobName(r.job), via: r.provider ?? '—', tokens: kText(r.tokens) }))
  const cooldowns = m.cooldowns.map((c) => {
    const t = Date.parse(c.until)
    return { via: c.key, until: Number.isNaN(t) ? c.until : hourLabel12(hourOf(t)), why: c.reason }
  })
  return {
    accounts,
    jobs,
    modelChoices: m.choices,
    runs,
    cooldowns,
    tokens14d: usage.days.slice(-14).map((d) => round1(d.tokens / 1000)),
    tokens30d: usage.days.map((d) => ({
      k: round1(d.tokens / 1000),
      jobs: Object.entries(d.jobs).map(([job, n]) => ({ job: jobName(job), k: round1(n / 1000) })).sort((a, b) => b.k - a.k),
    })),
    apiUsdToday: m.cap.api_usd_today,
    tokensTodayK: round1(m.cap.tokens_today / 1000),
    tokenCapK: Math.round(m.cap.daily_token_cap / 1000),
  }
}

// ---- stats (from the loaded data), status, internships, tracks

export function toStats(d: DemoData): DemoData['stats'] {
  const hour = hourOf(d.now)
  const free = d.free.reduce((n, f) => n + Math.max(0, f.end - Math.max(f.start, hour)), 0)
  const used = d.tokensTodayK
  return {
    freeHours: round1(free),
    repliesWaiting: d.mail.filter((m) => m.needsReply).length,
    tokensToday: used ? `${used.toFixed(1)}K` : '0K',
    memoryGb: round1(d.workspaces.reduce((n, w) => n + w.memGb, 0)),
  }
}

export function toStatus(s: Status, notesGit?: NotesIndex['git']): DemoData['status'] {
  const out: DemoData['status'] = [
    { name: 'Backend', ok: true, detail: 'Up' },
    { name: 'Hammerspoon', ok: s.windows.pushed_ms !== null, detail: `${s.windows.count} windows` },
    { name: 'Chrome extension', ok: s.extension.connected, detail: s.extension.connected ? 'Connected' : 'Not connected' },
    { name: 'Google sync', ok: s.google.connected && !s.google.last_error, detail: !s.google.connected ? 'Not connected' : s.google.syncing ? 'Syncing' : 'Connected' },
    { name: 'Model', ok: s.model.ok, detail: s.model.text },
  ]
  if (notesGit) out.push({ name: 'Notes git', ok: notesGit.ok, detail: notesGit.ok ? 'Working' : 'Not working' })
  return out
}

/** Y2: the Sync page. Windows count as live while Hammerspoon pushes them, which it does at every change. */
export function toSync(s: SyncSummary, now: number): SyncData {
  const row = (id: SyncId, p: SyncPart): SyncRow => ({ id, when: p.at_ms ? dayText(p.at_ms, now) : '', said: p.error ?? p.text ?? '', ok: !p.error, busy: p.busy })
  const google = (id: SyncId, p: SyncPart): SyncRow => (s.google.connected ? row(id, p) : { ...row(id, p), ok: false, when: '', said: s.google.error ?? 'Google not connected' })
  const sheet = !s.sheet.linked ? 'none' : s.sheet.allowed ? 'linked' : 'refused'
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
  return {
    rows: [
      google('mail', s.gmail),
      google('calendar', s.calendar),
      row('prep', s.prep),
      { id: 'sheet', when: '', said: { linked: 'Linked', none: 'Not linked', refused: 'Google has to allow Sheets first' }[sheet], ok: sheet === 'linked', busy: false },
      row('story', s.story),
      {
        id: 'windows', when: '', busy: false, ok: s.windows.at_ms !== null && s.tabs.connected,
        said: `${s.windows.at_ms === null ? 'No window list yet' : count(s.windows.count, 'window')}, ${s.tabs.connected ? count(s.tabs.count, 'tab') : 'Chrome not connected'}`,
      },
    ],
    connected: s.google.connected,
    sheet,
    daily: { on: s.daily.on, at: s.daily.at, started: s.daily.started, from: s.daily.from },
  }
}

export function toInternships(check: StoryCheck, suggestions: Suggestion[], now: number): Pick<DemoData, 'storyCheck' | 'suggested'> {
  return {
    storyCheck: { last: check.last_ms ? `${whenText(check.last_ms, now)}${check.frames > 0 && check.read === 0 ? ', nothing new' : ''}` : '', frames: check.frames, found: check.found },
    suggested: suggestions.map((s) => ({ company: s.company, role: s.role, place: '', deadline: s.deadline ?? '' })),
  }
}

export function toTracks(s: SpotifyState): Pick<DemoData, 'tracks' | 'trackStartS'> {
  if (!('title' in s) || !s.title) return { tracks: [], trackStartS: 0 }
  const track: SampleTrack = { title: s.title, artist: s.artist ?? '', album: s.album ?? '', lengthS: Math.round(s.duration_s ?? 0) }
  return { tracks: [track], trackStartS: Math.round(s.position_s ?? 0) }
}

// ---- ST-F4: the server ids behind what the designs show by position, so an action finds its item by id

export type Ids = {
  /** Open windows' row ids by workspace slug, in the order toWorkspaceData lists them. */
  windows: Record<string, number[]>
  /** Saved tabs' item ids by workspace slug. */
  tabs: Record<string, number[]>
  suggestions: number[]
  /** Shown events by the gallery's key; `week` is the Monday of one that is not in this week. */
  events: Record<string, { calendar_id: string; id: string; week?: string }>
}
export const emptyIds = (): Ids => ({ windows: {}, tabs: {}, suggestions: [], events: {} })

export function workspaceIds(i: WorkspaceInput): Pick<Ids, 'windows' | 'tabs'> {
  const windows: Ids['windows'] = {}
  const tabs: Ids['tabs'] = {}
  for (const w of i.workspaces) {
    const slug = slugOf(w.name)
    windows[slug] = i.windows.filter((x) => x.node_id === w.id && x.mode !== 'closed').map((x) => x.id)
    tabs[slug] = (i.items[w.id] ?? []).map((t) => t.id)
  }
  return { windows, tabs }
}

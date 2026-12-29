// Backend calls. Relative URLs: the backend serves this page on 8787, and Vite proxies them in dev.

import type { LiveAnswer } from './live/read'

export type Health = { ok: boolean; version: string }

/** On bar (open), Stored (minimized or app hidden), or Closed (kept for its category or lock). */
export type Mode = 'bar' | 'stored' | 'closed'

/** One window (GET /api/windows): live ones most recently focused first, then Closed ones. */
export type WindowRow = {
  id: number
  wid: number | null
  app: string
  bundle_id: string | null
  title: string
  space: number | null
  space_index: number | null
  fullscreen: boolean
  mode: Mode
  locked: boolean
  node_id: number | null
  pointer: string | null
  focused_ms: number | null
  closed_ms: number | null
  /** MB of memory the app's processes use, split among its open windows; null when unknown (G1). */
  mem_mb?: number | null
}

/** One Chrome tab (GET /api/tabs), as the extension last reported it. last_accessed is ms since the epoch. */
export type TabRow = {
  id: number
  window_id: number
  index: number
  title: string
  url: string
  active: boolean
  pinned: boolean
  audible: boolean
  last_accessed: number | null
}

/** A category (GET /api/nodes) and how many windows are filed in it. */
export type NodeRow = {
  id: number
  name: string
  windows: number
  /** DEC3: Academic, Research, Internships, RealTorch and Prep can't be renamed or deleted. */
  fixed?: boolean
  /** M1: the box's own place on the Map, apart from its Workspaces card. */
  map_x?: number | null
  map_y?: number | null
}

/** The server's own message for a refused request ("A box named X already exists"). */
function detail(body: unknown): string | undefined {
  const d = (body as { detail?: unknown } | null)?.detail
  if (typeof d === 'string') return d
  if (Array.isArray(d) && typeof d[0]?.msg === 'string') return d[0].msg
  return undefined
}

async function ok(res: Response): Promise<Response> {
  if (res.ok) return res
  const body = await res.json().catch(() => null)
  throw new Error(detail(body) ?? `${res.status} ${res.statusText}`)
}

function send(method: string, path: string, body?: unknown): Promise<Response> {
  return fetch(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then(ok)
}

export async function getHealth(): Promise<Health> {
  return (await ok(await fetch('/health'))).json()
}

export async function getWindows(): Promise<WindowRow[]> {
  return (await ok(await fetch('/api/windows'))).json()
}

/** Every tab, most recently used first; connected is false while the Chrome extension isn't connected. */
export async function getTabs(): Promise<{ connected: boolean; tabs: TabRow[] }> {
  return (await ok(await fetch('/api/tabs'))).json()
}

/** Makes the tab active and its window key in Chrome. Throws the server's reason ("Tab is gone"). */
export async function focusTab(id: number): Promise<void> {
  await send('POST', `/api/tabs/${id}/focus`)
}

export async function closeTab(id: number): Promise<void> {
  await send('POST', `/api/tabs/${id}/close`)
}

export async function getSettings(): Promise<Record<string, unknown>> {
  return (await ok(await fetch('/api/settings'))).json()
}

export async function putSetting(key: string, value: unknown): Promise<void> {
  await ok(
    await fetch(`/api/settings/${encodeURIComponent(key)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value }),
    }),
  )
}

export async function getNodes(): Promise<NodeRow[]> {
  return (await ok(await fetch('/api/nodes'))).json()
}

export async function createNode(name: string): Promise<NodeRow> {
  return (await send('POST', '/api/nodes', { name })).json()
}

export async function renameNode(id: number, name: string): Promise<NodeRow> {
  return (await send('PATCH', `/api/nodes/${id}`, { name })).json()
}

/** N1: saves a box's place on the Workspaces board. */
export async function placeNode(id: number, place: { x: number; y: number; w: number; h: number }): Promise<NodeRow> {
  return (await send('PUT', `/api/nodes/${id}/place`, place)).json()
}

/** M1: saves a box's place on the Map (never moves its Workspaces card). */
export async function placeOnMap(id: number, x: number, y: number): Promise<NodeRow> {
  return (await send('PUT', `/api/nodes/${id}/place`, { board: 'map', x, y })).json()
}

/** N1 (0.7): a useful link kept with a workspace. */
export type LinkRow = { id: number; node_id: number; title: string; url: string; created_ms: number }

export async function getLinks(nodeId: number): Promise<LinkRow[]> {
  return (await ok(await fetch(`/api/nodes/${nodeId}/links`))).json()
}

export async function addLink(nodeId: number, title: string, url: string): Promise<LinkRow> {
  return (await send('POST', `/api/nodes/${nodeId}/links`, { title, url })).json()
}

export async function editLink(id: number, title: string, url: string): Promise<LinkRow> {
  return (await send('PUT', `/api/links/${id}`, { title, url })).json()
}

export async function deleteLink(id: number): Promise<void> {
  await send('DELETE', `/api/links/${id}`)
}

/** Deletes a category; its windows move to Unsorted. Returns how many moved. */
export async function deleteNode(id: number): Promise<{ moved: number }> {
  return (await send('DELETE', `/api/nodes/${id}`)).json()
}

/** Files a window (node_id null is Unsorted) and/or locks it; only the fields given change. */
export async function patchWindow(id: number, change: { node_id?: number | null; locked?: boolean }): Promise<WindowRow> {
  return (await send('PATCH', `/api/windows/${id}`, change)).json()
}

/** Forgets a Closed window. */
export async function forgetWindow(id: number): Promise<void> {
  await send('DELETE', `/api/windows/${id}`)
}

/** GET /api/google/status: sign-in and sync state (never a token). last_sync is ms since the epoch. */
export type GoogleStatus = {
  client: boolean
  connected: boolean
  connecting: boolean
  email: string | null
  error: string | null
  syncing: boolean
  /** O1: the timed sync waits while Waypoint.app is minimized. */
  paused: boolean
  last_sync: number | null
  last_error: string | null
}

export async function getGoogleStatus(): Promise<GoogleStatus> {
  return (await ok(await fetch('/api/google/status'))).json()
}

/** Starts a sync; with ifOlderThan (seconds) only if the last one is older. Resolves to whether it started. */
export async function syncGoogle(ifOlderThan?: number, only?: 'gmail' | 'calendar'): Promise<boolean> {
  const q = only ? `?only=${only}` : ifOlderThan === undefined ? '' : `?if_older_than=${ifOlderThan}`
  return (await (await send('POST', `/api/google/sync${q}`)).json()).started
}

/** O1: pauses the timed sync while Waypoint.app is minimized, or ends the pause. `keepalive` outlives the page. */
export async function pauseSync(paused: boolean, keepalive: boolean): Promise<void> {
  await ok(
    await fetch('/api/google/sync/pause', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paused }),
      keepalive,
    }),
  )
}

/** Starts the Google sign-in in the browser. Throws the server's reason (the client JSON is missing). */
export async function connectGoogle(): Promise<void> {
  await send('POST', '/api/google/connect')
}

/** Ends Waypoint's access: the sign-in is forgotten here and at Google. */
export async function disconnectGoogle(): Promise<void> {
  await send('POST', '/api/google/disconnect')
}

/** A row of GET /api/mail: one inbox thread, newest message first. */
export type MailThread = {
  thread_id: string
  subject: string
  from_name: string
  from_addr: string
  date_ms: number
  snippet: string
  unread: boolean
  count: number
  /** C1: the label for the newest message; new while it waits for triage (under 7 days old). */
  triage: Triage | null
  /** Who set it: me, rule, replied, gmail, noreply or model. */
  triage_by: string | null
  /** DEC5: flagged as needing a reply or a priority (Waypoint only, never a Gmail label). */
  priority?: boolean
}

export type Triage = 'reply' | 'fyi' | 'ignore' | 'new'
export type TriageLabel = Exclude<Triage, 'new'>

export type MailFilter = 'all' | 'unread' | 'priority'

export async function getMail(filter: MailFilter = 'all'): Promise<MailThread[]> {
  return (await (await ok(await fetch(`/api/mail?filter=${filter}`))).json()).threads
}

/** DEC5: flags a thread for NEEDS REPLY / PRIORITY, or unflags it; it stays in ALL either way. */
export async function setPriority(threadId: string, on: boolean): Promise<void> {
  await send('PUT', `/api/mail/${encodeURIComponent(threadId)}/priority`, { on })
}

export type Attachment = { filename: string; mime: string; size: number }

export type MailMessage = {
  id: string
  from_name: string
  from_addr: string
  to: string[]
  date_ms: number
  unread: boolean
  text: string | null
  html: string | null
  attachments: Attachment[]
}

export type MailThreadFull = { thread_id: string; subject: string; messages: MailMessage[] }

/** The thread's messages, oldest first. Throws "Google not connected" or "Gmail said ..." when not cached. */
export async function getThread(id: string): Promise<MailThreadFull> {
  return (await ok(await fetch(`/api/mail/threads/${encodeURIComponent(id)}`))).json()
}

/** C6: shows the thread in Gmail, in Chrome (the extension finds the account's Gmail tab or opens one). */
export async function openOriginal(threadId: string): Promise<void> {
  await send('POST', `/api/mail/threads/${encodeURIComponent(threadId)}/original`)
}

/** O2: my label for the thread; other threads keep theirs. */
export type TriageCorrection = { triage: TriageLabel; triage_by: 'me' }

export async function setTriage(threadId: string, label: TriageLabel): Promise<TriageCorrection> {
  return (await send('POST', `/api/mail/threads/${encodeURIComponent(threadId)}/triage`, { label })).json()
}

/** C1, O3: the last model call (time, how many it labeled, its error) and what waits. */
export type TriageState = {
  last_ms: number | null
  labeled: number
  error: string | null
  waiting: number
  running: boolean
  every_s: number
}

export async function getTriageState(): Promise<TriageState> {
  return (await ok(await fetch('/api/mail/triage'))).json()
}

/** Triage now: rules, then one model call for whatever waits. */
export async function triageNow(): Promise<TriageState> {
  return (await send('POST', '/api/mail/triage')).json()
}

/** B4: shows Google Calendar in Chrome, in its tab or a new one. */
export async function openGoogleCalendar(): Promise<void> {
  await send('POST', '/api/calendar/open')
}

/** One event of GET /api/calendar/week. start and end are ISO times with the offset (all-day: dates). */
export type CalEvent = {
  id: string
  calendar_id: string
  calendar: string
  color: string
  summary: string
  location: string
  start: string
  end: string
  all_day: boolean
  status: string
  transparent: boolean
  declined: boolean
  /** C3: marked done in Waypoint (Google is never written). */
  done?: boolean
  /** C2: one of a repeating event, so removing it asks: only this one, or every one. */
  repeats?: boolean
}

/** C2: an event I removed from Waypoint. Google keeps it. */
export type HiddenEvent = { id: number; summary: string; start: string; every: boolean }

/** A due date written in Notes (`date` is yyyy-mm-dd), with its page and line. */
export type NoteDue = { path: string; line: number; what: string; from: string; when: string; date: string }
export async function getNoteDues(): Promise<NoteDue[]> {
  return (await (await ok(await fetch('/api/notes/dues'))).json()).dues
}

export async function getHiddenEvents(): Promise<HiddenEvent[]> {
  return (await (await ok(await fetch('/api/calendar/hidden'))).json()).hidden
}

export async function hideEvent(e: Pick<CalEvent, 'calendar_id' | 'id'>, every: boolean): Promise<number> {
  return (await (await send('POST', '/api/calendar/hidden', { calendar_id: e.calendar_id, event_id: e.id, every })).json()).id
}

export async function putBackEvent(id: number): Promise<void> {
  await send('DELETE', `/api/calendar/hidden/${id}`)
}

/** C3: marks an event done or not done. */
export async function setEventDone(e: Pick<CalEvent, 'calendar_id' | 'id'>, done: boolean): Promise<void> {
  await send('PUT', '/api/calendar/done', { calendar_id: e.calendar_id, event_id: e.id, done })
}

export type CalDay = { date: string; events: CalEvent[] }

export type Week = { start: string; days: CalDay[]; next_event: CalEvent | null }

/** The week from start (a Monday, YYYY-MM-DD), or `days` days from it (B7's month grid, up to 42); without a
 * start, this week. */
export async function getWeek(start?: string, days?: number): Promise<Week> {
  const p = new URLSearchParams()
  if (start) p.set('start', start)
  if (days !== undefined) p.set('days', String(days))
  const q = p.size > 0 ? `?${p}` : ''
  return (await ok(await fetch(`/api/calendar/week${q}`))).json()
}

/** D1 + D4: a to do. score and hot come from the backend's priority (D4); box is its box's name. */
export type Task = {
  id: number
  title: string
  node_id: number | null
  box: string | null
  due: string | null
  minutes: number | null
  importance: 1 | 2 | 3
  status: 'open' | 'done'
  link: string | null
  notes?: string | null
  created_ms: number
  touched_ms: number
  done_ms: number | null
  score: number
  hot: boolean
}

export type TaskIn = Partial<Pick<Task, 'title' | 'node_id' | 'due' | 'minutes' | 'importance' | 'link' | 'notes' | 'status'>>

/** Open to dos ranked by priority; done ones newest first; all is open, then done. */
export async function getTasks(status: 'open' | 'done' | 'all' = 'open'): Promise<Task[]> {
  return (await (await ok(await fetch(`/api/tasks?status=${status}`))).json()).tasks
}

export async function createTask(t: TaskIn): Promise<Task> {
  return (await send('POST', '/api/tasks', t)).json()
}

/** Changes only the fields given; null clears one. */
export async function updateTask(id: number, t: TaskIn): Promise<Task> {
  return (await send('PATCH', `/api/tasks/${id}`, t)).json()
}

export async function deleteTask(id: number): Promise<void> {
  await send('DELETE', `/api/tasks/${id}`)
}

/** A1 + O4: the Today digest, built by code from SQLite. */
export type Today = {
  date: string
  tasks: Task[]
  done_today: Task[]
  deadlines: Task[]
  day: CalDay
  next_event: CalEvent | null
  unread: number
  /** C1: threads labeled Needs reply, plus new mail waiting for triage; `mail` is the newest five. */
  needs_reply: number
  /** DEC5: flagged threads still in the inbox. */
  priority: number
  mail: {
    thread_id: string
    subject: string
    from_name: string
    from_addr: string
    date_ms: number
    triage: 'reply' | 'new'
  }[]
  /** H1: reviews due today or earlier, and the oldest of them. */
  prep: { due: number; first: { slug: string; title: string; url: string } | null }
}

export async function getToday(): Promise<Today> {
  return (await ok(await fetch('/api/today'))).json()
}

/** S1 (0.19): every group of the pages in one read (backend/waypoint/live.py). `have` is "group:version" of what is loaded. */
export async function getLive(q: { groups: string[]; have: string[]; start: string; note?: string }): Promise<LiveAnswer> {
  const p = new URLSearchParams({ start: q.start })
  for (const g of q.groups) p.append('group', g)
  for (const h of q.have) p.append('have', h)
  if (q.note) p.set('note', q.note)
  return (await ok(await fetch(`/api/live?${p}`))).json()
}

// K8: the model accounts, jobs, run log, cap and cooldowns (GET /api/models).

export type ProviderId = 'claude' | 'anthropic' | 'ollama' | 'chatgpt' | 'gemini'

export type Cooldown = { key: string; kind: string; until: string; reason: string; text: string }

export type ProviderStatus = {
  id: ProviderId
  name: string
  kind: string
  connected: boolean
  cooldown: Cooldown | null
  today: { calls: number; tokens: number; est_cost_usd: number }
}

export type JobModel = { spec: string; provider: string; model: string; blocked: string | null }

export type JobStatus = {
  job: string
  feature_id: string
  order: JobModel[]
  /** No saved order: the built-in one. */
  default: boolean
  editable: boolean
  tokens_today: number
}

export type RunRow = {
  ts: string
  job: string
  provider: string | null
  model: string | null
  tokens: number
  error_kind: string | null
  fell_back: boolean
}

/** O12 Log: one run log row (GET /api/runs), newest first; result and error are the log's own texts. */
export type RunLogRow = {
  ts: string
  job: string
  feature_id: string
  model: string | null
  tokens: number
  result: string | null
  error: string | null
  ok: boolean
}

export async function getRuns(limit = 6): Promise<RunLogRow[]> {
  return (await (await ok(await fetch(`/api/runs?limit=${limit}`))).json()).runs
}

/** O6: what the Status panel shows (GET /api/status). */
export type Status = {
  google: {
    connected: boolean
    last_sync: number | null
    last_error: string | null
    syncing: boolean
    /** How old the last sync may be before something is wrong; null when nothing syncs by itself. */
    stale_ms?: number | null
  }
  windows: { count: number; pushed_ms: number | null }
  extension: { connected: boolean }
  model: { ok: boolean; text: string }
}

export async function getStatus(): Promise<Status> {
  return (await ok(await fetch('/api/status'))).json()
}

/** O14: what Spotify plays, as Hammerspoon last pushed it (GET /api/spotify); `unknown` before the first push. */
export type SpotifyState =
  | { state: 'unknown' }
  | {
      installed: boolean
      state: 'playing' | 'paused' | 'closed'
      title: string | null
      artist: string | null
      album: string | null
      position_s: number | null
      duration_s: number | null
      at_ms: number
    }

export async function getSpotify(): Promise<SpotifyState> {
  return (await ok(await fetch('/api/spotify'))).json()
}

/** K11: one local day of the run log (GET /api/models/usage): tokens, API dollars, tokens per job. */
export type UsageDay = { date: string; tokens: number; api_usd: number; jobs: Record<string, number> }

export type Usage = { days: UsageDay[]; cap: Cap }

export async function getUsage(days: 7 | 14 | 30): Promise<Usage> {
  return (await ok(await fetch(`/api/models/usage?days=${days}`))).json()
}

export type Cap = { tokens_today: number; daily_token_cap: number; api_usd_today: number; api_daily_usd_cap: number }

export type ModelsStatus = {
  providers: ProviderStatus[]
  jobs: JobStatus[]
  /** The specs the job picker offers. */
  choices: string[]
  runs: RunRow[]
  cap: Cap
  cooldowns: Cooldown[]
}

export type TestResult = { ok: true; model: string; ms: number; tokens: number } | { ok: false; kind: string; message: string }

export async function getModels(): Promise<ModelsStatus> {
  return (await ok(await fetch('/api/models'))).json()
}

/** Whether the account is signed in now. No model is called. */
export async function checkModel(provider: ProviderId): Promise<{ ok: boolean; message: string }> {
  return (await send('POST', `/api/models/${provider}/check`)).json()
}

/** One tiny call on the account (a few seconds on Claude Pro). */
export async function testModel(provider: ProviderId): Promise<TestResult> {
  return (await send('POST', `/api/models/${provider}/test`)).json()
}

/** Saves the key in the macOS Keychain; it is never sent back. */
export async function saveApiKey(key: string): Promise<void> {
  await send('PUT', '/api/models/anthropic/key', { key })
}

export async function removeApiKey(): Promise<void> {
  await send('DELETE', '/api/models/anthropic/key')
}

/** K10: save a job's models, in order; returns the job's row. Throws the server's reason. */
export async function setJobOrder(job: string, order: string[]): Promise<JobStatus> {
  return (await send('PUT', `/api/models/jobs/${encodeURIComponent(job)}`, { order })).json()
}

/** K10: back to the job's built-in models. */
export async function resetJobOrder(job: string): Promise<JobStatus> {
  return (await send('DELETE', `/api/models/jobs/${encodeURIComponent(job)}`)).json()
}

/** K2: the daily token cap (10K to 1M, in steps of 10K); returns the cap line. */
export async function setDailyCap(tokens: number): Promise<Cap> {
  return (await send('PUT', '/api/models/cap', { daily_token_cap: tokens })).json()
}

// H1, H2, H4: LeetCode practice (GET /api/prep), built by code from SQLite.

export const VERDICTS = [
  'Accepted',
  'Wrong Answer',
  'Time Limit Exceeded',
  'Memory Limit Exceeded',
  'Output Limit Exceeded',
  'Runtime Error',
  'Compile Error',
] as const

export type Verdict = (typeof VERDICTS)[number]

export type DueReview = {
  slug: string
  title: string
  difficulty: string | null
  url: string
  step: number
  due_date: string
  /** P3: marked done (here or in the Obsidian notes). */
  done?: boolean
  /** ST-G4: the problem's patterns and the last attempt's confidence (1 to 4), if any. */
  patterns?: string[]
  confidence?: number | null
}

export type PrepAttempt = {
  id: number
  slug: string
  title: string
  difficulty: string | null
  at_ms: number
  verdict: string
  lang: string | null
  source: 'ext' | 'sync' | 'manual'
  minutes: number | null
  confidence: number | null
  hint: boolean
  note: string | null
  patterns: string[]
  done?: boolean
}

export type Coverage = {
  pattern: string
  solved: number
  // Problems of this pattern in the notes or solved; 0 when there are none.
  total: number
  avg_confidence: number | null
  last_ms: number | null
  weak: boolean
}

export type PrepWeek = { week: string; minutes: number; target: [number, number] }

export type PrepTimer = { running: boolean; started_ms: number | null }

/** One try at a probability question, typed by hand (0.19 F9). */
export type ProbResult = 'right' | 'wrong' | 'hint'
export type ProbQuestion = { id: number; question: string; topic: string; at_ms: number; minutes: number | null; result: ProbResult; confidence: number | null }
export type ProbLog = { recent: ProbQuestion[]; topics: { topic: string; right: number; total: number }[]; all_topics: string[] }

export type Prep = {
  due: DueReview[]
  more: number
  recent: PrepAttempt[]
  coverage: Coverage[]
  week: PrepWeek
  timer?: PrepTimer
  /** Slugs that have an Obsidian note. */
  notes?: string[]
  /** Not sent by a backend older than 0.19. */
  probability?: ProbLog
}

export type AttemptIn = {
  /** A slug or a leetcode.com/problems/... URL. */
  problem: string
  verdict: Verdict
  minutes?: number | null
  confidence?: number | null
  hint?: boolean
  note?: string | null
}

export async function getPrep(): Promise<Prep> {
  return (await ok(await fetch('/api/prep'))).json()
}

/** SP-F1 (DEC3): the one practice timer that Prep, Today and Calendar share. */
export type PracticeSession = { start_ms: number; end_ms: number; minutes: number; closed?: boolean }
export type Practice = {
  running: boolean
  started_ms: number | null
  cap_minutes: number
  week: PrepWeek
  /** Sessions that started in the range asked for (default this ISO week), oldest first. */
  sessions: PracticeSession[]
}

export async function getPractice(range?: { from_ms: number; to_ms: number }): Promise<Practice> {
  const q = range ? `?from_ms=${range.from_ms}&to_ms=${range.to_ms}` : ''
  return (await ok(await fetch(`/api/practice${q}`))).json()
}

/** Starts the practice timer (409 if it runs). */
export async function startPractice(): Promise<Practice> {
  return (await send('POST', '/api/practice/start')).json()
}

/** Stops it; the session is null when it ran under a minute. */
export async function stopPractice(): Promise<Practice & { session: PracticeSession | null }> {
  return (await send('POST', '/api/practice/stop')).json()
}

/** Prep's names for the same timer. */
export const startPrepTimer = startPractice
export const stopPrepTimer = stopPractice

/** Logs an attempt now; refused with "Already logged" for the same problem and verdict within a minute. */
export async function addAttempt(a: AttemptIn): Promise<PrepAttempt> {
  return (await send('POST', '/api/prep/attempts', a)).json()
}

/** Logs one try at a probability question; the same one with the same result within a minute is refused. */
export async function addQuestion(q: Pick<ProbQuestion, 'question' | 'topic' | 'result'> & { minutes?: number; confidence?: number }): Promise<ProbQuestion> {
  return (await send('POST', '/api/prep/probability', q)).json()
}
export async function removeQuestion(id: number): Promise<void> {
  await send('DELETE', `/api/prep/probability/${id}`)
}

/** A problem's patterns; null goes back to the ones from its tags. */
export async function setPatterns(slug: string, patterns: string[] | null): Promise<{ patterns: string[] }> {
  return (await send('PUT', `/api/prep/problems/${encodeURIComponent(slug)}/patterns`, { patterns })).json()
}

/** P3c: the result of a sync with the Obsidian notes (counts only). */
export type PrepSyncResult = {
  read: number
  skipped: number
  imported: number
  done_from_vault: number
  written: number
  skipped_changed: number
  skipped_no_frontmatter: number
  would_write: number
}

export type PrepSyncPreview = { changes: { path: string; before: string; after: string }[]; write: boolean }

export type PrepNoteData = { title: string; number: number | null; category: string | null; done: boolean; body: string }

export async function syncPrep(): Promise<PrepSyncResult> {
  return (await send('POST', '/api/prep/sync')).json()
}

/** Y2: the Sync page. When each thing last came, what came of it, and what the daily sync does. Counts only. */
export type SyncPart = { at_ms: number | null; text: string | null; error: string | null; busy: boolean }
export type SyncDaily = { started: boolean; from: string; on: boolean; at: string }
export type SyncSummary = {
  google: { connected: boolean; error: string | null }
  gmail: SyncPart
  calendar: SyncPart
  prep: SyncPart
  story: SyncPart
  sheet: { linked: boolean; allowed: boolean }
  windows: { at_ms: number | null; count: number }
  tabs: { connected: boolean; count: number }
  daily: SyncDaily
}

export async function getSync(): Promise<SyncSummary> {
  return (await ok(await fetch('/api/sync'))).json()
}

/** The daily sync's switch and its time ("00:00" to "23:59"). */
export async function putDaily(body: { on?: boolean; at?: string }): Promise<void> {
  await send('PUT', '/api/google/daily', body)
}

export async function getPrepSyncPreview(): Promise<PrepSyncPreview> {
  return (await ok(await fetch('/api/prep/sync/preview'))).json()
}

export async function setPrepWrite(on: boolean): Promise<unknown> {
  return (await send('PUT', '/api/prep/sync/write', { on })).json()
}

export type PrepVault = { vault: string; folder: string }

/** Moves both at once, after the server checked them; a refusal is thrown with its reason. */
export async function putPrepVault(vault: string, folder: string): Promise<PrepVault> {
  return (await send('PUT', '/api/prep/vault', { vault, folder })).json()
}

export async function getPrepNote(slug: string): Promise<PrepNoteData> {
  return (await ok(await fetch(`/api/prep/notes/${encodeURIComponent(slug)}`))).json()
}

export async function markPrepDone(slug: string): Promise<unknown> {
  return (await send('POST', `/api/prep/problems/${encodeURIComponent(slug)}/done`)).json()
}

/** L10: what a saved tab does when its workspace closes. */
export type ParkMode = 'close' | 'sleep' | 'live'

export type WorkspaceState = 'LIVE' | 'MIXED' | 'ASLEEP' | 'EMPTY'

/** A box as a workspace (GET /api/workspaces), in the same order as the boxes. Times are ms since the epoch. */
export type Workspace = {
  id: number
  name: string
  /** N1: its place on the Workspaces board, in pixels; null until first dragged. */
  x: number | null
  y: number | null
  w: number | null
  h: number | null
  open: number
  closed: number
  todos: number
  tabs: number
  state: WorkspaceState
  note: string | null
  last_opened_ms: number | null
  last_closed_ms: number | null
  window_open: boolean
}

/** A tab saved in a workspace (L2). */
export type WorkspaceItem = {
  id: number
  url: string
  title: string
  tab_group: string | null
  pinned: boolean
  park_mode: ParkMode
  position: number
}

/**
 * L3: what Open did; restored says the Chrome window came back from Chrome's own copy; reopen lists the Closed
 * windows for the page to send to the shell.
 */
export type OpenResult = {
  opened: number
  reused: number
  window_id: number | null
  restored: boolean
  note: string | null
  reopen: { bundle_id: string | null; pointer: string | null }[]
}

/**
 * L4, N6: what Close did; kept says the Chrome window stays, minimized, with its sleeping and live tabs; close_wids
 * are the windows for the page to close through the shell, quit_wids one window of each app to quit.
 */
export type CloseResult = {
  saved: number
  closed: number
  slept: number
  live: number
  kept: boolean
  close_wids: number[]
  quit_wids: number[]
}

export async function getWorkspaces(): Promise<Workspace[]> {
  return (await ok(await fetch('/api/workspaces'))).json()
}

export async function getWorkspaceItems(id: number): Promise<WorkspaceItem[]> {
  return (await ok(await fetch(`/api/workspaces/${id}/items`))).json()
}

export async function setParkMode(id: number, itemId: number, mode: ParkMode): Promise<WorkspaceItem> {
  return (await send('PATCH', `/api/workspaces/${id}/items/${itemId}`, { park_mode: mode })).json()
}

export async function removeWorkspaceItem(id: number, itemId: number): Promise<void> {
  await send('DELETE', `/api/workspaces/${id}/items/${itemId}`)
}

/** Saves the most recently used Chrome window's tabs into the box. */
export async function saveWorkspaceTabs(id: number): Promise<{ saved: number; skipped: number }> {
  return (await send('POST', `/api/workspaces/${id}/snapshot`, {})).json()
}

export async function openWorkspace(id: number): Promise<OpenResult> {
  return (await send('POST', `/api/workspaces/${id}/open`)).json()
}

export async function closeWorkspace(id: number, note: string): Promise<CloseResult> {
  return (await send('POST', `/api/workspaces/${id}/close`, { note })).json()
}

/** Files the window used last before Waypoint into the box. */
export async function fileFrontWindow(id: number): Promise<WindowRow> {
  return (await send('POST', `/api/workspaces/${id}/file-front`)).json()
}

/** G1: one internship application (the backend keeps them; the pipeline page is gone, G7). Dates are YYYY-MM-DD. */
export type Application = {
  id: number
  company: string
  role: string
  track: 'quant' | 'swe' | 'ml' | 'other' | null
  stage: 'open' | 'applied' | 'oa' | 'interview' | 'offer' | 'rejected' | 'withdrawn'
  open_date: string | null
  verified: boolean
  source_url: string | null
  deadline: string | null
  referral: string | null
  note: string | null
  created_ms: number
  stage_ms: number
}

/** G7: the zero2sudo story check's last counts (never what the story showed). */
export type StoryCheck = {
  running: boolean
  last_ms: number | null
  last_error: string | null
  frames: number
  /** The frames sent to the model: only those it had not read before (0.19 T1). */
  read: number
  found: number
  new: number
}

export type Suggestion = {
  id: number
  company: string
  role: string
  track: Application['track']
  deadline: string | null
  link: string | null
  seen_ms: number
}

/** Starts a check: the extension reads the story in Chrome, then ChatGPT reads the frames. */
export async function startStoryCheck(): Promise<void> {
  await send('POST', '/api/applications/story-check')
}

export async function getStoryCheck(): Promise<StoryCheck> {
  return (await ok(await fetch('/api/applications/story-check'))).json()
}

export async function getSuggestions(): Promise<Suggestion[]> {
  return (await ok(await fetch('/api/applications/suggestions'))).json().then((b) => b.suggestions)
}

/** G2: writes the role into my Sheet's next empty row; refused with "Already in the sheet". */
export async function addSuggestion(id: number): Promise<{ tab: string; row: number }> {
  return (await send('POST', `/api/applications/suggestions/${id}/add`)).json()
}

/** G2: whether my internship Sheet is linked and the Google sign-in allows writing to it (no network). */
export type SheetState = { linked: boolean; gid: number | null; connected: boolean; allowed: boolean }

export async function getSheet(): Promise<SheetState> {
  return (await ok(await fetch('/api/sheet'))).json()
}

/** Keeps the Sheet's ID and the tab its link points at (gid); nothing is read from the Sheet. */
/** Reads the tab titles and header rows only: which of our fields Add would write, and where. */
export async function getSheetColumns(): Promise<{ columns: Record<string, string> }> {
  return (await ok(await fetch('/api/sheet/columns'))).json()
}

export async function linkSheet(url: string): Promise<SheetState> {
  return (await send('PUT', '/api/sheet', { url })).json()
}

export async function skipSuggestion(id: number): Promise<void> {
  await send('POST', `/api/applications/suggestions/${id}/skip`)
}

/** I1: a Notes page in the list (GET /api/notes). */
export type NotePage = { path: string; bytes: number; mtime_ms: number }
export type NotesIndex = { pages: NotePage[]; week: string; git: { ok: boolean; last_commit_ms: number | null } }
/** A page's text and its version (sha256 of the file); `backlinks` are the pages that link here (I2). */
export type NoteDoc = { path: string; text: string; version: string; backlinks: string[] }

/** A save refused because the file changed outside Waypoint since `base`; `version` is the file's now. */
export class NoteChanged extends Error {
  readonly version: string
  constructor(version: string) {
    super('Changed outside Waypoint')
    this.version = version
  }
}

export async function getNotes(): Promise<NotesIndex> {
  return (await ok(await fetch('/api/notes'))).json()
}

/** This ISO week's page, made from its template the first time. */
export async function ensureWeek(): Promise<{ path: string; created: boolean }> {
  return (await send('POST', '/api/notes/week')).json()
}

export async function getNote(path: string): Promise<NoteDoc> {
  return (await ok(await fetch(`/api/notes/page?path=${encodeURIComponent(path)}`))).json()
}

/** SP-F2 (DEC10): a page's commit times in the notes repo, newest first (times only). */
export type NoteHistory = { ok: boolean; count: number; last_ms: number | null; recent: number[] }

export async function getNoteHistory(path: string): Promise<NoteHistory> {
  return (await ok(await fetch(`/api/notes/history?path=${encodeURIComponent(path)}`))).json()
}

/** SP-F2 (DEC9): the 8 pages saved last, newest first. */
export async function getRecentNotes(): Promise<{ pages: { path: string; mtime_ms: number }[] }> {
  return (await ok(await fetch('/api/notes/recent'))).json()
}

export async function saveNote(path: string, text: string, base: string): Promise<{ version: string }> {
  const res = await fetch('/api/notes/page', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, text, base }),
  })
  if (res.status === 409) {
    const body = (await res.json().catch(() => null)) as { version?: unknown } | null
    throw new NoteChanged(typeof body?.version === 'string' ? body.version : '')
  }
  return (await ok(res)).json()
}

export async function createNote(path: string, text = ''): Promise<{ path: string; version: string }> {
  return (await send('POST', '/api/notes/page', { path, text })).json()
}

export async function deleteNote(path: string): Promise<void> {
  await send('DELETE', `/api/notes/page?path=${encodeURIComponent(path)}`)
}

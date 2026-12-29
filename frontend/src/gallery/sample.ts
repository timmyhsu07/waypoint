// Design gallery: the one set of sample content every variant shows (build 0.7 workspaces, Mon 14 Dec 2026,
// 5:20 PM), so the directions can be compared on the same day. Nothing here comes from the API.

import type { SyncData } from './kit/sync'

export type FixedWorkspaceId = 'research' | 'academic' | 'internships' | 'realtorch' | 'prep'
/** A workspace's id: a node's slug, so the five fixed ids plus any workspace added later. */
export type WorkspaceId = FixedWorkspaceId | (string & {})
export type WindowMode = 'live' | 'asleep'

export type SampleWindow = { app: string; title: string; mode: WindowMode; memGb: number; estimated?: boolean }
export type SampleWorkspace = {
  nodeId?: number
  id: WorkspaceId
  name: string
  short: string
  sub: string
  memGb: number
  windows: SampleWindow[]
}
export type SampleTodo = {
  id: string
  text: string
  ws: WorkspaceId
  length: string
  when: string
  urgent: boolean
  done: boolean
}
/** Hours as decimals (17.5 = 5:30 PM). `day` 0 is Monday 14 Dec. */
/** Live data only: `place` and `calendar` as Google has them (left out when empty), and `week`, the Monday (YYYY-MM-DD)
 * of an event outside the current week, so its key never matches this week's. */
export type SampleEvent = { day: number; start: number; end: number; title: string; ws: WorkspaceId; kind: 'event' | 'deadline'; place?: string; calendar?: string; week?: string } & EventRef
/** An event without a time, by weekday (0 is Monday); one row per day it covers. */
/** `due` is a date written in Notes, with the page it is on: no event, so there is nothing to remove. */
export type SampleAllDay = { day: number; title: string; calendar?: string; due?: string } & EventRef
/** A line of a page with a date: `from -> what -> when`; `date` is yyyy-mm-dd. */
export type NoteDue = { path: string; line: number; what: string; from: string; when: string; date: string }
/** `ref` is the real event behind a shown one (live only); one that repeats is asked about before it is removed. */
export type EventRef = { ref?: string; repeats?: boolean }
/** An event removed from Waypoint: `every` when all of a repeating one went. */
export type RemovedEvent = { id: string; title: string; when: string; every: boolean }
/** Live data only: another week the user opened. `failed` means it never loaded. */
export type OtherWeek = { state: 'loading' | 'ready' | 'failed'; events: SampleEvent[]; allDay: SampleAllDay[] }
export type SampleMail = {
  id: string
  from: string
  subject: string
  age: string
  needsReply: boolean
  /** Live only: what Gmail says, and how many messages the thread has. */
  unread?: boolean
  count?: number
  ws: WorkspaceId
  body: string[]
  suggested: string
}
/** `slug`, `hasNote` (its Obsidian note was read by a sync), `done` (marked done) and `difficulty` are live data only. */
export type SampleReview = { problem: string; pattern: string; due: string; step: number; slug?: string; hasNote?: boolean; done?: boolean; difficulty?: string }
/** Live data only: `confidence` (1 to 4, null when never rated), `lastMs` and `weak`; the list is then weakest first
 * already. `total` is 0 for a pattern with no notes and nothing solved. */
export type SamplePattern = { name: string; solved: number; total: number; confidence?: number | null; lastMs?: number | null; weak?: boolean }
export type SampleAttempt = { day: string; problem: string; result: 'Accepted' | 'Wrong answer'; tries: number; pattern?: string; slug?: string; hasNote?: boolean; done?: boolean; difficulty?: string }
/** One try at a probability question. */
export type SampleQuestion = { id: string; question: string; topic: string; day: string; minutes?: number; result: 'right' | 'wrong' | 'hint'; sure?: number }
/** A topic: questions right at the last try, of how many. */
export type SampleTopic = { name: string; right: number; total: number }
export type SampleNote = { id: string; title: string; folder: string; edited: string; blocks: NoteBlock[] }
export type NoteBlock =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'check'; text: string; done: boolean }
/** `today` is live data only: what the account did today, as the server counts it. */
export type SampleAccount = { name: string; via: string; connected: boolean; note: string; today?: { calls: number; tokensK: number; usd: number } }
export type SampleJob = { job: string; models: string[]; fallback: string }
export type SampleRun = { time: string; job: string; via: string; tokens: string }
export type SampleTrack = { title: string; artist: string; album: string; lengthS: number }
export type SwitchKind = 'workspace' | 'window' | 'tab' | 'todo' | 'mail' | 'command'
export type SampleSwitchRow = { group: string; kind: SwitchKind; label: string; meta: string; target: string }

/** The fixed moment every variant shows. */
export const NOW = {
  iso: '2026-12-14',
  hour: 17 + 20 / 60,
  weekday: 'Monday',
  dateLong: 'Monday, 14 December',
  dateShort: 'Mon 14 Dec',
  time: '5:20 PM',
  week: 50,
  weekLabel: 'Week 51',
  weekRange: '14 to 20 December',
  place: 'New Brunswick, NJ',
  coords: '40.5008° N, 74.4474° W',
}

export const WORKSPACES: SampleWorkspace[] = [
  {
    id: 'research', name: 'Research', short: 'RES', sub: 'GLIMPSE and time series', memGb: 1.9,
    windows: [
      { app: 'VS Code', title: 'glimpse', mode: 'live', memGb: 0.62 },
      { app: 'Chrome', title: 'UMAP paper', mode: 'live', memGb: 0.41 },
      { app: 'Terminal', title: 'ts-baseline', mode: 'live', memGb: 0.18 },
      { app: 'Zotero', title: 'library', mode: 'asleep', memGb: 0.69 },
    ],
  },
  {
    id: 'academic', name: 'Academic', short: 'ACA', sub: 'Fall 2026, 4 courses', memGb: 1.1,
    windows: [
      { app: 'Canvas', title: 'CS 344', mode: 'live', memGb: 0.38 },
      { app: 'Notability', title: 'Linear algebra', mode: 'asleep', memGb: 0.27 },
      { app: 'Chrome', title: 'Algorithms notes', mode: 'live', memGb: 0.45 },
    ],
  },
  {
    id: 'internships', name: 'Internships', short: 'INT', sub: 'Summer 2027 pipeline', memGb: 0.9,
    windows: [
      { app: 'Sheets', title: 'Tracker', mode: 'live', memGb: 0.33 },
      { app: 'Chrome', title: 'Jane Street portal', mode: 'live', memGb: 0.29 },
      { app: 'Chrome', title: 'Two Sigma', mode: 'asleep', memGb: 0.28 },
    ],
  },
  {
    id: 'realtorch', name: 'RealTorch', short: 'RTX', sub: 'Winter break build', memGb: 1.4,
    windows: [
      { app: 'Slack', title: 'RealTorch', mode: 'live', memGb: 0.52 },
      { app: 'VS Code', title: 'realtorch-web', mode: 'asleep', memGb: 0.61 },
      { app: 'Linear', title: 'Sprint 3', mode: 'live', memGb: 0.27 },
    ],
  },
  {
    id: 'prep', name: 'Prep', short: 'PRE', sub: 'NeetCode 150 and mocks', memGb: 0.7,
    windows: [
      { app: 'Chrome', title: 'LeetCode', mode: 'asleep', memGb: 0.44 },
      { app: 'Obsidian', title: 'NeetCode 150', mode: 'asleep', memGb: 0.26 },
    ],
  },
]

/** Memory budget per workspace, in GB. */
export const MEM_BUDGET_GB = 2

export const TODOS: SampleTodo[] = [
  { id: 't1', text: 'UMAP ablation, 3 seeds', ws: 'research', length: '90m', when: 'Fri', urgent: false, done: false },
  { id: 't2', text: 'Jane Street OA', ws: 'internships', length: '60m', when: 'Sun', urgent: true, done: false },
  { id: 't3', text: 'Algorithms final, DP review', ws: 'academic', length: '2h', when: 'Tue', urgent: true, done: false },
  { id: 't4', text: 'Merge Intervals review', ws: 'prep', length: '30m', when: 'Today', urgent: false, done: false },
  { id: 't5', text: 'Linear algebra pset 9', ws: 'academic', length: '3h', when: 'Thu', urgent: false, done: false },
  { id: 't6', text: 'Time series baseline write-up', ws: 'research', length: '1h', when: 'Wed', urgent: false, done: false },
  { id: 't7', text: 'Two Sigma follow-up', ws: 'internships', length: '15m', when: 'Late 9d', urgent: false, done: false },
  { id: 't8', text: 'RealTorch onboarding doc', ws: 'realtorch', length: '45m', when: 'Wed', urgent: false, done: false },
  { id: 't9', text: 'Course Schedule, redo', ws: 'prep', length: '25m', when: 'Wed', urgent: false, done: true },
]

/** Today's events (Monday). */
export const EVENTS: SampleEvent[] = [
  { day: 0, start: 9.5, end: 10.75, title: 'CS 344 lecture', ws: 'academic', kind: 'event', repeats: true },
  { day: 0, start: 13, end: 13.75, title: 'Lab sync', ws: 'research', kind: 'event', repeats: true },
  { day: 0, start: 15, end: 16.5, title: 'Algorithms review session', ws: 'academic', kind: 'event' },
  { day: 0, start: 19, end: 19.75, title: 'Mock interview', ws: 'prep', kind: 'event' },
]

/** Today's free blocks, between 8 AM and 10 PM. */
export const FREE: { start: number; end: number }[] = [
  { start: 10.75, end: 13 },
  { start: 13.75, end: 15 },
  { start: 16.5, end: 19 },
]

export const WEEK_DAYS = ['Mon 14', 'Tue 15', 'Wed 16', 'Thu 17', 'Fri 18', 'Sat 19', 'Sun 20']

export const WEEK: SampleEvent[] = [
  ...EVENTS,
  { day: 1, start: 8.5, end: 11.5, title: 'Algorithms final', ws: 'academic', kind: 'deadline' },
  { day: 1, start: 14, end: 15, title: 'Imaging lab meeting', ws: 'research', kind: 'event' },
  { day: 2, start: 10, end: 10.5, title: 'RealTorch standup', ws: 'realtorch', kind: 'event', repeats: true },
  { day: 2, start: 16, end: 17, title: 'Time series check-in', ws: 'research', kind: 'event' },
  { day: 3, start: 18, end: 19, title: 'CSO e-board', ws: 'academic', kind: 'event' },
  { day: 3, start: 21, end: 22, title: 'Pset 9 due', ws: 'academic', kind: 'deadline' },
  { day: 4, start: 11, end: 12, title: 'GLIMPSE group', ws: 'research', kind: 'event' },
  { day: 5, start: 11, end: 12, title: 'Mock interview', ws: 'prep', kind: 'event' },
  { day: 6, start: 20, end: 22, title: 'Jane Street OA due', ws: 'internships', kind: 'deadline' },
]

export const MAIL: SampleMail[] = [
  {
    id: 'm1', from: 'RealTorch', subject: 'Winter break start date', age: '1d', needsReply: true, ws: 'realtorch',
    body: ['Hi Tim,', 'Can you start on Dec 23, or would the 28th work better?', 'We would pair you with the web team for the first week.'],
    suggested: 'Thanks! Dec 28 works best for me, after finals.',
  },
  {
    id: 'm2', from: 'Imaging lab', subject: 'Segmentation QC, batch 3', age: '3h', needsReply: true, ws: 'research',
    body: ['Batch 3 is up on the drive.', 'Could you run QC before Thursday and flag slides under 0.8 Dice?'],
    suggested: 'Will do, I can have the QC done by Wednesday night.',
  },
  {
    id: 'm3', from: 'Jane Street Recruiting', subject: 'Your online assessment link', age: '2h', needsReply: false, ws: 'internships',
    body: ['Your assessment is ready.', 'Complete it by Sunday, Dec 20 at 11:59 PM ET.'],
    suggested: '',
  },
  {
    id: 'm4', from: 'TRACE AI Lab', subject: 'Lab sync moved to 1 PM', age: '4h', needsReply: false, ws: 'research',
    body: ["Today's sync is at 1 PM in the usual room."],
    suggested: '',
  },
  {
    id: 'm5', from: 'Rutgers Registrar', subject: 'Spring 2027 registration window', age: '1d', needsReply: false, ws: 'academic',
    body: ['Your registration window opens Dec 16 at 9 AM.'],
    suggested: '',
  },
]

export const REVIEWS: SampleReview[] = [
  { problem: 'Merge Intervals', pattern: 'Intervals', due: 'Today', step: 3 },
  { problem: 'Coin Change', pattern: 'DP 1D', due: '1d late', step: 2 },
  { problem: 'Course Schedule', pattern: 'Graphs', due: 'Wed', step: 2 },
  { problem: 'LRU Cache', pattern: 'Linked list', due: 'Fri', step: 1 },
]

export const PATTERNS: SamplePattern[] = [
  { name: 'Arrays', solved: 9, total: 9 }, { name: 'Two pointers', solved: 5, total: 5 },
  { name: 'Sliding window', solved: 4, total: 6 }, { name: 'Stack', solved: 5, total: 7 },
  { name: 'Binary search', solved: 3, total: 7 }, { name: 'Linked list', solved: 6, total: 11 },
  { name: 'Trees', solved: 8, total: 15 }, { name: 'Tries', solved: 1, total: 3 },
  { name: 'Heap', solved: 2, total: 7 }, { name: 'Backtracking', solved: 3, total: 9 },
  { name: 'Graphs', solved: 4, total: 13 }, { name: 'DP 1D', solved: 3, total: 12 },
  { name: 'DP 2D', solved: 1, total: 11 }, { name: 'Intervals', solved: 4, total: 6 },
  { name: 'Greedy', solved: 4, total: 8 }, { name: 'Bit', solved: 2, total: 8 },
]

export const ATTEMPTS: SampleAttempt[] = [
  { day: 'Sun', problem: 'Merge Intervals', result: 'Accepted', tries: 3 },
  { day: 'Sun', problem: 'Coin Change', result: 'Wrong answer', tries: 1 },
  { day: 'Sat', problem: 'Course Schedule', result: 'Accepted', tries: 4 },
  { day: 'Fri', problem: 'Top K Frequent', result: 'Accepted', tries: 4 },
]

/** This ISO week's practice against the app's 12 to 15 hour goal (`target` is the low end). */
export const PREP_HOURS = { done: 6.5, target: 12, targetHigh: 15, nextMock: 'Sat 11:00 AM' }

export const NOTES: SampleNote[] = [
  {
    id: 'week-51', title: 'Week 51', folder: 'This week', edited: '4:40 PM',
    blocks: [
      { kind: 'p', text: 'Finals week. Algorithms on Tuesday, then the OA before Sunday night.' },
      { kind: 'h', text: 'Goals' },
      { kind: 'check', text: 'Algorithms final, DP review', done: false },
      { kind: 'check', text: 'Jane Street OA', done: false },
      { kind: 'check', text: 'UMAP ablation with 3 seeds', done: false },
      { kind: 'check', text: 'Course Schedule redo', done: true },
      { kind: 'h', text: 'Notes' },
      { kind: 'p', text: 'Ablation: seed 2 drifts after epoch 40. Try a lower learning rate before adding seeds.' },
      { kind: 'p', text: 'RealTorch wants a start date. Ask about Dec 28 so finals are done.' },
      { kind: 'p', text: 'Algorithms -> cheat sheet -> December 15' },
      { kind: 'h', text: 'Links' },
      { kind: 'p', text: 'See [[GLIMPSE log]] and [[Winter plan]] for the longer picture.' },
    ],
  },
  {
    id: 'glimpse-log', title: 'GLIMPSE log', folder: 'Research', edited: 'Fri',
    blocks: [
      { kind: 'p', text: 'UMAP with n_neighbors 15 keeps the cluster boundaries; 50 smears the two smallest groups together.' },
      { kind: 'h', text: 'Next' },
      { kind: 'check', text: 'Run the ablation with 3 seeds', done: false },
      { kind: 'check', text: 'Plot trustworthiness per seed', done: false },
    ],
  },
  {
    id: 'time-series', title: 'Time series', folder: 'Research', edited: 'Thu',
    blocks: [
      { kind: 'p', text: 'Baseline: seasonal naive beats the LSTM on 3 of 5 series. Write that up before trying anything bigger.' },
    ],
  },
  {
    id: 'oa-prep', title: 'OA prep', folder: 'Internships', edited: 'Sun',
    blocks: [
      { kind: 'h', text: 'Plan' },
      { kind: 'p', text: 'Two problems in 90 minutes. Warm up with two mediums the same morning.' },
      { kind: 'check', text: 'Practice timed set on Saturday', done: false },
    ],
  },
  {
    id: 'algo-dp', title: 'Algorithms DP', folder: 'Academic', edited: 'Sat',
    blocks: [
      { kind: 'p', text: 'Knapsack, LIS, edit distance, matrix chain. State, transition, base case, order.' },
    ],
  },
  {
    id: 'onboarding', title: 'Onboarding', folder: 'RealTorch', edited: 'Wed',
    blocks: [{ kind: 'p', text: 'Repo access, design system, first ticket on the web team.' }],
  },
  // Older pages, so the year, month and week folders have something in them.
  { id: 'ablation', title: '2026-12-14 Ablation run', folder: 'Research', edited: '2:10 PM', blocks: [{ kind: 'p', text: 'Seeds 1 to 3 queued at 1:30 PM. Learning rate 3e-4, 60 epochs.' }, { kind: 'check', text: 'Check seed 2 at epoch 40', done: false }] },
  { id: 'week-50', title: 'Week 50', folder: 'This week', edited: 'Sun', blocks: [{ kind: 'h', text: 'Done' }, { kind: 'check', text: 'Linear algebra pset 8', done: true }, { kind: 'check', text: 'RealTorch call', done: true }, { kind: 'h', text: 'Carried over' }, { kind: 'check', text: 'UMAP ablation', done: false }] },
  { id: 'finals-plan', title: '2026-w50-dec10-finals-plan', folder: 'Academic', edited: 'Thu', blocks: [{ kind: 'p', text: 'Algorithms Tuesday, linear algebra Thursday. Two past papers each.' }] },
  { id: 'week-49', title: 'Week 49', folder: 'This week', edited: 'Dec 6', blocks: [{ kind: 'p', text: 'The club demo went well. GLIMPSE is behind by two runs.' }] },
  { id: 'month-12', title: 'December 2026', folder: 'month', edited: 'Dec 1', blocks: [{ kind: 'h', text: 'This month' }, { kind: 'check', text: 'Finish finals', done: false }, { kind: 'check', text: 'Start the winter build', done: false }, { kind: 'check', text: 'Ten applications', done: true }] },
  { id: 'week-48', title: 'Week 48', folder: 'This week', edited: 'Nov 29', blocks: [{ kind: 'p', text: 'Short week. Two applications and the Thanksgiving break.' }] },
  { id: 'lab-sync', title: '2026-11-17 Lab sync', folder: 'Research', edited: 'Nov 17', blocks: [{ kind: 'p', text: 'Trustworthiness first, then the figure for the poster.' }] },
  { id: 'month-11', title: 'November 2026', folder: 'month', edited: 'Nov 2', blocks: [{ kind: 'p', text: 'Poster, midterms, and the first round of applications.' }] },
  { id: 'year-2026', title: '2026', folder: 'year', edited: 'Jan 4', blocks: [{ kind: 'h', text: 'This year' }, { kind: 'check', text: 'One research poster', done: true }, { kind: 'check', text: 'A summer 2027 internship', done: false }] },
  { id: 'first-day', title: '2025-09-02 First day', folder: 'Academic', edited: 'Sep 2', blocks: [{ kind: 'p', text: 'Schedule, office hours, and who to ask about the lab.' }] },
]

export const BACKLINKS = ['GLIMPSE log', 'OA prep', 'Algorithms DP']

/** Website links per workspace (Notes' Links tab); `site` is the host, shown by some designs. */
const LINKS_RAW: Record<WorkspaceId, { label: string; url: string }[]> = {
  research: [{ label: 'UMAP docs', url: 'umap-learn.example.org' }, { label: 'Paper library', url: 'library.example.org' }],
  academic: [{ label: 'Course page', url: 'canvas.example.edu/cs344' }, { label: 'Registrar', url: 'registrar.example.edu' }],
  internships: [{ label: 'Tracker sheet', url: 'sheets.example.com/tracker' }, { label: 'Portal', url: 'careers.example.com' }],
  realtorch: [{ label: 'Team board', url: 'board.example.com/sprint3' }],
  prep: [{ label: 'Problem list', url: 'practice.example.com/150' }],
}
export const WS_LINKS: Record<WorkspaceId, { label: string; url: string; site: string }[]> = Object.fromEntries(
  Object.entries(LINKS_RAW).map(([ws, list]) => [ws, list.map((l) => ({ ...l, site: l.url.split('/')[0] }))]),
) as Record<WorkspaceId, { label: string; url: string; site: string }[]>

/** Which workspace each note belongs to, by folder. */
export const NOTE_WS: Record<string, WorkspaceId> = {
  Research: 'research', Academic: 'academic', Internships: 'internships', RealTorch: 'realtorch', 'This week': 'research',
}

/** The notes repo's recent commits (Notes' History tab). */
export const NOTE_COMMITS = [
  { time: '5:00 PM', note: 'Week 51', files: 1 },
  { time: '4:30 PM', note: 'GLIMPSE log', files: 2 },
  { time: '1:00 PM', note: 'OA prep', files: 1 },
  { time: 'Sun 9:00 PM', note: 'Algorithms DP', files: 1 },
]

/** What each workspace's last Close note said, and the saved tabs with their park mode. */
export type TabMode = 'close' | 'sleep' | 'live'
/** `url` is live data only. */
export type SampleTab = { title: string; site: string; mode: TabMode; url?: string }
export const WS_LEFT_OFF: Record<WorkspaceId, string> = {
  research: 'Seed 2 drifts after epoch 40; try a lower rate.',
  academic: 'DP review, up to edit distance.',
  internships: 'Waiting on the OA window.',
  realtorch: 'Onboarding doc half written.',
  prep: 'Stopped after Merge Intervals.',
}
export const WS_TABS: Record<WorkspaceId, SampleTab[]> = {
  research: [
    { title: 'UMAP paper', site: 'papers.example.org', mode: 'live' },
    { title: 'Trust metrics', site: 'docs.example.org', mode: 'sleep' },
    { title: 'Seed notes', site: 'notes.example.org', mode: 'close' },
  ],
  academic: [
    { title: 'Algorithms notes', site: 'canvas.example.edu', mode: 'sleep' },
    { title: 'Pset 9', site: 'grades.example.edu', mode: 'close' },
  ],
  internships: [
    { title: 'Portal', site: 'careers.example.com', mode: 'live' },
    { title: 'Offer letter FAQ', site: 'help.example.com', mode: 'close' },
  ],
  realtorch: [{ title: 'Sprint 3 board', site: 'board.example.com', mode: 'sleep' }],
  prep: [
    { title: 'Merge Intervals', site: 'practice.example.com', mode: 'live' },
    { title: 'Coin Change', site: 'practice.example.com', mode: 'close' },
  ],
}
/** Round 2's name for the saved tabs (same data). */
export const SAVED_TABS = WS_TABS
/** The five fixed workspaces cannot be renamed or deleted. */
export const FIXED_WS: WorkspaceId[] = ['research', 'academic', 'internships', 'realtorch', 'prep']

/** Practice sessions this week: day 0 is Monday, start as a decimal hour. */
export const PRACTICE_SEED = [
  { day: 5, start: 10, minutes: 120 },
  { day: 6, start: 9, minutes: 150 },
  { day: 0, start: 16, minutes: 120 },
]
export const PRACTICE_TARGET_H = { min: 12, max: 15 }

export const ACCOUNTS: SampleAccount[] = [
  { name: 'Claude Pro', via: 'claude -p', connected: true, note: 'Test passed in 2.4 s' },
  { name: 'Anthropic API', via: 'Key in Keychain', connected: true, note: 'Backup only' },
  { name: 'Ollama', via: '127.0.0.1:11434', connected: false, note: 'Not running' },
  { name: 'ChatGPT', via: 'codex exec', connected: true, note: 'Cooling down until 6:05 PM' },
  { name: 'Gemini', via: 'gemini CLI', connected: true, note: 'Test passed in 3.1 s' },
]

/** Each job's models in the order they are tried; clicking cycles the first one. */
export const JOBS: SampleJob[] = [
  { job: 'Parse event', models: ['Haiku 5.5', 'Sonnet 5.5'], fallback: 'Pro, then API' },
  { job: 'Draft reply', models: ['Sonnet 5.5', 'Haiku 5.5'], fallback: 'Pro, then API' },
  { job: 'Story check', models: ['ChatGPT', 'Haiku 5.5'], fallback: 'ChatGPT login' },
  { job: 'Shutdown note', models: ['Haiku 5.5', 'Sonnet 5.5'], fallback: 'Pro' },
]
export const MODEL_CHOICES = ['Haiku 5.5', 'Sonnet 5.5', 'Opus 5.5', 'ChatGPT', 'Gemini']

export const RUNS: SampleRun[] = [
  { time: '5:02 PM', job: 'Parse event', via: 'Pro', tokens: '0.3K' },
  { time: '3:40 PM', job: 'Story check', via: 'ChatGPT', tokens: '1.1K' },
  { time: '11:18 AM', job: 'Draft reply', via: 'Pro', tokens: '1.4K' },
  { time: '9:01 AM', job: 'Shutdown note', via: 'Pro', tokens: '0.3K' },
]

/** Token cap in thousands; tokens used today. */
export const TOKEN_CAP_K = 50
export const TOKENS_TODAY_K = 3.1
/** Tokens per day, 1 to 14 Dec, in thousands. */
export const TOKENS_14D = [2.1, 3.4, 1.2, 4.8, 6.9, 3.3, 0.4, 2.7, 5.1, 3.9, 2.2, 4.4, 1.8, 3.1]

export const TRACKS: SampleTrack[] = [
  { title: 'Low Orbit', artist: 'Kaito Mori', album: 'Signal Fade', lengthS: 238 },
  { title: 'Night Shift', artist: 'Ana Lune', album: 'Glasshouse', lengthS: 201 },
  { title: 'Paper Planes', artist: 'Oslo Park', album: 'Weekday', lengthS: 255 },
]
export const TRACK_START_S = 105

export type LogEntry = { time: string; verb: string; what: string }
export const LOG: LogEntry[] = [
  { time: '5:14 PM', verb: 'Filed', what: 'Chrome to Research' },
  { time: '5:02 PM', verb: 'Synced', what: 'Gmail, 2 new' },
  { time: '4:48 PM', verb: 'Parsed', what: 'Lunch with lab' },
  { time: '4:30 PM', verb: 'Done', what: 'Merge Intervals review' },
  { time: '4:05 PM', verb: 'Slept', what: 'Prep, freed 0.7 GB' },
]

/** Today's headline numbers. */
export const STATS = { freeHours: 6.0, repliesWaiting: 2, tokensToday: '3.1K', memoryGb: 6.0 }

/** The switcher's rows before typing; `target` is a screen, a workspace id, a mail id or a command. */
export const SWITCH_ROWS: SampleSwitchRow[] = [
  { group: 'Workspaces', kind: 'workspace', label: 'Research', meta: '4 windows', target: 'research' },
  { group: 'Workspaces', kind: 'workspace', label: 'Internships', meta: '3 windows', target: 'internships' },
  { group: 'Workspaces', kind: 'workspace', label: 'Academic', meta: '3 windows', target: 'academic' },
  { group: 'Windows', kind: 'window', label: 'Jane Street portal', meta: 'Chrome, Internships', target: 'internships' },
  { group: 'Windows', kind: 'window', label: 'glimpse', meta: 'VS Code, Research', target: 'research' },
  { group: 'Tabs', kind: 'tab', label: 'LeetCode, Merge Intervals', meta: 'Chrome, Prep', target: 'prep' },
  { group: 'To do', kind: 'todo', label: 'Jane Street OA', meta: 'Sun, 60m', target: 'today' },
  { group: 'Mail', kind: 'mail', label: 'Your online assessment link', meta: 'Jane Street Recruiting', target: 'm3' },
  { group: 'Commands', kind: 'command', label: 'Start focus', meta: '25 min timer', target: 'focus' },
  { group: 'Commands', kind: 'command', label: 'Park Prep', meta: 'Sleep 2 windows', target: 'park-prep' },
  { group: 'Commands', kind: 'command', label: 'Open Calendar', meta: 'This week', target: 'calendar' },
]

/** 8 AM to 10 PM, the hours every day view spans. */
export const DAY_START = 8
export const DAY_END = 22

/** 12-hour label for a decimal hour: 17.5 -> "5:30 PM", 9 -> "9 AM" (compact drops ":00"). */
export function hourLabel12(h: number, compact = false): string {
  const total = Math.round(h * 60)
  const hh = Math.floor(total / 60) % 24
  const mm = total % 60
  const ap = hh < 12 ? 'AM' : 'PM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  if (compact && mm === 0) return `${h12} ${ap}`
  return `${h12}:${String(mm).padStart(2, '0')} ${ap}`
}

export function workspaceOf(id: WorkspaceId): SampleWorkspace {
  const ws = WORKSPACES.find((w) => w.id === id)
  if (!ws) throw new Error(`unknown workspace ${id}`)
  return ws
}

// ---- build 0.7 detail for the deeper screens (2026-12-20): what the real pages show beyond the basics

/** Internships the last zero2sudo story check found, waiting under Suggested (Add writes a row to the Sheet). */
export const SUGGESTED: { company: string; role: string; place: string; deadline: string }[] = [
  { company: 'Hudson River Trading', role: 'Software Engineering Intern', place: 'New York', deadline: 'Rolling' },
  { company: 'Ramp', role: 'Software Engineer Intern', place: 'New York', deadline: 'Jan 15' },
  { company: 'Jump Trading', role: 'Quant Developer Intern', place: 'Chicago', deadline: 'Jan 8' },
]
export const STORY_CHECK = { last: 'Today, 3:40 PM', frames: 12, found: 3 }

/** A provider that refused is skipped until the time shown. */
export const COOLDOWNS: { via: string; until: string; why: string }[] = [
  { via: 'ChatGPT', until: '6:05 PM', why: 'Rate limited at 5:05 PM' },
]

/** The Map's Status panel: what the backend already knows, no probes. */
/** The Sync page (Y2), as the sample day finds it. */
export const SYNC: SyncData = {
  rows: [
    { id: 'mail', when: '5:18 PM', said: '3 threads changed', ok: true, busy: false },
    { id: 'calendar', when: '5:18 PM', said: '4 calendars, 31 events', ok: true, busy: false },
    { id: 'prep', when: '8:00 AM', said: '150 notes read, 1 marked done', ok: true, busy: false },
    { id: 'sheet', when: '', said: 'Linked', ok: true, busy: false },
    { id: 'story', when: '3:40 PM', said: '3 found, 2 new', ok: true, busy: false },
    { id: 'windows', when: '', said: '14 windows, 23 tabs', ok: true, busy: false },
  ],
  connected: true,
  sheet: 'linked',
  daily: { on: true, at: '00:00', started: false, from: '2027-01-01' },
}

export const STATUS: { name: string; ok: boolean; detail: string }[] = [
  { name: 'Backend', ok: true, detail: 'Up 2 days' },
  { name: 'Hammerspoon', ok: true, detail: 'Hotkey on, 14 windows' },
  { name: 'Chrome extension', ok: true, detail: 'Connected, 23 tabs' },
  { name: 'Google sync', ok: true, detail: '2 min ago' },
  { name: 'Notes git', ok: true, detail: 'Committed 4:55 PM' },
  { name: 'Ollama', ok: false, detail: 'Not running' },
]

/** Each mail's header as sent, for Original. */
export const MAIL_SENT: Record<string, { to: string; date: string }> = {
  m1: { to: 'Tim Hsu', date: 'Sun 13 Dec, 4:12 PM' },
  m2: { to: 'Tim Hsu, imaging-lab list', date: 'Mon 14 Dec, 2:05 PM' },
  m3: { to: 'Tim Hsu', date: 'Mon 14 Dec, 3:18 PM' },
  m4: { to: 'TRACE AI Lab', date: 'Mon 14 Dec, 1:02 PM' },
  m5: { to: 'Tim Hsu', date: 'Sun 13 Dec, 9:00 AM' },
}

/** Prep's Obsidian sync: where the NeetCode notes are read from, and what a sync would change now. */
export const PREP_SYNC = { vault: '~/Technicals', folder: 'NeetCode 150', wouldMarkDone: ['Valid Anagram', 'Group Anagrams'] }

/** Notes kept as files: the page's path, shown as the note's location. */
export const NOTE_DUES: NoteDue[] = [{ path: 'week/2026-w51.md', line: 8, what: 'cheat sheet', from: 'Algorithms', when: 'December 15', date: '2026-12-15' }]

export const BLANK_TEXT = `# This week
Algorithms -> cheat sheet -> December 15
GLIMPSE -> batch 3 figures -> December 18
Example Co -> online assessment -> December 13

// nothing here needs a title or a folder
- [ ] ask the lab about the figures #research
- [x] pset 8 #academic
`

export const NOTE_PATHS: Record<string, string> = {
  'week-51': 'week/2026-w51.md',
  'glimpse-log': 'workspaces/research/glimpse-log.md',
  'time-series': 'workspaces/research/time-series.md',
  'oa-prep': 'workspaces/internships/2026-12-13 oa-prep.md',
  'algo-dp': 'workspaces/academic/algorithms-dp.md',
  onboarding: 'workspaces/realtorch/2026-12-09 onboarding.md',
  ablation: 'workspaces/research/2026-12-14 ablation-run.md',
  'week-50': 'week/2026-w50.md',
  'finals-plan': 'workspaces/academic/weeks/2026-w50-dec10-finals-plan.md',
  'week-49': 'week/2026-w49.md',
  'month-12': 'month/2026-12.md',
  'week-48': 'week/2026-w48.md',
  'lab-sync': 'workspaces/research/2026-11-17 lab-sync.md',
  'month-11': 'month/2026-11.md',
  'year-2026': 'year/2026.md',
  'first-day': 'workspaces/academic/2025-09-02 first-day.md',
}

// ---- the data bundle (build 0.10, DEC1 and DEC2): everything a screen shows, in one object the state holds,
// so the live app can replace it with real data. The constants above stay exported for the designs.

/** A window filed in a workspace, closed ones too; `id` is the server's. */
export type HubWindow = { id: number; app: string; title: string; memGb: number; /** No reading of its own: memGb is a guess. */ estimated?: boolean; status: 'open' | 'asleep' | 'closed'; locked: boolean; /** Its Space's number; left out when not known. */ space?: number }

export const QUESTIONS: SampleQuestion[] = [
  { id: 'q1', question: 'Expected flips to see HH', topic: 'Expectation', day: 'Sun', minutes: 9, result: 'right', sure: 3 },
  { id: 'q2', question: 'Stick broken in three', topic: 'Geometry', day: 'Sun', minutes: 14, result: 'hint', sure: 2 },
  { id: 'q3', question: 'Two aces, one is known', topic: 'Conditional', day: 'Sat', minutes: 6, result: 'right', sure: 4 },
  { id: 'q4', question: 'Random walk to +3 or -2', topic: 'Markov chains', day: 'Fri', minutes: 12, result: 'wrong', sure: 1 },
  { id: 'q5', question: 'Shared birthday, 23 people', topic: 'Counting', day: 'Thu', minutes: 4, result: 'right', sure: 4 },
]
export const TOPICS: SampleTopic[] = [
  { name: 'Markov chains', right: 1, total: 8 },
  { name: 'Games and stopping', right: 2, total: 9 },
  { name: 'Geometry', right: 2, total: 6 },
  { name: 'Conditional', right: 5, total: 12 },
  { name: 'Expectation', right: 7, total: 14 },
  { name: 'Distributions', right: 4, total: 8 },
  { name: 'Counting', right: 8, total: 10 },
]

export type DemoData = {
  /** The moment shown, as epoch milliseconds (local time). */
  now: number
  todos: SampleTodo[]
  workspaces: SampleWorkspace[]
  savedTabs: Record<WorkspaceId, SampleTab[]>
  wsLeftOff: Record<WorkspaceId, string>
  wsLinks: Record<WorkspaceId, { label: string; url: string; site: string }[]>
  fixedWs: WorkspaceId[]
  memBudgetGb: number
  /** Live data only: `workspaces[].windows` leaves the closed ones out. */
  hubWindows?: Record<WorkspaceId, HubWindow[]>
  /** Live data only: when each workspace was last opened and closed (its left-off note is written on closing), and
   * whether its own Chrome window is open. */
  wsTimes?: Record<WorkspaceId, { opened?: string; closed?: string; chrome?: boolean }>
  mail: SampleMail[]
  mailSent: Record<string, { to: string; date: string }>
  events: SampleEvent[]
  free: { start: number; end: number }[]
  weekDays: string[]
  week: SampleEvent[]
  /** Live data only: this week's all-day events, and the other weeks opened so far, by Monday (YYYY-MM-DD). */
  allDay?: SampleAllDay[]
  /** Events removed from Waypoint, newest first, to put back. */
  removed?: RemovedEvent[]
  otherWeeks?: Record<string, OtherWeek>
  notes: SampleNote[]
  /** The blank Notes page's text (sample only; live it is read from notes.md). */
  blank?: string
  notePaths: Record<string, string>
  noteWs: Record<string, WorkspaceId>
  backlinks: string[]
  noteCommits: { time: string; note: string; files: number }[]
  /** The due dates written in Notes, soonest first. */
  dues?: NoteDue[]
  reviews: SampleReview[]
  attempts: SampleAttempt[]
  patterns: SamplePattern[]
  questions: SampleQuestion[]
  topics: SampleTopic[]
  /** Every topic a question can have. */
  allTopics: string[]
  prepHours: { done: number; target: number; targetHigh: number; nextMock: string }
  prepSync: { vault: string; folder: string; wouldMarkDone: string[] }
  practiceSeed: { day: number; start: number; minutes: number }[]
  /** Live data only: this week's minutes as the server counts them, the timer's sessions plus minutes logged with a problem. */
  practiceMin?: number
  practiceTarget: { min: number; max: number }
  accounts: SampleAccount[]
  jobs: SampleJob[]
  modelChoices: string[]
  runs: SampleRun[]
  cooldowns: { via: string; until: string; why: string }[]
  tokens14d: number[]
  tokensTodayK: number
  /** Live data only: the last 30 days, oldest first, with each day's tokens by job, most first. */
  tokens30d?: { k: number; jobs: { job: string; k: number }[] }[]
  /** Live data only: what the API account cost today. */
  apiUsdToday?: number
  tokenCapK: number
  stats: { freeHours: number; repliesWaiting: number; tokensToday: string; memoryGb: number }
  status: { name: string; ok: boolean; detail: string }[]
  sync: SyncData
  storyCheck: { last: string; frames: number; found: number }
  suggested: { company: string; role: string; place: string; deadline: string }[]
  log: LogEntry[]
  tracks: SampleTrack[]
  trackStartS: number
  switchRows: SampleSwitchRow[]
}

export const SAMPLE_DATA: DemoData = {
  now: new Date(2026, 11, 14, 17, 20).getTime(),
  todos: TODOS,
  workspaces: WORKSPACES,
  savedTabs: WS_TABS,
  wsLeftOff: WS_LEFT_OFF,
  wsLinks: WS_LINKS,
  fixedWs: FIXED_WS,
  memBudgetGb: MEM_BUDGET_GB,
  mail: MAIL,
  mailSent: MAIL_SENT,
  events: EVENTS,
  free: FREE,
  weekDays: WEEK_DAYS,
  week: WEEK,
  notes: NOTES,
  notePaths: NOTE_PATHS,
  noteWs: NOTE_WS,
  backlinks: BACKLINKS,
  noteCommits: NOTE_COMMITS,
  dues: NOTE_DUES,
  blank: BLANK_TEXT,
  reviews: REVIEWS,
  attempts: ATTEMPTS,
  questions: QUESTIONS,
  topics: TOPICS,
  allTopics: ['Counting', 'Conditional', 'Expectation', 'Distributions', 'Markov chains', 'Games and stopping', 'Geometry', 'Other'],
  patterns: PATTERNS,
  prepHours: PREP_HOURS,
  prepSync: PREP_SYNC,
  practiceSeed: PRACTICE_SEED,
  practiceTarget: PRACTICE_TARGET_H,
  accounts: ACCOUNTS,
  jobs: JOBS,
  modelChoices: MODEL_CHOICES,
  runs: RUNS,
  cooldowns: COOLDOWNS,
  tokens14d: TOKENS_14D,
  tokensTodayK: TOKENS_TODAY_K,
  tokenCapK: TOKEN_CAP_K,
  stats: STATS,
  status: STATUS,
  sync: SYNC,
  storyCheck: STORY_CHECK,
  suggested: SUGGESTED,
  log: LOG,
  tracks: TRACKS,
  trackStartS: TRACK_START_S,
  switchRows: SWITCH_ROWS,
}

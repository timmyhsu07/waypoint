// ST-F2: API-shaped test data with invented names, for toData.test.ts and useLive.test.tsx.

import { initialState, reduce } from '../gallery/demo'
import type { DemoAction, DemoState } from '../gallery/demo'
import type { ShellMessage } from '../shell'
import { makeLiveActions, weekEvents } from './actions'
import type { Group } from './actions'
import { makeHubWork } from './hubWork'
import { emptyData, emptyIds, workspaceIds, toInternships, toMail, toModels, toPrep, toTodos, toWeekData, toWorkspaceData } from './toData'
import type {
  LinkRow, MailThread, ModelsStatus, NodeRow, NoteDoc, NotesIndex, Practice, Prep, SpotifyState, Status, StoryCheck, SyncSummary,
  Suggestion, Task, Usage, Week, WindowRow, Workspace, WorkspaceItem,
} from '../api'

/** Monday 14 Dec 2026, 5:20 PM, local time. */
export const NOW = new Date(2026, 11, 14, 17, 20).getTime()

export const NODES: NodeRow[] = [
  { id: 1, name: 'Research', windows: 2, fixed: true },
  { id: 2, name: 'RealTorch', windows: 1, fixed: true },
  { id: 9, name: 'Side Quest', windows: 0, fixed: false },
]

const ws = (id: number, name: string, over: Partial<Workspace> = {}): Workspace => ({
  id, name, x: null, y: null, w: null, h: null, open: 0, closed: 0, todos: 0, tabs: 0, state: 'EMPTY', note: null,
  last_opened_ms: null, last_closed_ms: null, window_open: false, ...over,
})
export const WORKSPACES: Workspace[] = [
  ws(1, 'Research', { todos: 2, note: 'Seed 2 drifts after epoch 40.' }),
  ws(2, 'RealTorch', { todos: 1 }),
  ws(9, 'Side Quest'),
]

const win = (id: number, app: string, title: string, node_id: number | null, mode: WindowRow['mode'], over: Partial<WindowRow> = {}): WindowRow => ({
  id, wid: id, app, bundle_id: null, title, space: 1, space_index: 1, fullscreen: false, mode, locked: false, node_id,
  pointer: null, focused_ms: null, closed_ms: null, ...over,
})
export const WINDOWS: WindowRow[] = [
  win(1, 'Editor', 'pipeline', 1, 'bar', { mem_mb: 2048 }),
  win(2, 'Browser', 'Paper A', 1, 'stored'),
  win(3, 'Notes app', 'Old list', 1, 'closed'),
  win(4, 'Chat', 'Team room', 2, 'bar'),
  win(5, 'Browser', 'Loose', null, 'bar'),
]

export const ITEMS: Record<number, WorkspaceItem[]> = {
  1: [
    { id: 1, url: 'https://papers.example.org/a', title: 'Paper A', tab_group: null, pinned: false, park_mode: 'live', position: 0 },
    { id: 2, url: 'https://docs.example.org/b', title: 'Doc B', tab_group: null, pinned: false, park_mode: 'sleep', position: 1 },
  ],
  2: [],
  9: [],
}

export const LINKS: Record<number, LinkRow[]> = {
  1: [{ id: 1, node_id: 1, title: 'Paper library', url: 'https://library.example.org/home', created_ms: 0 }],
}

const task = (id: number, title: string, over: Partial<Task> = {}): Task => ({
  id, title, node_id: null, box: null, due: null, minutes: null, importance: 2, status: 'open', link: null,
  created_ms: 0, touched_ms: 0, done_ms: null, score: 0, hot: false, ...over,
})
export const TASKS: Task[] = [
  task(11, 'Run the ablation', { node_id: 1, box: 'Research', due: '2026-12-14', minutes: 90, importance: 3 }),
  task(12, 'Write the plan', { node_id: 2, box: 'RealTorch', due: '2026-12-18', minutes: 60 }),
  task(13, 'Someday thing'),
]

export const MAIL: MailThread[] = [
  {
    thread_id: 'th1', subject: 'Start date', from_name: 'Dana Fox', from_addr: 'dana@example.org', date_ms: NOW - 3 * 3_600_000,
    snippet: 'Can you start Monday?', unread: true, count: 1, triage: null, triage_by: null, priority: true,
  },
  {
    thread_id: 'th2', subject: 'Notes', from_name: '', from_addr: 'lab@example.org', date_ms: NOW - 26 * 3_600_000,
    snippet: '', unread: false, count: 2, triage: null, triage_by: null,
  },
]

const ev = (id: string, summary: string, start: string, end: string, over: Partial<Week['days'][0]['events'][0]> = {}) => ({
  id, calendar_id: 'c', calendar: 'Main', color: '#fff', summary, location: '', start, end, all_day: false, status: 'confirmed',
  transparent: false, declined: false, ...over,
})
export const WEEK: Week = {
  start: '2026-12-14',
  next_event: null,
  days: [
    {
      date: '2026-12-14',
      events: [
        ev('e1', 'Lab sync', '2026-12-14T13:00:00', '2026-12-14T13:45:00'),
        ev('e2', 'Review', '2026-12-14T15:00:00', '2026-12-14T16:30:00'),
        ev('e3', 'Holiday', '2026-12-14', '2026-12-15', { all_day: true }),
      ],
    },
    { date: '2026-12-15', events: [ev('e4', 'Standup', '2026-12-15T10:00:00', '2026-12-15T10:30:00')] },
    ...['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'].map((date) => ({ date, events: [] })),
  ],
}

export const NOTES_INDEX: NotesIndex = {
  pages: [
    { path: 'week/2026-w50.md', bytes: 100, mtime_ms: NOW - 3_600_000 },
    { path: 'workspaces/research/ablation-log.md', bytes: 80, mtime_ms: NOW - 3 * 86_400_000 },
  ],
  week: 'week/2026-w50.md',
  git: { ok: true, last_commit_ms: NOW },
}
export const NOTE_DOCS: NoteDoc[] = [
  {
    path: 'week/2026-w50.md', version: 'v1', backlinks: ['workspaces/research/ablation-log.md'],
    text: '# Week 50\n\nFinals week.\n\n- [ ] Run ablation\n- [x] Pack bag\n',
  },
  { path: 'workspaces/research/ablation-log.md', version: 'v2', backlinks: [], text: 'Seed 2 drifts.' },
]

export const PREP: Prep = {
  due: [
    { slug: 'merge-intervals', title: 'Merge Intervals', difficulty: 'Medium', url: 'u', step: 3, due_date: '2026-12-14', patterns: ['Intervals'], confidence: 2 },
    { slug: 'coin-change', title: 'Coin Change', difficulty: 'Medium', url: 'u', step: 2, due_date: '2026-12-13' },
  ],
  more: 0,
  recent: [
    { id: 1, slug: 'coin-change', title: 'Coin Change', difficulty: null, at_ms: NOW - 86_400_000, verdict: 'Wrong Answer', lang: null, source: 'manual', minutes: null, confidence: null, hint: false, note: null, patterns: [] },
    { id: 2, slug: 'coin-change', title: 'Coin Change', difficulty: null, at_ms: NOW - 3_600_000, verdict: 'Accepted', lang: null, source: 'manual', minutes: null, confidence: null, hint: false, note: null, patterns: [] },
  ],
  coverage: [{ pattern: 'Graphs', solved: 4, total: 4, avg_confidence: 2, last_ms: null, weak: true }],
  week: { week: '2026-W51', minutes: 390, target: [720, 900] },
}
export const PRACTICE: Practice = {
  running: false, started_ms: null, cap_minutes: 240, week: PREP.week,
  sessions: [{ start_ms: new Date(2026, 11, 14, 16, 30).getTime(), end_ms: NOW, minutes: 50 }],
}

export const MODELS: ModelsStatus = {
  providers: [
    { id: 'claude', name: 'Claude Pro', kind: 'claude -p', connected: true, cooldown: null, today: { calls: 1, tokens: 300, est_cost_usd: 0 } },
    { id: 'chatgpt', name: 'ChatGPT', kind: 'codex exec', connected: true, cooldown: { key: 'chatgpt', kind: 'rate', until: new Date(2026, 11, 14, 18, 5).toISOString(), reason: 'Rate limited', text: '' }, today: { calls: 0, tokens: 0, est_cost_usd: 0 } },
    { id: 'ollama', name: 'Ollama', kind: '127.0.0.1:11434', connected: false, cooldown: null, today: { calls: 0, tokens: 0, est_cost_usd: 0 } },
  ],
  jobs: [{ job: 'Draft reply', feature_id: 'x', order: [{ spec: 'Haiku 5.5', provider: 'claude', model: 'haiku', blocked: null }], default: true, editable: true, tokens_today: 0 }],
  choices: ['Haiku 5.5', 'Sonnet 5.5'],
  runs: [{ ts: new Date(2026, 11, 14, 17, 2).toISOString(), job: 'Draft reply', provider: 'claude', model: 'haiku', tokens: 1100, error_kind: null, fell_back: false }],
  cap: { tokens_today: 3100, daily_token_cap: 50_000, api_usd_today: 0, api_daily_usd_cap: 0 },
  cooldowns: [{ key: 'chatgpt', kind: 'rate', until: new Date(2026, 11, 14, 18, 5).toISOString(), reason: 'Rate limited', text: '' }],
}
export const USAGE: Usage = {
  days: [{ date: '2026-12-13', tokens: 2100, api_usd: 0, jobs: {} }, { date: '2026-12-14', tokens: 3100, api_usd: 0, jobs: {} }],
  cap: MODELS.cap,
}

export const STATUS: Status = {
  google: { connected: true, last_sync: NOW, last_error: null, syncing: false },
  windows: { count: 5, pushed_ms: NOW },
  extension: { connected: false },
  model: { ok: true, text: 'Last call fine' },
}
export const SYNC: SyncSummary = {
  google: { connected: true, error: null },
  gmail: { at_ms: NOW, text: '3 threads changed', error: null, busy: false },
  calendar: { at_ms: NOW, text: '2 calendars, 9 events', error: null, busy: false },
  prep: { at_ms: null, text: null, error: null, busy: false },
  story: { at_ms: NOW - 3_600_000, text: '3 found, 1 new', error: null, busy: false },
  sheet: { linked: true, allowed: true },
  windows: { at_ms: NOW, count: 5 },
  tabs: { connected: false, count: 0 },
  daily: { started: false, from: '2027-01-01', on: true, at: '00:00' },
}
export const STORY: StoryCheck = { running: false, last_ms: NOW - 3_600_000, last_error: null, frames: 12, read: 12, found: 3, new: 1 }
export const SUGGESTIONS: Suggestion[] = [{ id: 1, company: 'Acme Trading', role: 'Dev Intern', track: 'swe', deadline: 'Jan 15', link: null, seen_ms: NOW }]
export const SPOTIFY: SpotifyState = {
  installed: true, state: 'playing', title: 'Low Orbit', artist: 'Kaito Mori', album: 'Signal Fade', position_s: 105.4, duration_s: 238, at_ms: NOW,
}

// ---- ST-F4: a recording fake of api.ts and a real reducer behind makeLiveActions, for actions.test.ts and privacy.test.ts

export type Call = [name: string, args: unknown[]]
export type Source = {
  workspaces: Workspace[]; nodes: NodeRow[]; windows: WindowRow[]; items: Record<number, WorkspaceItem[]>; tasks: Task[]
  mail: MailThread[]; week: Week; prep: Prep; models: ModelsStatus; suggestions: Suggestion[]
  /** What GET /api/practice answers: set `running` to test a session started elsewhere. */
  practice: Practice
  settings: Record<string, unknown>
}
export const SOURCE: Source = {
  workspaces: WORKSPACES, nodes: NODES, windows: WINDOWS, items: ITEMS, tasks: TASKS, mail: MAIL, week: WEEK, prep: PREP,
  models: MODELS, suggestions: SUGGESTIONS, practice: PRACTICE, settings: {},
}

/** Every call is recorded; reads answer from `src`, writes answer with a plausible reply; `failing` names calls that reject. */
export function fakeApi(calls: Call[], src: Source = SOURCE, failing: string[] = []): typeof import('../api') {
  const reply: Record<string, (...a: never[]) => unknown> = {
    getWorkspaces: () => src.workspaces,
    getNodes: () => src.nodes,
    getTasks: () => src.tasks,
    getWindows: () => src.windows,
    getWorkspaceItems: (id: number) => src.items[id] ?? [],
    getPrep: () => src.prep,
    getWeek: () => src.week,
    getHiddenEvents: () => [],
    getNoteDues: () => [],
    getModels: () => src.models,
    getSuggestions: () => src.suggestions,
    getPractice: () => src.practice,
    getSettings: () => src.settings,
    updateTask: () => src.tasks[0],
    openWorkspace: () => ({ opened: 1, reused: 0, window_id: null, restored: false, note: null, reopen: [] }),
    closeWorkspace: () => ({ saved: 2, closed: 1, slept: 1, live: 0, kept: false, close_wids: [], quit_wids: [] }),
    saveWorkspaceTabs: () => ({ saved: 3, skipped: 0 }),
    deleteNode: () => ({ moved: 0 }),
    syncPrep: () => ({ done_from_vault: 2 }),
    checkModel: () => ({ ok: true, message: 'Signed in' }),
    testModel: () => ({ ok: true, model: 'm', ms: 1, tokens: 1 }),
  }
  return new Proxy({}, {
    get: (_t, name: string) => async (...args: unknown[]) => {
      calls.push([name, args])
      if (failing.includes(name)) throw new Error('boom')
      return (reply[name] as ((...a: unknown[]) => unknown) | undefined)?.(...args)
    },
  }) as typeof import('../api')
}

/** The live actions over a real reducer; `s()` is the state now, `sent` the shell messages, `reloaded` the groups. */
export function harness(src: Source = SOURCE, failing: string[] = []) {
  const calls: Call[] = []
  const sent: ShellMessage[] = []
  const reloaded: Group[][] = []
  const data = {
    ...emptyData(NOW),
    ...toWorkspaceData({ workspaces: src.workspaces, nodes: src.nodes, windows: src.windows, items: src.items, links: LINKS }),
    ...toTodos(src.tasks, NOW),
    ...toMail(src.mail, NOW),
    ...toWeekData(src.week, NOW),
    ...toModels(src.models, USAGE, NOW),
    ...toInternships(STORY, src.suggestions, NOW),
    ...toPrep(src.prep, PRACTICE, NOW),
  }
  const ids = {
    ...emptyIds(),
    ...workspaceIds({ workspaces: src.workspaces, nodes: src.nodes, windows: src.windows, items: src.items, links: LINKS }),
    suggestions: src.suggestions.map((x) => x.id),
    events: Object.fromEntries(weekEvents(src.week, NOW).map((e) => [e.key, { calendar_id: e.raw.calendar_id, id: e.raw.id }])),
  }
  let state: DemoState = initialState('today', data)
  const api = fakeApi(calls, src, failing)
  const shell = { post: (m: ShellMessage) => sent.push(m) }
  const reload = async (g: Group[]) => void reloaded.push(g)
  const env = {
    get: () => state,
    ids: () => ids,
    act: (a: DemoAction) => void (state = reduce(state, a)),
    wait: async () => {},
  }
  return { actions: makeLiveActions(api, shell, reload, env), work: makeHubWork(api, shell, reload, env), api, env, calls, sent, reloaded, ids, s: () => state }
}

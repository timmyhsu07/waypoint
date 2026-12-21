// Abstract, white on black: invented sample details this design adds beside the shared sample (spaces, closed
// windows, places, attachments, token splits). Nothing here is real.

import type { WorkspaceId } from '../../sample'
import { MAIL, TOKENS_14D } from '../../sample'

export const BUILD = '0.9'
export const USER = 'tim.h'

/** Windows that were closed, per workspace (a CLOSED row reopens). */
export const CLOSED_WINS: { ws: WorkspaceId; app: string; title: string }[] = [
  { ws: 'research', app: 'Obsidian', title: 'GLIMPSE log' },
  { ws: 'academic', app: 'VS Code', title: 'algorithms-hw' },
  { ws: 'realtorch', app: 'Chrome', title: 'Design system' },
]

export type WinRow = {
  key: string
  ws: WorkspaceId
  app: string
  title: string
  state: 'OPEN' | 'HIDDEN' | 'CLOSED'
  space: number
  /** Position in the shared workspace's window list; null for a window that was closed before. */
  index: number | null
}

/** The window list: shared windows (live is OPEN, asleep is HIDDEN) and the closed ones, with local overrides. */
export function windowRows(
  workspaces: { id: WorkspaceId; windows: { app: string; title: string; mode: 'live' | 'asleep'; index: number }[] }[],
  closed: Record<string, boolean>,
): WinRow[] {
  const rows: WinRow[] = []
  workspaces.forEach((w) =>
    w.windows.forEach((x) => {
      const key = `${w.id}:${x.title}`
      rows.push({ key, ws: w.id, app: x.app, title: x.title, state: closed[key] ? 'CLOSED' : x.mode === 'live' ? 'OPEN' : 'HIDDEN', space: 1, index: x.index })
    }),
  )
  CLOSED_WINS.forEach((c) => {
    const key = `${c.ws}:${c.title}`
    rows.push({ key, ws: c.ws, app: c.app, title: c.title, state: closed[key] === false ? 'OPEN' : 'CLOSED', space: 1, index: null })
  })
  return rows.map((r, i) => ({ ...r, space: 1 + (i % 4) }))
}

export const ALL_DAY = [{ day: 0, title: 'Finals week' }]
export const PLACES: Record<string, string> = {
  'CS 344 lecture': 'Hill 114',
  'Lab sync': 'Lab 3.12',
  'Algorithms review session': 'Library, room 2',
  'Mock interview': 'Video call',
}
export const EVENT_CAL: Record<string, string> = { academic: 'Classes', research: 'Lab', prep: 'Prep', realtorch: 'RealTorch', internships: 'Internships' }

export const MSG_COUNT: Record<string, number> = { m1: 3, m2: 1, m3: 1, m4: 1, m5: 2 }
export const UNREAD: Record<string, boolean> = { m2: true, m3: true, m4: true }
export const ATTACH: Record<string, string[]> = { m2: ['batch3-qc.csv'], m3: ['assessment-guide.pdf'] }
export const MAIL_LINKS: Record<string, { label: string; url: string }[]> = {
  m3: [{ label: 'Start the assessment', url: 'assess.example.com/start' }],
  m5: [{ label: 'Registration page', url: 'registrar.example.edu/spring' }],
}
export const EARLIER: Record<string, { from: string; time: string; text: string }[]> = {
  m1: [{ from: 'RealTorch', time: 'Fri 11 Dec, 10:20 AM', text: 'We would love to have you for winter break.' }],
  m5: [{ from: 'Rutgers Registrar', time: 'Fri 11 Dec, 9:00 AM', text: 'Advising holds are lifted.' }],
}
export const MAIL_TIME: Record<string, string> = Object.fromEntries(MAIL.map((m) => [m.id, m.age]))

export const LEVEL: Record<string, string> = { 'Merge Intervals': 'Medium', 'Coin Change': 'Medium', 'Course Schedule': 'Medium', 'LRU Cache': 'Medium', 'Top K Frequent': 'Medium' }
export const levelOf = (p: string) => LEVEL[p] ?? 'Easy'
export const NOTE_TEXT = (problem: string, pattern: string) =>
  `${problem}\n\nPattern: ${pattern}.\nState the invariant first, then the update. Check the empty and single-item cases.\nRedo it cold in 20 minutes.`

export const PATTERN_META = (solved: number, total: number) => {
  const conf = 1 + ((solved * 3 + total) % 4)
  const last = ['Today', 'Sun', 'Sat', 'Fri', '9d ago'][(solved + total) % 5]
  return { conf, last }
}

export const SPEND_TODAY = '$0.00'
export const ACCOUNT_METRICS: Record<string, { calls: number; tokens: string; spend: string }> = {
  'Claude Pro': { calls: 14, tokens: '2.0K', spend: '$0.00' },
  'Anthropic API': { calls: 0, tokens: '0', spend: '$0.00' },
  Ollama: { calls: 0, tokens: '0', spend: '$0.00' },
  ChatGPT: { calls: 3, tokens: '1.1K', spend: '$0.00' },
  Gemini: { calls: 0, tokens: '0', spend: '$0.00' },
}
export const TEST_RESULT: Record<string, string> = {
  'Claude Pro': 'passed in 2.4 s',
  'Anthropic API': 'passed in 1.1 s',
  Ollama: 'not running on 127.0.0.1:11434',
  ChatGPT: 'cooling down until 6:05 PM',
  Gemini: 'passed in 3.1 s',
}
export const JOB_DETAIL: Record<string, string> = {
  'Parse event': 'Turns a typed line into an event. Short output.',
  'Draft reply': 'Off: Waypoint never writes or sends mail.',
  'Story check': 'Reads zero2sudo story frames once, on a click.',
  'Shutdown note': 'One line for where you left off.',
}
export const RUN_LOG: { time: string; job: string; model: string; ok: boolean; result: string }[] = [
  { time: '5:05 PM', job: 'Story check', model: 'ChatGPT', ok: false, result: 'Failed, rate limited' },
  { time: '5:02 PM', job: 'Parse event', model: 'Haiku 5.5', ok: true, result: 'Done, 0.3K' },
  { time: '3:40 PM', job: 'Story check', model: 'ChatGPT', ok: true, result: 'Done, 1.1K' },
  { time: '11:18 AM', job: 'Shutdown note', model: 'Haiku 5.5', ok: true, result: 'Done, 1.4K' },
  { time: '9:01 AM', job: 'Shutdown note', model: 'Haiku 5.5', ok: true, result: 'Done, 0.3K' },
]

export const WS_LAST: Record<string, { opened: string; closed: string }> = {
  research: { opened: 'Today, 9:02 AM', closed: 'Sun, 11:40 PM' },
  academic: { opened: 'Today, 9:20 AM', closed: 'Sat, 6:10 PM' },
  internships: { opened: 'Sat, 3:30 PM', closed: 'Sat, 6:45 PM' },
  realtorch: { opened: 'Fri, 2:00 PM', closed: 'Fri, 5:10 PM' },
  prep: { opened: 'Sun, 9:00 AM', closed: 'Sun, 12:20 PM' },
}

/** The map's token split by job, per day: shares of that day's total. */
export const JOB_SHARE = [0.4, 0.3, 0.2, 0.1]
export const TOKENS_30D = [1.9, 2.6, 3.2, 0.8, 2.4, 4.1, 3.0, 1.1, 2.2, 3.7, 4.0, 2.9, 1.5, 0.9, 2.8, 3.6, ...TOKENS_14D]

export const NOTE_AGO: Record<string, string> = { 'week-50': '40 min', 'glimpse-log': '3 days', 'time-series': '4 days', 'oa-prep': '1 day', 'algo-dp': '2 days', onboarding: '5 days' }
export const COMMIT_EXTRA = { total: 218, fifth: 'Sun 6:00 PM' }
export const EXTERNAL_INITIAL: Record<string, string> = { 'time-series': '4:50 PM' }

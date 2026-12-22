// Code editor direction: small invented facts the shared sample lacks, kept here so the files can show what the
// app shows: levels, attachments, places, token days, per-account numbers, notes for problems, workspace dates.
// Nothing here is real data. Pure.

import type { SamplePattern, SampleRun, WorkspaceId } from '../../sample'

export const LEVEL: Record<string, 'Easy' | 'Medium' | 'Hard'> = {
  'Merge Intervals': 'Medium', 'Coin Change': 'Medium', 'Course Schedule': 'Medium', 'LRU Cache': 'Medium', 'Top K Frequent': 'Medium',
  'Two Sum': 'Easy', 'Valid Anagram': 'Easy', 'Group Anagrams': 'Medium',
}
export const levelOf = (problem: string) => LEVEL[problem] ?? 'Medium'

/** The confidence a logged attempt carries (1 to 4) and its patterns, by problem. */
export const ATTEMPT_META: Record<string, { conf: number; patterns: string }> = {
  'Merge Intervals': { conf: 3, patterns: 'Intervals' }, 'Coin Change': { conf: 2, patterns: 'DP 1D' },
  'Course Schedule': { conf: 3, patterns: 'Graphs' }, 'Top K Frequent': { conf: 4, patterns: 'Heap' },
}
export const patternChoices = (patterns: SamplePattern[]) => patterns.map((p) => p.name)

/** Pattern coverage: confidence 1 to 4 and days since last practiced, by pattern. */
export function patternMeta(name: string): { conf: number; days: number } {
  const n = Array.from(name).reduce((a, c) => a + c.charCodeAt(0), 0)
  return { conf: 1 + (n % 4), days: 1 + (n % 19) }
}

export const ATTACH: Record<string, string[]> = { m2: ['qc-batch3.csv'], m3: [], m1: ['start-dates.pdf'] }
/** A link inside a mail, opened in the browser. */
export const MAIL_LINK: Record<string, { label: string; url: string }> = {
  m3: { label: 'Start the assessment', url: 'assess.example.com/start' },
  m2: { label: 'Batch 3 on the drive', url: 'drive.example.org/batch3' },
}

export const EVENT_PLACE: Record<string, string> = {
  'CS 344 lecture': 'Hill 114', 'Lab sync': 'Busch 302', 'Algorithms review session': 'Hill 705', 'Mock interview': 'Zoom',
}
export const placeOf = (title: string) => EVENT_PLACE[title] ?? 'Online'
const CALENDAR_OF: Record<string, string> = { research: 'Lab', academic: 'Classes', internships: 'Recruiting', realtorch: 'Work', prep: 'Practice' }
/** The calendar a workspace's events sit on; an added workspace has its own name. */
export const calendarOf = (id: WorkspaceId) => CALENDAR_OF[id] ?? id

/** Tokens per day for 7, 14 or 30 days ending today (the first 16 days of the 30 are invented). */
export function tokenDays(range: 7 | 14 | 30, tokens14d: number[], live = false): number[] {
  if (live) return tokens14d.slice(-range)
  const early = Array.from({ length: 16 }, (_, i) => Math.round((1.2 + ((i * 7) % 11) * 0.45) * 10) / 10)
  return [...early, ...tokens14d].slice(-range)
}
/** Today's tokens by job, scaled to any day's total. */
export function tokensByJob(total: number, runs: SampleRun[]): { job: string; k: number }[] {
  const raw = new Map<string, number>()
  for (const r of runs) raw.set(r.job, (raw.get(r.job) ?? 0) + parseFloat(r.tokens))
  const sum = [...raw.values()].reduce((a, b) => a + b, 0) || 1
  return [...raw].map(([job, k]) => ({ job, k: Math.round(((k / sum) * total) * 10) / 10 }))
}

export const ACCOUNT_USE: Record<string, { calls: number; tokens: string; spend: string }> = {
  'Claude Pro': { calls: 9, tokens: '2.0K', spend: '$0 (login)' },
  'Anthropic API': { calls: 0, tokens: '0', spend: '$0.00' },
  Ollama: { calls: 0, tokens: '0', spend: '$0 (local)' },
  ChatGPT: { calls: 2, tokens: '1.1K', spend: '$0 (login)' },
  Gemini: { calls: 1, tokens: '0.4K', spend: '$0 (login)' },
}
export const API_SPEND_TODAY = '$0.00'

/** A run's result: the sample has none, so a run that used no tokens counts as a failure. */
export const runResult = (tokens: string) => (parseFloat(tokens) === 0 ? 'failed' : 'ok')

export function problemNote(problem: string): string[] {
  return [`# ${problem}`, '', 'Sort by start, then merge while the next start is at or before the current end.', '', '- [x] first pass, brute force', '- [ ] redo from memory in 20 minutes', '', 'Watch the edge case where one interval swallows the next.']
}

const WS_DATES: Record<string, { opened: string; closed: string; chrome: boolean }> = {
  research: { opened: 'today, 9:12 am', closed: 'yesterday, 11:40 pm', chrome: true },
  academic: { opened: 'today, 9:02 am', closed: 'sun, 10:15 pm', chrome: true },
  internships: { opened: 'today, 2:30 pm', closed: 'sat, 6:05 pm', chrome: false },
  realtorch: { opened: 'fri, 10:00 am', closed: 'fri, 5:45 pm', chrome: false },
  prep: { opened: 'today, 4:05 pm', closed: 'today, 4:05 pm', chrome: true },
}

/** Days of the week as the Monday-first mini month uses them. */
export const dayLabels = (weekDays: string[]) => weekDays.map((d) => d.toLowerCase())

/** When a workspace was last opened and closed; an added one has no dates yet. */
export const datesOf = (id: string) => WS_DATES[id] ?? { opened: 'never', closed: 'never', chrome: false }

/** A fixed Space number for a window row. */
export const spaceOf = (i: number) => (i % 3) + 1

/** "4:40 PM" or a weekday, as how long before Mon 5:20 PM. */
export function ago(edited: string): string {
  const m = /^(\d+):(\d+) (AM|PM)$/.exec(edited)
  if (m) {
    const mins = Math.round((17 + 20 / 60) * 60 - (((Number(m[1]) % 12) + (m[3] === 'PM' ? 12 : 0)) * 60 + Number(m[2])))
    return mins < 60 ? `${mins} min ago` : `${Math.floor(mins / 60)} h ago`
  }
  const back: Record<string, number> = { Sun: 1, Sat: 2, Fri: 3, Thu: 4, Wed: 5, Tue: 6 }
  const d = back[edited.slice(0, 3)]
  return d ? `${d} ${d === 1 ? 'day' : 'days'} ago` : edited.toLowerCase()
}

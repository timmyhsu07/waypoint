// K11 Tokens (07): tokens per day as a block chart of eighths (6 rows high), a picked day's line, per-job bars
// over the range, and the cap line.

import type { UsageDay } from '../api'

const EIGHTHS = ' ▁▂▃▄▅▆▇█'
const ROWS = 6
const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

export type ChartCol = { cells: string[]; aria: string }

function k(tokens: number): string {
  return `${(tokens / 1000).toFixed(1)}K`
}

function bar(frac: number, width: number): string {
  const n = Math.max(0, Math.min(width, Math.round(frac * width)))
  return '█'.repeat(n) + '░'.repeat(width - n)
}

/** "SUN 12.06" for a YYYY-MM-DD day (read as a local date). */
export function dayName(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return `${DOW[new Date(y, m - 1, d).getDay()]} ${date.slice(5, 7)}.${date.slice(8, 10)}`
}

/** Characters per column: 3 for a week, else 1, so every range fits the 250 px chart. */
export function colWidth(days: number): number {
  return days <= 7 ? 3 : 1
}

export function tokenChart(days: UsageDay[]): { top: number; cols: ChartCol[] } {
  const top = Math.max(1, Math.ceil(Math.max(0, ...days.map((d) => d.tokens)) / 1000)) * 1000
  const cols = days.map((d) => {
    const level = Math.round((d.tokens / top) * ROWS * 8)
    const cells: string[] = []
    for (let r = ROWS - 1; r >= 0; r--) cells.push(EIGHTHS[Math.max(0, Math.min(8, level - r * 8))])
    return { cells, aria: `${dayName(d.date)}, ${k(d.tokens)} tokens` }
  })
  return { top, cols }
}

export function dayLine(d: UsageDay): string {
  const cost = d.api_usd > 0 ? `API $${d.api_usd.toFixed(3)}` : 'Pro $0.00'
  return `${dayName(d.date)} · ${k(d.tokens)} tokens · ${cost}`
}

/** K2 job ids in plain words (docs/model-routing.md); an unknown job reads as its id with spaces. */
const JOB_NAMES: Record<string, string> = {
  triage: 'Mail triage',
  parse_event: 'Event parsing',
  shutdown: 'Shutdown note',
  draft_reply: 'Reply drafts',
  chat: 'Chat',
  story_internships: 'Story check',
  test: 'Account tests',
}

export function jobName(job: string): string {
  return JOB_NAMES[job] ?? job.split('_').join(' ')
}
/** The other way: the job behind a name on screen. */
export const jobId = (name: string): string => Object.keys(JOB_NAMES).find((k) => JOB_NAMES[k] === name) ?? name.split(' ').join('_')

/** Each job's tokens over the range and its share of them, as a bar: biggest first. */
export function jobBars(days: UsageDay[], width = 14): { name: string; bar: string; v: string; pct: string }[] {
  const totals = new Map<string, number>()
  for (const d of days) for (const [job, n] of Object.entries(d.jobs)) totals.set(job, (totals.get(job) ?? 0) + n)
  const all = [...totals.values()].reduce((a, b) => a + b, 0)
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([job, n]) => ({
      name: jobName(job),
      bar: bar(all ? n / all : 0, width),
      v: k(n),
      pct: `${all ? Math.round((n / all) * 100) : 0}%`,
    }))
}

/** "Daily cap 300K · busiest day 10% of it · API $0.012" over the range. */
export function capLine(days: UsageDay[], cap: number): string {
  const peak = Math.max(0, ...days.map((d) => d.tokens))
  const api = days.reduce((sum, d) => sum + d.api_usd, 0)
  const share = cap ? Math.round((peak / cap) * 100) : 0
  return `Daily cap ${Math.round(cap / 1000)}K · busiest day ${share}% of it · API $${api.toFixed(3)}`
}

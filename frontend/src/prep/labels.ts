// H1, H4: the Prep page's labels, kept pure for tests. slugFrom follows the backend's slug_from.

const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/
const PROBLEM_URL = /^(?:https?:\/\/)?(?:www\.)?(?:leetcode\.com|neetcode\.io)\/problems\/([^/?#]+)(?:[/?#].*)?$/

/** A problem slug from a bare slug or any leetcode.com or neetcode.io /problems/<slug>/... URL; null otherwise. */
export function slugFrom(text: string): string | null {
  const t = text.trim().toLowerCase()
  const m = PROBLEM_URL.exec(t)
  const slug = m ? m[1] : t
  return SLUG.test(slug) ? slug : null
}

const CELL = 30 // minutes per bar cell

/** The week's minutes as a bar to the top of the target (15 h), with a │ at the bottom of it (12 h). */
export function hoursBar(minutes: number, target: [number, number]): string {
  const cells = target[1] / CELL
  const mark = target[0] / CELL
  const filled = Math.min(cells, Math.floor(minutes / CELL))
  const bar = '█'.repeat(filled) + '░'.repeat(cells - filled)
  return `${bar.slice(0, mark)}│${bar.slice(mark)}`
}

/** "9.5" and "of 12 h · 2.5 h to go" (or on target, or past 15 h). */
export function hoursLine(minutes: number, target: [number, number]): { hours: string; rest: string } {
  const [lo, hi] = target
  const h = (m: number) => (m / 60).toFixed(1)
  const where = minutes < lo ? `${h(lo - minutes)} h to go` : minutes <= hi ? 'on target' : `past ${hi / 60} h`
  return { hours: h(minutes), rest: `of ${lo / 60} h · ${where}` }
}

const STEPS = [1, 3, 7, 14, 30]
const KEEP_DAYS = 60

function days(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

/** "STEP 3 · 7D · DUE", "STEP 1 · 1D · 2D LATE", "CHECK · 60D · IN 60D" (step is 0-based; 5 is the 60-day checks). */
export function reviewLabel(step: number, due: string, today: string): string {
  const head = step >= STEPS.length ? `CHECK · ${KEEP_DAYS}D` : `STEP ${step + 1} · ${STEPS[step]}D`
  const d = days(today, due)
  const when = d === 0 ? 'DUE' : d < 0 ? `${-d}D LATE` : `IN ${d}D`
  return `${head} · ${when}`
}

/** A comma list of pattern names, matched without case; blank goes back to the problem's tags (null). */
export function parsePatterns(
  text: string,
  known: string[],
): { ok: true; patterns: string[] | null } | { ok: false; error: string } {
  const names = text
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')
  if (names.length === 0) return { ok: true, patterns: null }
  const out: string[] = []
  for (const n of names) {
    const hit = known.find((k) => k.toLowerCase() === n.toLowerCase())
    if (!hit) return { ok: false, error: `Unknown pattern: ${n}` }
    if (!out.includes(hit)) out.push(hit)
  }
  return { ok: true, patterns: out }
}

const CODES: Record<string, string> = {
  Accepted: 'AC',
  'Wrong Answer': 'WA',
  'Time Limit Exceeded': 'TLE',
  'Memory Limit Exceeded': 'MLE',
  'Output Limit Exceeded': 'OLE',
  'Runtime Error': 'RE',
  'Compile Error': 'CE',
}

/** AC, WA, TLE, ... for the log; an unknown verdict is shown as it is. */
export function verdictCode(verdict: string): string {
  return CODES[verdict] ?? verdict.toUpperCase()
}

const BAR = 8

/** Solved problems in a pattern as ■ up to 8, the rest dotted. */
export function coverageBar(solved: number): string {
  const n = Math.min(BAR, solved)
  return '■'.repeat(n) + '·'.repeat(BAR - n)
}

/** Elapsed time as h:mm:ss (never negative). */
export function clockText(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(t / 3600)}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`
}

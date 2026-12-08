// K8: how the Models page names models, account states and run results. Specs are provider:model, as the
// router uses them: claude:haiku is Claude Pro through claude -p, anthropic:claude-haiku-5-5 the API,
// chatgpt:default ChatGPT through the Codex CLI (K12), gemini:default Gemini through the Gemini CLI (K13).

import { clock } from '../time'

const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const SHORT: Record<string, string> = {
  claude: 'PRO',
  anthropic: 'API',
  ollama: 'LOCAL',
  chatgpt: 'GPT',
  gemini: 'GEMINI',
}
const NOT_CONNECTED: Record<string, string> = {
  claude: 'CLI NOT FOUND',
  anthropic: 'NO KEY',
  ollama: 'NOT RUNNING',
  chatgpt: 'SIGNED OUT',
  gemini: 'NOT SET UP',
}
const KIND: Record<string, string> = {
  limit: 'LIMIT',
  credit: 'NO CREDIT',
  auth: 'SIGNED OUT',
  down: 'DOWN',
  busy: 'BUSY',
  missing: 'MISSING',
}

/** claude:haiku → PRO · HAIKU; anthropic:claude-sonnet-5-5 → API · SONNET 5.5; ollama:qwen3:8b → LOCAL · QWEN3:8B */
export function specLabel(spec: string): string {
  const i = spec.indexOf(':')
  const provider = spec.slice(0, i)
  let model = spec.slice(i + 1)
  const api = /^claude-([a-z]+)-(\d+)-(\d+)$/.exec(model)
  if (provider === 'anthropic' && api) model = `${api[1]} ${api[2]}.${api[3]}`
  return `${SHORT[provider] ?? provider.toUpperCase()} · ${model.toUpperCase()}`
}

/** 15:00 today, TUE 10:00 on another day. */
export function untilLabel(iso: string, now: Date): string {
  const d = new Date(iso)
  const sameDay = d.toDateString() === now.toDateString()
  return sameDay ? clock(d) : `${DOW[d.getDay()]} ${clock(d)}`
}

/** The word for a cooldown's kind: LIMIT, NO CREDIT, SIGNED OUT, DOWN, BUSY, MISSING. */
export function kindLabel(kind: string): string {
  return KIND[kind] ?? kind.replace(/_/g, ' ').toUpperCase()
}

type Cool = { kind: string; until: string }

export function stateLabel(p: { id: string; connected: boolean; cooldown: Cool | null }, now: Date): string {
  if (!p.connected) return NOT_CONNECTED[p.id] ?? 'NOT CONNECTED'
  if (p.cooldown) return `${kindLabel(p.cooldown.kind)} · UNTIL ${untilLabel(p.cooldown.until, now)}`
  return 'READY'
}

/** OK, or the error kind in capitals; → FALLBACK when the call went on to the next model. */
export function runLabel(r: { error_kind: string | null; fell_back: boolean }): string {
  const base = r.error_kind === null ? 'OK' : r.error_kind.replace(/_/g, ' ').toUpperCase()
  return r.fell_back ? `${base} → FALLBACK` : base
}

/** A block bar: █ for the used fraction (at least one once anything is used), ░ for the rest. */
export function blockBar(fraction: number, width: number): string {
  const f = Math.min(Math.max(fraction, 0), 1)
  const full = f === 0 ? 0 : Math.max(1, Math.round(f * width))
  return '█'.repeat(full) + '░'.repeat(width - full)
}

/** 1,520 tokens → 1.5K; 300,000 → 300K; 1,000,000 → 1M. */
export function tokens(n: number): string {
  if (n < 1000) return String(n)
  if (Math.round(n / 1000) >= 1000) {
    const m = Math.round(n / 100_000) / 10
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`
  }
  const k = n / 1000
  return `${k >= 100 || Number.isInteger(k) ? Math.round(k) : k.toFixed(1)}K`
}

/** $0, $0.0004 under a cent, else $0.25. */
export function dollars(n: number): string {
  if (n === 0) return '$0'
  return n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`
}

export type OrderChange =
  | { action: 'change'; i: number; spec: string }
  | { action: 'remove'; i: number }
  | { action: 'up'; i: number }
  | { action: 'add'; spec: string }

/** K10: a job's order after one picker action, or null when the action can't apply (the last model stays). */
export function orderAfter(order: string[], op: OrderChange): string[] | null {
  const next = [...order]
  if (op.action === 'add') return [...next, op.spec]
  if (op.i < 0 || op.i >= next.length) return null
  if (op.action === 'change') next[op.i] = op.spec
  else if (op.action === 'remove') {
    if (next.length === 1) return null
    next.splice(op.i, 1)
  } else {
    if (op.i === 0) return null
    next.splice(op.i - 1, 2, next[op.i], next[op.i - 1])
  }
  return next
}

/** The models the picker offers for a job: the choices it doesn't already use. */
export function choicesFor(choices: string[], order: string[]): string[] {
  return choices.filter((c) => !order.includes(c))
}

export const CAP_STEP = 10_000
export const CAP_MIN = 10_000
export const CAP_MAX = 1_000_000

/** K2: the daily cap one step down (-1) or up (+1), on a 10K boundary; null past either end. */
export function capAfter(cap: number, dir: -1 | 1): number | null {
  const next = dir < 0 ? Math.ceil(cap / CAP_STEP) * CAP_STEP - CAP_STEP : Math.floor(cap / CAP_STEP) * CAP_STEP + CAP_STEP
  const clamped = Math.min(Math.max(next, CAP_MIN), CAP_MAX)
  return clamped === cap || (dir < 0 ? clamped > cap : clamped < cap) ? null : clamped
}

/** K2: the next cap for a click, stepping from the last cap a click asked for (still being saved), else the saved one. */
export function capTarget(asked: number | null, saved: number, dir: -1 | 1): number | null {
  return capAfter(asked ?? saved, dir)
}

type RunLike = { ts: string; job: string; provider: string; model: string; tokens: number; error_kind: string | null }
function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export type JobSummary = {
  model: string | null
  backups: string[]
  last: { ts: string; model: string; label: string } | null
  tokens: number
  errors: number
}

/** A job's side-panel numbers: first model, backups, newest run (runs come newest first), tokens and failed runs today. */
export function jobSummary(
  job: { job: string; order: { spec: string }[]; tokens_today: number },
  runs: RunLike[],
  now: Date,
): JobSummary {
  const mine = runs.filter((r) => r.job === job.job)
  const last = mine[0]
  const today = dayKey(now)
  return {
    model: job.order[0]?.spec ?? null,
    backups: job.order.slice(1).map((m) => m.spec),
    last: last
      ? { ts: last.ts, model: last.model, label: last.error_kind === null ? 'OK' : kindLabel(last.error_kind) }
      : null,
    tokens: job.tokens_today,
    errors: mine.filter((r) => r.error_kind !== null && dayKey(new Date(r.ts)) === today).length,
  }
}

export type AccountSummary = { calls: number; tokens: number; lastError: string | null }

/** An account's side-panel numbers: its runs and tokens today, and the newest error kind among the runs given. */
export function accountSummary(id: string, runs: RunLike[], now: Date): AccountSummary {
  const today = dayKey(now)
  const mine = runs.filter((r) => r.provider === id)
  const todays = mine.filter((r) => dayKey(new Date(r.ts)) === today)
  const bad = mine.find((r) => r.error_kind !== null)
  return {
    calls: todays.length,
    tokens: todays.reduce((s, r) => s + r.tokens, 0),
    lastError: bad?.error_kind ? kindLabel(bad.error_kind) : null,
  }
}

// O10: the footer's 25-minute focus timer. It keeps its end time while running, so a timer that ended while
// Waypoint was closed comes back done; the saved copy is the settings key `timer`.

export const FOCUS_S = 1500

export type TimerTask = { id: number; title: string }
export type Timer = {
  state: 'idle' | 'running' | 'paused' | 'done'
  /** While running: when it ends. */
  ends_ms: number | null
  /** While idle, paused or done: what is left. */
  left_s: number
  task: TimerTask | null
}

export const IDLE: Timer = { state: 'idle', ends_ms: null, left_s: FOCUS_S, task: null }

const MAX_TITLE = 500

export function leftS(t: Timer, nowMs: number): number {
  if (t.state !== 'running' || t.ends_ms === null) return Math.max(0, t.left_s)
  // Never more than it started with: the clock passed in may be a moment old.
  return Math.max(0, Math.min(t.left_s, Math.ceil((t.ends_ms - nowMs) / 1000)))
}

/** A to do starts a new 25 minutes for it; otherwise a paused timer resumes and an idle or done one starts. */
export function start(t: Timer, nowMs: number, task?: TimerTask): Timer {
  if (task) return { state: 'running', ends_ms: nowMs + FOCUS_S * 1000, left_s: FOCUS_S, task }
  if (t.state === 'running') return t
  const left = t.state === 'paused' ? t.left_s : FOCUS_S
  return { state: 'running', ends_ms: nowMs + left * 1000, left_s: left, task: t.task }
}

export function pause(t: Timer, nowMs: number): Timer {
  if (t.state !== 'running') return t
  return { state: 'paused', ends_ms: null, left_s: leftS(t, nowMs), task: t.task }
}

export function reset(t: Timer): Timer {
  return { ...IDLE, task: t.task }
}

export function tick(t: Timer, nowMs: number): Timer {
  if (t.state !== 'running' || t.ends_ms === null || nowMs < t.ends_ms) return t
  return { state: 'done', ends_ms: null, left_s: 0, task: t.task }
}

export function buttonLabel(t: Timer): 'Start' | 'Pause' | 'Resume' {
  return t.state === 'running' ? 'Pause' : t.state === 'paused' ? 'Resume' : 'Start'
}

export function clockText(s: number): string {
  const n = Math.max(0, Math.floor(s))
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
}

function isTask(v: unknown): v is TimerTask {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return Number.isInteger(o.id) && typeof o.title === 'string' && o.title.length <= MAX_TITLE
}

/** The saved setting, checked; a running timer whose end passed comes back done. Anything else is IDLE. */
export function timerFrom(v: unknown, nowMs: number): Timer {
  if (typeof v !== 'object' || v === null) return IDLE
  const o = v as Record<string, unknown>
  const states = ['idle', 'running', 'paused', 'done']
  if (typeof o.state !== 'string' || !states.includes(o.state)) return IDLE
  if (typeof o.left_s !== 'number' || !(o.left_s >= 0 && o.left_s <= FOCUS_S)) return IDLE
  if (o.task !== null && !isTask(o.task)) return IDLE
  const running = o.state === 'running'
  if (running ? typeof o.ends_ms !== 'number' || !Number.isFinite(o.ends_ms) : o.ends_ms !== null) return IDLE
  const t: Timer = {
    state: o.state as Timer['state'],
    ends_ms: running ? (o.ends_ms as number) : null,
    left_s: o.left_s,
    task: o.task === null ? null : { id: (o.task as TimerTask).id, title: (o.task as TimerTask).title },
  }
  return tick(t, nowMs)
}

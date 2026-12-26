// Readings and their levels. A level is a judgment about a real number, so each rule is written down here once.

import type { Hub } from '../../kit/hub'
import { lengthMin } from '../../kit/todo'
import { aboutOpen } from '../../kit/memory'

export type Level = 'ok' | 'warn' | 'bad'
export type Reading = { id: string; label: string; value: string; level: Level; word: string }
const WORD: Record<Level, string> = { ok: 'Good', warn: 'Watch', bad: 'High' }

const round1 = (n: number) => Math.round(n * 10) / 10

export function liveGb(windows: { memGb: number; status: string }[]): number {
  return Math.round(windows.filter((w) => w.status === 'open').reduce((n, w) => n + w.memGb, 0) * 100) / 100
}

/** More is worse: past `warn` it needs watching, past `bad` it is too much. */
export function rising(v: number, warn: number, bad: number): Level {
  return v >= bad ? 'bad' : v >= warn ? 'warn' : 'ok'
}

export function duration(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ') || '0 min'
}

/** The hours every day view spans, and where an hour falls in them, 0 to 1. */
export const START = 8
export const END = 22
export const frac = (h: number) => (Math.max(START, Math.min(END, h)) - START) / (END - START)
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function clock12(h: number): string {
  const t = Math.round(h * 60)
  const hh = Math.floor(t / 60) % 24
  return `${hh % 12 === 0 ? 12 : hh % 12}:${String(t % 60).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`
}

/** What the readings are made from: the hub, or in a test the same pieces built by hand. */
export type Facts = Pick<Hub, 'v' | 'workspaces' | 'todos' | 'mail' | 'events'>

/** Minutes of open to dos due today; one without a length counts as 30 and makes the sum a guess. */
export function dueToday(todos: Facts['todos']): { min: number; guessed: boolean } {
  const due = todos.filter((t) => !t.done && t.when === 'Today')
  return { min: due.reduce((n, t) => n + (lengthMin(t.length) || 30), 0), guessed: due.some((t) => !t.length) }
}

/** `live`: there the budget is the Mac's whole memory; in the samples each workspace has its own. */
export function readings(h: Facts, capK: number, live = false): Record<'memory' | 'load' | 'free' | 'due' | 'done' | 'practice' | 'tokens' | 'replies', Reading> {
  const { v } = h
  const windows = h.workspaces.flatMap((w) => w.windows)
  const mem = round1(liveGb(windows))
  const budget = live ? v.memBudgetGb : v.memBudgetGb * h.workspaces.length
  const load = v.weekLoad[v.now.day].hours
  const done = h.todos.filter((t) => t.done).length
  const total = h.todos.length
  const waiting = h.mail.filter((m) => m.needsReply).length
  const due = dueToday(h.todos)
  const make = (id: string, label: string, value: string, level: Level, word = WORD[level]): Reading => ({ id, label, value, level, word })
  const doneLevel: Level = !total || done / total >= 0.5 ? 'ok' : 'warn'
  const practiceLevel: Level = v.prep.hours >= v.prep.target ? 'ok' : v.prep.share >= 0.25 ? 'warn' : 'bad'
  const fits = v.freeTime.freeMin >= due.min
  return {
    memory: make('memory', 'Memory, live windows', `${aboutOpen(windows)}${mem} of ${budget} GB`, rising(mem / budget, 0.6, 0.85)),
    load: make('load', 'Load today', `${load} h`, rising(load, 5, 8)),
    free: make('free', 'Free time left today', duration(v.freeTime.freeMin), fits ? 'ok' : 'bad', fits ? 'Good' : 'Short'),
    due: make('due', 'To dos due today', due.min ? `${due.guessed ? '~' : ''}${duration(due.min)}` : 'None', fits ? 'ok' : 'warn', fits ? 'Fits' : 'Over'),
    done: make('done', 'To dos done', `${done} of ${total}`, doneLevel, doneLevel === 'ok' ? 'Good' : 'To go'),
    practice: make('practice', 'Practice this week', `${v.prep.hours} of ${v.prep.target} h`, practiceLevel, practiceLevel === 'ok' ? 'Good' : 'To go'),
    tokens: make('tokens', 'Tokens today', `${v.tokensTodayK}K of ${capK}K`, rising(v.tokensTodayK / capK, 0.6, 0.9)),
    replies: make('replies', 'Replies waiting', String(waiting), rising(waiting, 1, 5), waiting ? 'Waiting' : 'Clear'),
  }
}

/** Today's events still ahead, soonest first. */
export function nextEvent(h: Pick<Hub, 'v' | 'events'>) {
  return h.events.filter((e) => e.day === h.v.now.day && e.kind === 'event' && e.start > h.v.now.hour).sort((a, b) => a.start - b.start)[0] ?? null
}

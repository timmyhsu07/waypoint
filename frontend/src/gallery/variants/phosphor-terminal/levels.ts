// Readings and their levels. A level is a judgment about a real number, so each rule is written down here once.

import type { DemoView } from '../../demo'

export type Level = 'ok' | 'warn' | 'bad'
export type Reading = { id: string; label: string; value: string; level: Level; word: string }
const WORD: Record<Level, string> = { ok: 'Good', warn: 'Watch', bad: 'High' }

const round1 = (n: number) => Math.round(n * 10) / 10

export function liveGb(windows: { memGb: number; mode: string }[]): number {
  return Math.round(windows.filter((w) => w.mode === 'live').reduce((n, w) => n + w.memGb, 0) * 100) / 100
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

export function clock12(h: number): string {
  const t = Math.round(h * 60)
  const hh = Math.floor(t / 60) % 24
  return `${hh % 12 === 0 ? 12 : hh % 12}:${String(t % 60).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`
}

export function readings(v: DemoView, capK: number): Record<string, Reading> {
  const mem = round1(liveGb(v.workspaces.flatMap((w) => w.windows)))
  const budget = v.memBudgetGb * v.workspaces.length
  const load = v.weekLoad[0].hours
  const { done, total } = v.doneCount
  const share = total ? done / total : 1
  const waiting = v.mails.filter((m) => m.needsReply).length
  const make = (id: string, label: string, value: string, level: Level, word = WORD[level]): Reading => ({ id, label, value, level, word })
  const doneLevel: Level = share >= 0.5 ? 'ok' : 'warn'
  const practiceLevel: Level = v.prep.hours >= v.prep.target ? 'ok' : v.prep.share >= 0.25 ? 'warn' : 'bad'
  return {
    memory: make('memory', 'Memory, live windows', `${mem} of ${budget} GB`, rising(mem / budget, 0.6, 0.85)),
    load: make('load', 'Load today', `${load} h`, rising(load, 5, 8)),
    free: make('free', 'Free time left today', duration(v.freeTime.freeMin), v.freeTime.freeMin >= v.freeTime.dueMin ? 'ok' : 'bad', v.freeTime.freeMin >= v.freeTime.dueMin ? 'Good' : 'Short'),
    done: make('done', 'To dos done', `${done} of ${total}`, doneLevel, doneLevel === 'ok' ? 'Good' : 'To go'),
    practice: make('practice', 'Practice this week', `${v.prep.hours} of ${v.prep.target} h`, practiceLevel, practiceLevel === 'ok' ? 'Good' : 'To go'),
    tokens: make('tokens', 'Tokens today', `${v.tokensTodayK}K of ${capK}K`, rising(v.tokensTodayK / capK, 0.6, 0.9)),
    replies: make('replies', 'Replies waiting', String(waiting), rising(waiting, 1, 5), waiting ? 'Waiting' : 'Clear'),
  }
}

/** Today's events still ahead, soonest first. */
export function nextEvent(v: DemoView) {
  return v.week.events.filter((e) => e.day === 0 && e.start > v.now.hour).sort((a, b) => a.start - b.start)[0] ?? null
}

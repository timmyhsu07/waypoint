// Waveform Cyber: pure helpers (tested in signal.test.ts).
import type { NoteBlock, SampleEvent } from '../../sample'
import { hash, type Burst } from './signal'

export const FROM = 8
export const TO = 22

/** 17.5 -> "5:30 PM"; short drops ":00". */
export function clock12(h: number, short = false): string {
  const total = Math.round(h * 60)
  const hh = Math.floor(total / 60) % 24
  const mm = total % 60
  const ap = hh < 12 ? 'AM' : 'PM'
  const h12 = hh % 12 || 12
  return short && mm === 0 ? `${h12} ${ap}` : `${h12}:${String(mm).padStart(2, '0')} ${ap}`
}

export function span(h: number): string {
  const m = Math.round(h * 60)
  if (m < 60) return `${m}m`
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`
}

/** "90m" or "1.5h" as hours. */
export function hoursOf(length: string): number {
  const n = parseFloat(length)
  return Number.isFinite(n) ? (length.endsWith('h') ? n : n / 60) : 0
}

export const along = (h: number) => Math.max(0, Math.min(1, (h - FROM) / (TO - FROM)))

type Win = { title: string; memGb: number; mode: 'live' | 'asleep' }
export function liveGb(windows: Win[]): number {
  return windows.reduce((n, w) => n + (w.mode === 'live' ? w.memGb : 0), 0)
}

/** One burst per window, side by side, as tall as its memory against the biggest window; asleep is flat. */
export function windowBursts(windows: Win[], maxGb: number): Burst[] {
  const slot = 1 / windows.length
  return windows.map((w, i) => ({
    from: i * slot,
    to: (i + 0.97) * slot,
    amp: w.mode === 'live' ? Math.min(1, w.memGb / maxGb) : 0,
    seed: hash(w.title),
  }))
}

/** Events as bursts: a longer event is louder, one marked done is half as loud. */
export function dayBursts(events: SampleEvent[], isDone: (e: SampleEvent) => boolean = () => false): Burst[] {
  const longest = Math.max(0.5, ...events.map((e) => e.end - e.start))
  return events.map((e) => ({ from: along(e.start), to: along(e.end), amp: (0.62 + 0.38 * ((e.end - e.start) / longest)) * (isDone(e) ? 0.5 : 1), seed: hash(e.title) }))
}

/** Hours without an event between `now` and the end of the day. */
export function freeHours(events: SampleEvent[], now: number): number {
  return events.reduce((n, e) => n - Math.max(0, Math.min(TO, e.end) - Math.max(now, e.start)), TO - now)
}

export type Cue<T> = { todo: T; at: number; hours: number }
/** Open to dos placed in the gaps left after `now`: due today first, then list order, each where it first fits. */
export function cuesFor<T extends { done: boolean; when: string; length: string }>(todos: T[], events: SampleEvent[], now: number): Cue<T>[] {
  const gaps: { at: number; end: number }[] = []
  let at = now
  for (const e of [...events].sort((a, b) => a.start - b.start)) {
    if (e.start > at) gaps.push({ at, end: e.start })
    at = Math.max(at, e.end)
  }
  if (at < TO) gaps.push({ at, end: TO })
  const open = todos.filter((t) => !t.done)
  const out: Cue<T>[] = []
  for (const todo of [...open.filter((t) => t.when === 'Today'), ...open.filter((t) => t.when !== 'Today')]) {
    const hours = hoursOf(todo.length)
    const gap = hours > 0 ? gaps.find((g) => g.end - g.at >= hours - 1e-6) : undefined
    if (!gap) continue
    out.push({ todo, at: gap.at, hours })
    gap.at += hours
  }
  return out.sort((a, b) => a.at - b.at)
}

export type NoteLine = { kind: 'title' | 'h' | 'p' | 'open' | 'done' | 'blank'; mark: string; text: string }
/** A note as the lines of its markdown file. */
export function noteLines(title: string, blocks: NoteBlock[]): NoteLine[] {
  const blank: NoteLine = { kind: 'blank', mark: '', text: '' }
  const out: NoteLine[] = [{ kind: 'title', mark: '# ', text: title }, blank]
  blocks.forEach((b, i) => {
    if (b.kind === 'check') out.push({ kind: b.done ? 'done' : 'open', mark: b.done ? '- [x] ' : '- [ ] ', text: b.text })
    else out.push({ kind: b.kind, mark: b.kind === 'h' ? '## ' : '', text: b.text })
    const next = blocks[i + 1]
    if (next && (b.kind === 'p' || next.kind !== b.kind) && b.kind !== 'h') out.push(blank)
  })
  return out
}

export function splitLinks(text: string): { text: string; link: boolean }[] {
  return text
    .split(/(\[\[[^\]]+\]\])/)
    .filter(Boolean)
    .map((p) => (p.startsWith('[[') ? { text: p.slice(2, -2), link: true } : { text: p, link: false }))
}

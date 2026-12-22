// Cyber wave: pure helpers (tested in helpers.test.ts).
import type { NoteBlock, SampleEvent } from '../../sample'
import { hash, type Burst } from './signal'

type Win = { title: string; memGb: number; mode: 'live' | 'asleep' }

export const FROM = 8
export const TO = 22

/** Memory of live windows, in GB. */
export function liveMem(windows: Win[]): number {
  return Math.round(windows.reduce((n, w) => n + (w.mode === 'live' ? w.memGb : 0), 0) * 100) / 100
}

/** 17.5 -> "5:30 PM"; short drops ":00". */
export function clock12(h: number, short = false): string {
  const total = Math.round(h * 60)
  const hh = Math.floor(total / 60) % 24
  const mm = total % 60
  const text = short && mm === 0 ? `${hh % 12 || 12}` : `${hh % 12 || 12}:${String(mm).padStart(2, '0')}`
  return `${text} ${hh < 12 ? 'AM' : 'PM'}`
}

/** An hour's place in the day the screens show (8 AM to 10 PM), 0 to 1, clamped. */
export function along(h: number): number {
  return Math.max(0, Math.min(1, (h - FROM) / (TO - FROM)))
}

/** One burst per window, side by side, as tall as its memory against the biggest window; asleep is flat. */
export function windowBursts(windows: Win[], maxGb: number): Burst[] {
  return windows.map((w, i) => ({
    from: (i + 0.03) / windows.length,
    to: (i + 0.97) / windows.length,
    amp: w.mode === 'live' ? Math.min(1, w.memGb / maxGb) : 0,
    seed: hash(w.title),
  }))
}

/** The day's events as bursts: a longer event is louder, one already over is quiet, the next one is hot. */
export function dayBursts(events: SampleEvent[], now: number): Burst[] {
  const longest = Math.max(0.5, ...events.map((e) => e.end - e.start))
  const next = nextEvent(events, now)
  return events.map((e) => ({
    from: along(e.start),
    to: along(e.end),
    amp: 0.55 + 0.45 * ((e.end - e.start) / longest),
    seed: hash(e.title),
    kind: e === next ? 'next' : e.end <= now ? 'past' : undefined,
  }))
}

export function nextEvent(events: SampleEvent[], now: number): SampleEvent | undefined {
  return events.filter((e) => e.start > now).sort((a, b) => a.start - b.start)[0]
}

export type Section = { title: string; words: number; block: number }

/** A note cut at its headings, with each part's word count. Text before the first heading is "Opening". */
export function sections(blocks: NoteBlock[]): Section[] {
  const out: Section[] = []
  blocks.forEach((b, i) => {
    if (b.kind === 'h') out.push({ title: b.text, words: 0, block: i })
    else {
      if (!out.length) out.push({ title: 'Opening', words: 0, block: i })
      out[out.length - 1].words += b.text.split(/\s+/).filter(Boolean).length
    }
  })
  return out
}

export function sectionBursts(list: Section[], max: number): Burst[] {
  return list.map((s, i) => ({ from: (i + 0.02) / list.length, to: (i + 0.98) / list.length, amp: Math.min(1, s.words / max), seed: hash(s.title + s.words) }))
}

export type SourceLine = { text: string; block: number | null; kind: NoteBlock['kind'] | 'title' | 'blank' }

/** A note as the lines of its markdown file; `block` is the block a line came from. */
export function sourceLines(title: string, blocks: NoteBlock[]): SourceLine[] {
  const blank: SourceLine = { text: '', block: null, kind: 'blank' }
  const out: SourceLine[] = [{ text: `# ${title}`, block: null, kind: 'title' }, blank]
  blocks.forEach((b, i) => {
    const mark = b.kind === 'h' ? '## ' : b.kind === 'check' ? `- [${b.done ? 'x' : ' '}] ` : ''
    out.push({ text: mark + b.text, block: i, kind: b.kind })
    const next = blocks[i + 1]
    if (next && b.kind !== 'h' && (b.kind === 'p' || next.kind !== b.kind)) out.push(blank)
  })
  return out
}

/** Splits text on [[links]] so a page can draw them as buttons. */
export function splitLinks(text: string): { text: string; link: boolean }[] {
  return text
    .split(/(\[\[[^\]]+\]\])/)
    .filter(Boolean)
    .map((p) => (p.startsWith('[[') ? { text: p.slice(2, -2), link: true } : { text: p, link: false }))
}

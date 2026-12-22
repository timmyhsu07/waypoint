// Contour-cyber: pure helpers (tested in helpers.test.ts).
import type { NoteBlock } from '../../sample'

type Win = { memGb: number; mode: 'live' | 'asleep' }

/** Memory of live windows, in GB, rounded to 0.01. */
export function liveMem(windows: Win[]): number {
  return Math.round(windows.filter((w) => w.mode === 'live').reduce((n, w) => n + w.memGb, 0) * 100) / 100
}

/** Memory of every window, live or asleep, in GB. */
export function totalMem(windows: Win[]): number {
  return Math.round(windows.reduce((n, w) => n + w.memGb, 0) * 100) / 100
}

/** 17.5 -> "5:30 PM". */
export function clock12(h: number): string {
  const hh = Math.floor(h)
  const mm = Math.round((h - hh) * 60)
  const ap = hh >= 12 && hh < 24 ? 'PM' : 'AM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return `${h12}:${String(mm).padStart(2, '0')} ${ap}`
}

/** Position of an hour on a strip from `from` to `to`, 0 to 1, clamped. */
export function along(h: number, from: number, to: number): number {
  return Math.max(0, Math.min(1, (h - from) / (to - from)))
}

/** A note's blocks as the markdown source the file holds. */
export function toMarkdown(title: string, blocks: NoteBlock[]): string {
  const lines = [`# ${title}`, '']
  for (const b of blocks) {
    if (b.kind === 'h') lines.push('', `## ${b.text}`)
    else if (b.kind === 'check') lines.push(`- [${b.done ? 'x' : ' '}] ${b.text}`)
    else lines.push(b.text, '')
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** Splits text on [[links]] so a page can draw them as buttons. */
export function splitLinks(text: string): { text: string; link: boolean }[] {
  return text
    .split(/(\[\[[^\]]+\]\])/)
    .filter(Boolean)
    .map((p) => (p.startsWith('[[') ? { text: p.slice(2, -2), link: true } : { text: p, link: false }))
}

/** Contour interval in GB for each density setting. */
export const INTERVALS: Record<string, number> = { fine: 0.05, standard: 0.1, sparse: 0.2 }
export function intervalFor(density: string): number {
  return INTERVALS[density] ?? INTERVALS.standard
}

/** A summit's footprint grows with the square root of its total memory, so area reads as memory. */
export function footprint(totalGb: number): number {
  return 0.12 * Math.sqrt(Math.max(0.2, totalGb))
}

/** "0.42 GB" with two decimals at most. */
export function gb(n: number): string {
  return `${Math.round(n * 100) / 100} GB`
}

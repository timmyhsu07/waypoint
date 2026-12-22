// Cyber code: pure helpers (tested in code.test.ts).
import type { CSSProperties } from 'react'
import type { NoteBlock } from '../../sample'

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Sets --c, the workspace color its lines use. */
export const wsColor = (id: string) => ({ '--c': `var(--${id})` }) as CSSProperties
/** The short name a workspace answers to on the command line. */
export const tagOf = (short: string) => short.toLowerCase()

/** Memory of live windows, in GB, rounded to 0.1. */
export function liveMem(windows: { memGb: number; mode: 'live' | 'asleep' }[]): number {
  return Math.round(windows.filter((w) => w.mode === 'live').reduce((n, w) => n + w.memGb, 0) * 10) / 10
}

/** 17.5 -> "5:30 PM". */
export function clock12(h: number): string {
  const min = Math.round(h * 60)
  const hh = Math.floor(min / 60) % 24
  return `${hh % 12 === 0 ? 12 : hh % 12}:${String(min % 60).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`
}
export const hourTick = (h: number) => clock12(h).replace(':00', '')

/** Position of an hour on a strip that runs from `from` to `to`, 0 to 1, clamped. */
export const along = (h: number, from: number, to: number) => Math.max(0, Math.min(1, (h - from) / (to - from)))

/** 100 -> "1h 40m". */
export const span = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}` : `${min}m`)

export function bar(share: number, cells: number): [string, string] {
  const n = Math.round(Math.max(0, Math.min(1, share)) * cells)
  return ['█'.repeat(n), '░'.repeat(cells - n)]
}

export function spark(vals: number[]): string {
  const max = Math.max(...vals, 1e-9)
  return vals.map((v) => '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor((v / max) * 7.999))]).join('')
}

type Ev = { day: number; start: number; end: number; title: string; ws: string }
/** A workspace's next event this week, after `hour` on day 0. */
export function nextFor<T extends Ev>(events: T[], ws: string, hour: number): T | undefined {
  return events.filter((e) => e.ws === ws && (e.day > 0 || e.start > hour)).sort((a, b) => a.day - b.day || a.start - b.start)[0]
}
export const evWhen = (e: Ev) => `${e.day === 0 ? '' : `${DAY[e.day]} `}${clock12(e.start)}`

/** The sun as rows of text cells: each hour's row width in cells, so the disc is `rows` tall. */
export function sunRows(rows: number, cells: number): number[] {
  return Array.from({ length: rows }, (_, i) => {
    const y = ((i + 0.5) / rows) * 2 - 1
    return Math.max(2, Math.round((Math.sqrt(1 - y * y) * cells) / 2) * 2)
  })
}

// ---- notes as markdown

export function toMarkdown(title: string, blocks: NoteBlock[]): string {
  const out = [`# ${title}`, '']
  blocks.forEach((b, i) => {
    const prev = blocks[i - 1]
    if (b.kind === 'h') out.push(...(i ? [''] : []), `## ${b.text}`)
    else if (b.kind === 'check') out.push(`- [${b.done ? 'x' : ' '}] ${b.text}`)
    else out.push(...(prev && prev.kind !== 'h' ? [''] : []), b.text)
  })
  return out.join('\n')
}

export type Md = { kind: 'h1' | 'h2' | 'p' | 'item' | 'blank'; text: string } | { kind: 'check'; text: string; done: boolean }
export function parseLine(l: string): Md {
  if (!l.trim()) return { kind: 'blank', text: l }
  if (l.startsWith('## ')) return { kind: 'h2', text: l.slice(3) }
  if (l.startsWith('# ')) return { kind: 'h1', text: l.slice(2) }
  const c = /^- \[( |x|X)\] (.*)$/.exec(l)
  if (c) return { kind: 'check', text: c[2], done: c[1] !== ' ' }
  return l.startsWith('- ') ? { kind: 'item', text: l.slice(2) } : { kind: 'p', text: l }
}

export function flipCheck(text: string, line: number): string {
  return text
    .split('\n')
    .map((l, i) => (i === line ? l.replace(/^- \[( |x|X)\]/, (_, x: string) => (x === ' ' ? '- [x]' : '- [ ]')) : l))
    .join('\n')
}

/** Splits text on [[links]], brackets dropped. */
export function splitLinks(text: string): { text: string; link: boolean }[] {
  return text
    .split(/(\[\[[^\]]+\]\])/)
    .filter(Boolean)
    .map((p) => (/^\[\[.+\]\]$/.test(p) ? { text: p.slice(2, -2), link: true } : { text: p, link: false }))
}

export function noteFacts(text: string) {
  const md = text.split('\n').map(parseLine)
  return {
    outline: md.flatMap((m, line) => (m.kind === 'h2' ? [{ text: m.text, line }] : [])),
    links: [...new Set([...text.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]))],
    words: md.filter((m) => m.kind !== 'h1').map((m) => m.text).join(' ').split(/\s+/).filter(Boolean).length,
    open: md.filter((m) => m.kind === 'check' && !m.done).length,
    done: md.filter((m) => m.kind === 'check' && m.done).length,
  }
}

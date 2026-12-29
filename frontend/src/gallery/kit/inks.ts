// Notes: what the words of a page look like. One color for each part of the template, one for headings, and any words of
// my own (picked in Terminal). Pure (inks.test.ts); colors are names, and each design says what they are in its theme
// (`paint`), so they follow it.

import { ARROW } from './dues'

export const TEMPLATE = '[Class/Topic] -> [specific name of assignment] -> [Month Date]'
/** The colors to pick from, with what they are called. */
export const INKS = [['key', 'teal'], ['hi', 'light'], ['am', 'amber'], ['go', 'green'], ['academic', 'blue'], ['internships', 'pink'], ['realtorch', 'orange'], ['hot', 'red'], ['fg', 'plain'], ['dim', 'quiet']] as const
export type Ink = (typeof INKS)[number][0]
export type Inks = { parts: Ink[]; heading: Ink; words: [word: string, ink: Ink][] }

const FIRST: Inks = { parts: ['key', 'hi', 'am', 'internships', 'go', 'academic'], heading: 'hi', words: [] }
export const INKS_DEFAULT = JSON.stringify(FIRST)
const MAX_WORDS = 40
const isInk = (v: unknown): v is Ink => INKS.some(([k]) => k === v)

/** The saved colors; whatever can't be read is as it was at first. */
export function readInks(json: string): Inks {
  try {
    const v = JSON.parse(json) as Partial<Inks> | null
    const parts = FIRST.parts.map((p, i) => (isInk(v?.parts?.[i]) ? v.parts[i] : p))
    const words = (Array.isArray(v?.words) ? v.words : []).filter((w) => Array.isArray(w) && typeof w[0] === 'string' && !!w[0].trim() && isInk(w[1]))
    return { parts, heading: isInk(v?.heading) ? v.heading : FIRST.heading, words: words.slice(0, MAX_WORDS) }
  } catch {
    return FIRST
  }
}

/** "[Class] -> [task]" as "Class", "task". */
export const partsOf = (template: string) => template.split(ARROW).map((p) => p.trim().replace(/^\[|\]$/g, '')).filter(Boolean)
/** The color of part `i`; more parts than colors start over. */
export const inkOf = (inks: Inks, i: number): Ink => inks.parts[i % inks.parts.length]

/** The three parts of a line in the two terminals: topic, name, date. Each at 4.5:1 on its page (inks.test.ts). */
export const PARTS: Record<string, [string, string, string]> = {
  orbital: ['#39d6c8', '#f0b32a', '#ff7a3c'],
  tokyo: ['#7dcfff', '#c0caf5', '#e0af68'],
  'mono-red': ['#ff6b70', '#ece6e6', '#ffb8ba'],
  sumi: ['#1c1b19', '#5a554c', '#bc102c'],
  wangan: ['#4fb4ff', '#dcecf7', '#ff737a'],
  ghostwire: ['#17e5c8', '#cfe0dc', '#d9a3b8'],
  night: ['#5df2ff', '#ffd3cc', '#ffe34a'],
  ice: ['#8fc1ff', '#f2faff', '#a9cfe6'],
  solarized: ['#175b8e', '#3f5259', '#a01c19'],
  merge: ['#7cb7ff', '#c3ccd6', '#4fd675'],
  sodium: ['#a8e6ff', '#f5d6b6', '#ffa14a'],
  blackout: ['#e9ebee', '#a3a6ac', '#ffd98a'],
}
/** Colors for a design with its own names: `own` maps what isn't one of the three parts. */
export const painter = (theme: string, own: Partial<Record<Ink, string>>) => {
  const [key, hi, am] = PARTS[theme] ?? PARTS.orbital
  const all: Partial<Record<string, string>> = { ...own, key, hi, am }
  return (ink: string) => all[ink]
}
/** The two terminals' colors: headings take the design's own bright one. */
export const PLAIN_INKS: Inks = { ...FIRST, heading: 'go' }

export type Bit = { text: string; ink?: string; bold?: boolean; strike?: boolean }
const TAG = /(^|\s)(#(?:research|academic|internships|realtorch|prep))\b/i

/** Splits a text at my own words, whatever their case. */
function withWords(text: string, inks: Inks, base: Omit<Bit, 'text'>): Bit[] {
  if (!inks.words.length || !text) return text ? [{ text, ...base }] : []
  const escaped = [...inks.words].sort((a, b) => b[0].length - a[0].length).map(([w]) => w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return text.split(new RegExp(`(${escaped.join('|')})`, 'gi')).filter(Boolean).map((t) => {
    const mine = inks.words.find(([w]) => w.trim().toLowerCase() === t.toLowerCase())
    return mine ? { text: t, ...base, ink: mine[1] } : { text: t, ...base }
  })
}

/** One line of a page in pieces; put together they are exactly the line. */
export function lineBits(line: string, inks: Inks): Bit[] {
  if (/^#{1,3} /.test(line)) return [{ text: line, ink: inks.heading, bold: true }]
  if (/^\s*- \[x\]/i.test(line)) return [{ text: line, ink: 'dim', strike: true }]
  const parts = line.split(ARROW)
  if (parts.length > 1) return parts.flatMap((p, i) => [...(i ? [{ text: ARROW, ink: 'dim' }] : []), ...withWords(p, inks, { ink: inkOf(inks, i) })])
  const quiet = /^\s*(\/\/|>)/.test(line)
  const box = /^\s*- (\[ \] )?/.exec(line)?.[0] ?? ''
  const out: Bit[] = box ? [{ text: box, ink: 'key' }] : []
  let rest = line.slice(box.length)
  for (let m = TAG.exec(rest); m; m = TAG.exec(rest)) {
    const from = m.index + m[1].length
    out.push(...withWords(rest.slice(0, from), inks, quiet ? { ink: 'dim' } : {}), { text: m[2], ink: m[2].slice(1).toLowerCase() })
    rest = rest.slice(from + m[2].length)
  }
  return [...out, ...withWords(rest, inks, quiet ? { ink: 'dim' } : {})].flatMap((b) => {
    const links = b.ink ? [b.text] : b.text.split(/(\[\[[^\]]+\]\])/)
    return links.filter(Boolean).map((text) => (text.startsWith('[[') && !b.ink ? { text, ink: 'key' } : { ...b, text }))
  })
}

/** Puts the template on a line of its own: on the caret's line when it is empty, else under it; with no caret at the end.
 *  `put` takes the place of `at` to `end`; `from` to `to` is the first [part], to select. */
export function addTemplate(text: string, template: string, caret: number | null): { text: string; at: number; end: number; put: string; from: number; to: number } {
  const near = caret ?? text.length
  const start = text.lastIndexOf('\n', near - 1) + 1
  const next = text.indexOf('\n', near)
  const stop = next < 0 ? text.length : next
  const empty = !text.slice(start, stop).trim()
  // With no caret the blank lines at the end are taken up, all but the text's own.
  const at = caret === null ? text.replace(/\s+$/, '').length : empty ? start : stop
  const end = caret === null ? text.length : stop
  const put = `${(caret === null ? at > 0 : !empty) ? '\n' : ''}${template}`
  const first = /\[[^\]]*\]/.exec(template)
  const line = at + put.length - template.length
  const from = line + (first?.index ?? 0)
  return { text: text.slice(0, at) + put + text.slice(end), at, end, put, from, to: first ? from + first[0].length : line + template.length }
}
/** How many lines of the template a page holds. */
export const itemsOf = (text: string) => text.split('\n').filter((l) => l.includes(ARROW)).length
/** The next (or last) [part] on the line the caret is in, for Tab and Shift Tab; null when there is none that way. */
export function nextPart(text: string, caret: number, back: boolean): { from: number; to: number } | null {
  const start = text.lastIndexOf('\n', caret - 1) + 1
  const end = text.indexOf('\n', caret)
  const line = text.slice(start, end < 0 ? undefined : end)
  if (!line.includes(ARROW)) return null
  const all = [...line.matchAll(/\[[^\]]*\]/g)].map((m) => ({ from: start + m.index, to: start + m.index + m[0].length }))
  return (back ? all.reverse().find((p) => p.to < caret) : all.find((p) => p.from >= caret)) ?? null
}

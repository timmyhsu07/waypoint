// Cyber, Notes: what the words of a page look like, and what a line with a date is due. One color for each part of the
// template, one for headings, and any words of my own. Pure (inks.test.ts); colors are names of the theme's, so they
// follow it.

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

const ARROW = '->'
/** "[Class] -> [task]" as "Class", "task". */
export const partsOf = (template: string) => template.split(ARROW).map((p) => p.trim().replace(/^\[|\]$/g, '')).filter(Boolean)
/** The color of part `i`; more parts than colors start over. */
export const inkOf = (inks: Inks, i: number): Ink => inks.parts[i % inks.parts.length]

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
  const quiet = /^\s*\/\//.test(line)
  const out: Bit[] = []
  let rest = line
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

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const DAY_MS = 864e5

/** "December 15", "Dec 15" or "Dec. 15" as days from `today` (yyyy-mm-dd); null when it is no date. Without a year it is
 *  the nearest one: up to a month and a half back is late, else it is still to come. */
export function daysTo(text: string, today: string): number | null {
  const m = /^\s*([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?\s*$/i.exec(text)
  const month = m ? MONTHS.findIndex((x) => x.startsWith(m[1].toLowerCase()) || (m[1].toLowerCase() === 'sept' && x === 'september')) : -1
  if (!m || month < 0) return null
  const [y, mo, d] = today.split('-').map(Number)
  const now = Date.UTC(y, mo - 1, d)
  for (const year of [y - 1, y, y + 1]) {
    const at = Date.UTC(year, month, Number(m[2]))
    if (new Date(at).getUTCDate() === Number(m[2]) && at >= now - 45 * DAY_MS) return Math.round((at - now) / DAY_MS)
  }
  return null
}
export const daysText = (n: number) => (n < 0 ? `${-n} ${n === -1 ? 'day' : 'days'} late` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`)

export type Due = { line: number; what: string; from: string; when: string; days: number }
/** The lines of a page that end in a date, soonest first. A line still holding a [placeholder] is not one yet. */
export function duesOf(text: string, today: string): Due[] {
  return text
    .split('\n')
    .flatMap((l, line) => {
      const p = l.split(ARROW).map((x) => x.trim())
      // The date can stand in any part but the first: a template may go on after it.
      const at = p.findIndex((x, i) => i > 0 && daysTo(x, today) !== null)
      if (at < 0 || /^- \[x\]/i.test(p[0]) || /\[[^\]]+\]/.test(p.slice(0, at).join(' ').replace(/^- \[ \]/, ''))) return []
      const rest = p.slice(1).filter((x, i) => i + 1 !== at && x)
      return [{ line, what: rest.join(', ') || p[0], from: p[0].replace(/^- \[ \] /, ''), when: p[at], days: daysTo(p[at], today)! }]
    })
    .sort((a, b) => a.days - b.days)
}

/** A page with the template on a line of its own at the end, and the first [part] to select. */
export function addTemplate(text: string, template: string): { text: string; from: number; to: number } {
  const start = text.trim() ? `${text.replace(/\n*$/, '')}\n` : ''
  const first = /\[[^\]]*\]/.exec(template)
  const from = start.length + (first?.index ?? 0)
  return { text: start + template, from, to: first ? from + first[0].length : start.length + template.length }
}
/** The next (or last) [part] on the line the caret is in, for Tab and Shift Tab; null when there is none that way. */
export function nextPart(text: string, caret: number, back: boolean): { from: number; to: number } | null {
  const start = text.lastIndexOf('\n', caret - 1) + 1
  const end = text.indexOf('\n', caret)
  const line = text.slice(start, end < 0 ? undefined : end)
  if (!line.includes(ARROW)) return null
  const all = [...line.matchAll(/\[[^\]]*\]/g)].map((m) => ({ from: start + m.index, to: start + m.index + m[0].length }))
  return (back ? all.reverse().find((p) => p.to < caret) : all.find((p) => p.from >= caret)) ?? null
}

// I1: the Notes preview's markdown, read by code into blocks and inline spans. The page draws them as React
// elements (never as HTML), and a link only ever goes to http or https.

export type Block =
  | { type: 'h'; level: 1 | 2 | 3; text: string }
  | { type: 'todo'; done: boolean; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'numbered'; n: number; text: string }
  | { type: 'code'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'para'; text: string }
  | { type: 'rule' }

export type Span =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'code'; text: string }
  | { type: 'link'; text: string; href: string }
  | { type: 'wiki'; name: string }

const FENCE = /^\s*```/
const HEADING = /^(#{1,6})\s+(.*)$/
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/
const TODO = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/
const BULLET = /^\s*[-*+]\s+(.*)$/
const NUMBERED = /^\s*(\d{1,9})[.)]\s+(.*)$/
const QUOTE = /^\s*>\s?(.*)$/

export function blocks(text: string): Block[] {
  const out: Block[] = []
  const lines = text.split('\n')
  let para: string[] = []
  const flush = () => {
    if (para.length > 0) out.push({ type: 'para', text: para.join(' ') })
    para = []
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    let m: RegExpMatchArray | null
    if (FENCE.test(line)) {
      flush()
      const code: string[] = []
      for (i++; i < lines.length && !FENCE.test(lines[i]); i++) code.push(lines[i])
      out.push({ type: 'code', text: code.join('\n') })
    } else if (line.trim() === '') {
      flush()
    } else if ((m = line.match(HEADING))) {
      flush()
      out.push({ type: 'h', level: Math.min(3, m[1].length) as 1 | 2 | 3, text: m[2].trim() })
    } else if (RULE.test(line)) {
      flush()
      out.push({ type: 'rule' })
    } else if ((m = line.match(TODO))) {
      flush()
      out.push({ type: 'todo', done: m[1] !== ' ', text: m[2].trim() })
    } else if ((m = line.match(BULLET))) {
      flush()
      out.push({ type: 'bullet', text: m[1].trim() })
    } else if ((m = line.match(NUMBERED))) {
      flush()
      out.push({ type: 'numbered', n: Number(m[1]), text: m[2].trim() })
    } else if ((m = line.match(QUOTE))) {
      flush()
      const last = out[out.length - 1]
      if (last?.type === 'quote') last.text = `${last.text} ${m[1].trim()}`
      else out.push({ type: 'quote', text: m[1].trim() })
    } else {
      para.push(line.trim())
    }
  }
  flush()
  return out
}

// In order: `code`, [[wiki]], [text](url), **bold**, *italic*, _italic_ (not inside a word, so snake_case stays).
const INLINE =
  /`([^`\n]+)`|\[\[([^\]\n]{1,120})\]\]|\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+?)\*\*|\*([^*\s](?:[^*\n]*[^*\s])?)\*|(?<![A-Za-z0-9_])_([^_\s](?:[^_\n]*[^_\s])?)_(?![A-Za-z0-9_])/g
const WEB = /^https?:\/\//i

export function spans(text: string): Span[] {
  const out: Span[] = []
  const add = (s: Span) => {
    const last = out[out.length - 1]
    if (s.type === 'text' && last?.type === 'text') last.text += s.text
    else if (s.type !== 'text' || s.text !== '') out.push(s)
  }
  let at = 0
  for (const m of text.matchAll(INLINE)) {
    add({ type: 'text', text: text.slice(at, m.index) })
    if (m[1] !== undefined) add({ type: 'code', text: m[1] })
    else if (m[2] !== undefined) add({ type: 'wiki', name: m[2].trim() })
    else if (m[3] !== undefined)
      add(WEB.test(m[4]) ? { type: 'link', text: m[3], href: m[4] } : { type: 'text', text: m[0] })
    else if (m[5] !== undefined) add({ type: 'bold', text: m[5] })
    else add({ type: 'italic', text: m[6] ?? m[7] })
    at = m.index + m[0].length
  }
  add({ type: 'text', text: text.slice(at) })
  return out
}

// Contour: a note as markdown and back. Edit shows the page as text (seeded from the sample's blocks);
// Preview reads that text: "## " is a heading, "- [ ] " and "- [x] " are checklist items, anything else a
// paragraph, and [[name]] links another page. Nothing is written anywhere.

import type { NoteBlock } from '../../sample'

export function toMarkdown(blocks: NoteBlock[]): string {
  return blocks
    .map((b) => (b.kind === 'h' ? `## ${b.text}` : b.kind === 'check' ? `- [${b.done ? 'x' : ' '}] ${b.text}` : b.text))
    .join('\n\n')
    .replace(/\n\n(- \[)/g, '\n$1')
}

export function parseMarkdown(text: string): NoteBlock[] {
  const out: NoteBlock[] = []
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim()) continue
    const h = /^#{1,6}\s+(.*)$/.exec(line)
    const c = /^\s*[-*]\s+\[([ xX])\]\s+(.*)$/.exec(line)
    if (h) out.push({ kind: 'h', text: h[1] })
    else if (c) out.push({ kind: 'check', text: c[2], done: c[1] !== ' ' })
    else out.push({ kind: 'p', text: line.replace(/^\s*[-*]\s+/, '') })
  }
  return out
}

export type Inline = { text: string; link: boolean }

/** "See [[GLIMPSE log]] first" -> text, link, text. */
export function splitLinks(text: string): Inline[] {
  const out: Inline[] = []
  const re = /\[\[([^\]]+)\]\]/g
  let at = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > at) out.push({ text: text.slice(at, m.index), link: false })
    out.push({ text: m[1].trim(), link: true })
    at = m.index + m[0].length
  }
  if (at < text.length) out.push({ text: text.slice(at), link: false })
  return out
}

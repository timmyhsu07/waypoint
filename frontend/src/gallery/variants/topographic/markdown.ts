// Topographic: a note's blocks as the markdown file holds them, and back again for Preview.

import type { NoteBlock, SampleNote } from '../../sample'

/** The note's blocks as the markdown file holds them. */
export function toMarkdown(n: SampleNote): string {
  const out: string[] = [`# ${n.title}`]
  let prev: NoteBlock['kind'] | null = null
  for (const b of n.blocks) {
    if (b.kind === 'check') out.push(`${prev === 'check' ? '' : '\n'}- [${b.done ? 'x' : ' '}] ${b.text}`)
    else out.push(`\n${b.kind === 'h' ? '## ' : ''}${b.text}`)
    prev = b.kind
  }
  return out.join('\n')
}

export type Line = { kind: 'h1' | 'h' | 'p' | 'check'; text: string; done?: boolean }

/** Markdown back into lines for Preview: headings, checklists, paragraphs. */
export function parseMarkdown(md: string): Line[] {
  const out: Line[] = []
  for (const raw of md.split('\n')) {
    const l = raw.trimEnd()
    if (!l.trim()) continue
    const c = /^\s*[-*] \[( |x|X)\] (.*)$/.exec(l)
    if (c) out.push({ kind: 'check', text: c[2], done: c[1] !== ' ' })
    else if (l.startsWith('## ')) out.push({ kind: 'h', text: l.slice(3) })
    else if (l.startsWith('# ')) out.push({ kind: 'h1', text: l.slice(2) })
    else out.push({ kind: 'p', text: l.replace(/^\s*[-*] /, '') })
  }
  return out
}


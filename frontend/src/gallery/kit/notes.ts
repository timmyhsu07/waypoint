// Gallery kit: notes as markdown text, and what the side tabs read from it. Pure (model.test.ts).

import type { NoteBlock, SampleNote } from '../sample'

export function toMarkdown(blocks: NoteBlock[]): string {
  const out: string[] = []
  blocks.forEach((b, i) => {
    const prev = blocks[i - 1]
    if (i > 0 && !(b.kind === 'check' && prev.kind === 'check')) out.push('')
    out.push(b.kind === 'h' ? `## ${b.text}` : b.kind === 'check' ? `- [${b.done ? 'x' : ' '}] ${b.text}` : b.text)
  })
  return out.join('\n')
}

export function fromMarkdown(md: string): NoteBlock[] {
  return md
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l): NoteBlock => {
      const c = /^[-*] \[( |x|X)\] (.*)$/.exec(l)
      if (c) return { kind: 'check', text: c[2], done: c[1] !== ' ' }
      if (/^#{1,3} /.test(l)) return { kind: 'h', text: l.replace(/^#+ /, '') }
      return { kind: 'p', text: l }
    })
}

export const linksOut = (md: string) => [...new Set([...md.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]))]
export const words = (md: string) => md.replace(/\[\[|\]\]|^- \[.\]|^#+/gm, ' ').split(/\s+/).filter(Boolean).length
export const size = (md: string) => {
  const n = new TextEncoder().encode(md).length
  return n < 1000 ? `${n} B` : `${(n / 1000).toFixed(1)} KB`
}

/** `rev` names the file text an edit starts from; `state` and `loaded` matter only live (live/hubNotes.ts). */
export type Page = SampleNote & { path: string; md: string; rev: number; loaded: boolean; state: 'saved' | 'saving' | 'unsaved' | 'conflict' | 'failed' }

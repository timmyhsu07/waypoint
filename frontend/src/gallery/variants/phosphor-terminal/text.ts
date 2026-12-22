// A note as text: its markdown source by line, and its [[links]].

import type { DemoView } from '../../demo'

type Note = DemoView['note']

export function source(n: Note): string[] {
  const out = [`# ${n.title}`]
  let last = ''
  for (const b of n.blocks) {
    // A list stays together; everything else gets a blank line before it.
    if (!(b.kind === 'check' && last === 'check')) out.push('')
    out.push(b.kind === 'h' ? `## ${b.text}` : b.kind === 'check' ? `- [${b.done ? 'x' : ' '}] ${b.text}` : b.text)
    last = b.kind
  }
  return out
}

export function splitLinks(text: string): { text: string; link: boolean }[] {
  return text
    .split(/(\[\[[^\]]+\]\])/)
    .filter(Boolean)
    .map((p) => (p.startsWith('[[') ? { text: p.slice(2, -2), link: true } : { text: p, link: false }))
}

export const pageOf = (notes: { id: string; title: string }[], title: string) => notes.find((n) => n.title === title)?.id ?? null

// Topo expedition: a note as the markdown file holds it, and back into lines for the field notebook.

import type { SampleNote } from '../../sample'

export function toMarkdown(n: SampleNote): string {
  const out: string[] = [`# ${n.title}`, '']
  let prev = ''
  for (const b of n.blocks) {
    if (b.kind === 'check') {
      if (prev && prev !== 'check') out.push('')
      out.push(`- [${b.done ? 'x' : ' '}] ${b.text}`)
    } else {
      if (prev) out.push('')
      out.push(b.kind === 'h' ? `## ${b.text}` : b.text)
    }
    prev = b.kind
  }
  return out.join('\n')
}

export type Line = { kind: 'h1' | 'h' | 'p' | 'check'; text: string; done?: boolean }

export function parseMarkdown(md: string): Line[] {
  const out: Line[] = []
  for (const raw of md.split('\n')) {
    const l = raw.trimEnd()
    if (!l.trim()) continue
    const c = /^\s*[-*] \[( |x|X)\] (.*)$/.exec(l)
    if (c) out.push({ kind: 'check', text: c[2], done: c[1] !== ' ' })
    else if (l.startsWith('## ')) out.push({ kind: 'h', text: l.slice(3) })
    else if (l.startsWith('# ')) out.push({ kind: 'h1', text: l.slice(2) })
    else out.push({ kind: 'p', text: l })
  }
  return out
}

/** Text split around [[links]]: strings stay text, objects are links. */
export function splitLinks(text: string): (string | { link: string })[] {
  const out: (string | { link: string })[] = []
  let last = 0
  for (const m of text.matchAll(/\[\[([^\]]+)\]\]/g)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push({ link: m[1] })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

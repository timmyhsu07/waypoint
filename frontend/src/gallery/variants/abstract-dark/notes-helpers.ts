// Abstract, white on black: pure helpers for the Notes screen (a page as text, its headings and links, the
// folding tree, sizes). Tested in notes-helpers.test.ts.

import type { NoteBlock } from '../../sample'

/** A page's blocks as the markdown the editor shows. */
export function serialize(blocks: NoteBlock[]): string {
  return blocks
    .map((b) => (b.kind === 'h' ? `## ${b.text}` : b.kind === 'check' ? `- [${b.done ? 'x' : ' '}] ${b.text}` : b.text))
    .join('\n')
}

export type Line = { kind: 'h' | 'check' | 'p'; level: number; text: string; done: boolean; index: number }

/** Markdown text to lines: headings (#, ##, ###), checklist lines, and paragraphs. */
export function parseLines(text: string): Line[] {
  return text.split('\n').map((raw, index) => {
    const h = /^(#{1,3})\s+(.*)$/.exec(raw)
    if (h) return { kind: 'h', level: h[1].length, text: h[2], done: false, index }
    const c = /^- \[( |x)\]\s+(.*)$/.exec(raw)
    if (c) return { kind: 'check', level: 0, text: c[2], done: c[1] === 'x', index }
    return { kind: 'p', level: 0, text: raw, done: false, index }
  })
}

export const headings = (text: string) => parseLines(text).filter((l) => l.kind === 'h')

/** Names inside [[double brackets]], once each, in order. */
export function linksOut(text: string): string[] {
  return [...new Set([...text.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]))]
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length
}

export function checkCounts(text: string): { open: number; done: number } {
  const c = parseLines(text).filter((l) => l.kind === 'check')
  return { open: c.filter((l) => !l.done).length, done: c.filter((l) => l.done).length }
}

export function sizeLabel(chars: number): string {
  return chars < 1024 ? `${chars} B` : `${(chars / 1024).toFixed(1)} KB`
}

/** Character offset where line `index` starts. */
export function lineOffset(text: string, index: number): number {
  return text.split('\n').slice(0, index).reduce((n, l) => n + l.length + 1, 0)
}

export type TreeNode = { name: string; path: string; page: { id: string } | null; children: TreeNode[] }

/** Pages with paths like "workspaces/research/glimpse-log.md" as a nested tree, folders first. */
export function buildTree(pages: { id: string; path: string }[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', page: null, children: [] }
  for (const p of pages) {
    const parts = p.path.split('/')
    let node = root
    parts.forEach((name, i) => {
      const path = parts.slice(0, i + 1).join('/')
      let next = node.children.find((c) => c.path === path)
      if (!next) {
        next = { name, path, page: i === parts.length - 1 ? { id: p.id } : null, children: [] }
        node.children.push(next)
      }
      node = next
    })
  }
  const sort = (n: TreeNode) => {
    n.children.sort((a, b) => Number(!!a.page) - Number(!!b.page) || a.name.localeCompare(b.name))
    n.children.forEach(sort)
  }
  sort(root)
  return root.children
}

export const slugOf = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Academic's weekly agenda file name: week N starts Jan 1 + 7(N - 1). */
export function weekFile(n: number): { title: string; file: string } {
  const start = new Date(2027, 0, 1 + 7 * (n - 1))
  const mon = start.toLocaleString('en-US', { month: 'short' }).toLowerCase()
  return { title: `Week ${n} agenda`, file: `2027-w${n}-${mon}${start.getDate()}-agenda.md` }
}

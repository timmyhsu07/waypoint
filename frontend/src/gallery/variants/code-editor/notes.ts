// Code editor direction: notes as markdown files. The open note's text starts as its blocks written out as
// markdown (seed), is edited in the variant's own state, and is drawn back from that text in Preview (parse).
// The tree comes from the notes' real paths (data.notePaths). Pure, tested in notes.test.ts.

import type { NoteBlock, SampleNote, SampleTodo, WorkspaceId } from '../../sample'

export function seedText(note: SampleNote): string {
  const out = [`# ${note.title}`, '']
  note.blocks.forEach((b, i) => {
    const prev = note.blocks[i - 1]
    if (b.kind === 'h') {
      if (i > 0) out.push('')
      out.push(`## ${b.text}`)
    } else if (b.kind === 'p') {
      if (prev && prev.kind !== 'h') out.push('')
      out.push(b.text)
    } else out.push(`- [${b.done ? 'x' : ' '}] ${b.text}`)
  })
  return out.join('\n')
}

export type MdLine =
  | { kind: 'h1' | 'h2' | 'p'; text: string }
  | { kind: 'check'; text: string; done: boolean }
  | { kind: 'item'; text: string }
  | { kind: 'blank' }

export function parseMd(text: string): MdLine[] {
  return text.split('\n').map((raw): MdLine => {
    const l = raw.trimEnd()
    if (!l.trim()) return { kind: 'blank' }
    if (l.startsWith('## ')) return { kind: 'h2', text: l.slice(3) }
    if (l.startsWith('# ')) return { kind: 'h1', text: l.slice(2) }
    const c = /^\s*[-*] \[( |x|X)\] (.*)$/.exec(l)
    if (c) return { kind: 'check', text: c[2], done: c[1] !== ' ' }
    const it = /^\s*[-*] (.*)$/.exec(l)
    if (it) return { kind: 'item', text: it[1] }
    return { kind: 'p', text: l }
  })
}

/** Flip the checkbox on line `i` (0-based) of the text. */
export function toggleCheck(text: string, i: number): string {
  const lines = text.split('\n')
  const l = lines[i]
  if (l === undefined) return text
  lines[i] = l.replace(/\[( |x|X)\]/, (_, x: string) => (x === ' ' ? '[x]' : '[ ]'))
  return lines.join('\n')
}

/** Split a line into text and [[links]]; `id` is the note the link opens, if there is one. */
export function wikiParts(text: string, notes: SampleNote[]): { t: string; link?: string; id?: string }[] {
  const out: { t: string; link?: string; id?: string }[] = []
  let last = 0
  for (const m of text.matchAll(/\[\[([^\]]+)\]\]/g)) {
    if (m.index > last) out.push({ t: text.slice(last, m.index) })
    const name = m[1].trim()
    const hit = notes.find((n) => n.title.toLowerCase() === name.toLowerCase() || n.id === name.toLowerCase())
    out.push({ t: m[0], link: name, id: hit?.id })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ t: text.slice(last) })
  return out
}

/** Lines whose text differs from the seed, by position (enough for a gutter). */
export function changedLines(seed: string, text: string): ('add' | 'mod' | undefined)[] {
  const a = seed.split('\n')
  return text.split('\n').map((l, i) => (i >= a.length ? 'add' : l !== a[i] ? 'mod' : undefined))
}

// ---- the tree

export type TreeRow = { depth: number; name: string; path: string; folder: boolean; id?: string; last: boolean[]; size: string }

/** The notes as nested folders, folders first then files, by name. Folded folders hide their children. */
export function noteTree(notes: SampleNote[], paths: Record<string, string>, folded: Record<string, boolean> = {}, gone: Record<string, boolean> = {}): TreeRow[] {
  type Node = { name: string; path: string; kids: Map<string, Node>; id?: string; size?: string }
  const root: Node = { name: 'notes', path: '', kids: new Map() }
  const entries = [...notes.filter((n) => !gone[n.id] && !EXTRA.some((p) => p.id === n.id)).map((n) => ({ id: n.id, size: seedText(n).length })), ...EXTRA.filter((p) => !gone[p.id]).map((p) => ({ id: p.id, size: p.size === undefined ? p.title.length + 3 : p.size }))]
  for (const n of entries) {
    const parts = notePath(n.id, paths).split('/')
    let at = root
    parts.forEach((p, i) => {
      const path = parts.slice(0, i + 1).join('/')
      if (!at.kids.has(p)) at.kids.set(p, { name: p, path, kids: new Map() })
      at = at.kids.get(p)!
      if (i === parts.length - 1) {
        at.id = n.id
        at.size = n.size === null ? '' : `${Math.max(0.1, Math.round(n.size / 100) / 10).toFixed(1)}k`
      }
    })
  }
  const rows: TreeRow[] = []
  const walk = (node: Node, depth: number, last: boolean[]) => {
    const kids = [...node.kids.values()].sort((a, b) => Number(!!a.id) - Number(!!b.id) || a.name.localeCompare(b.name))
    kids.forEach((k, i) => {
      const isLast = i === kids.length - 1
      rows.push({ depth, name: k.name, path: k.path, folder: !k.id, id: k.id, last: [...last, isLast], size: k.size ?? '' })
      if (!k.id && !folded[k.path]) walk(k, depth + 1, [...last, isLast])
    })
  }
  walk(root, 0, [])
  return rows
}

/** Pages made in this session (index.tsx registers them each render; the files read the list here). */
type Extra = { id: string; title: string; path: string; size?: number | null }
let EXTRA: Extra[] = []
export function setPages(p: Extra[]) {
  EXTRA = p
}
export const notePath = (id: string, paths: Record<string, string>) => paths[id] ?? EXTRA.find((p) => p.id === id)?.path ?? `${id}.md`
export const noteFile = (id: string, paths: Record<string, string>) => notePath(id, paths).split('/').pop() ?? `${id}.md`

/** The workspace a note belongs to, from its folder (the week page has none). */
export function noteWs(note: SampleNote, paths: Record<string, string>): WorkspaceId | null {
  const m = /^workspaces\/([a-z0-9-]+)\//.exec(notePath(note.id, paths))
  return (m?.[1] as WorkspaceId | undefined) ?? null
}

const STOP = new Set(['with', 'the', 'and', 'for', 'redo'])
const words = (x: string) => new Set((x.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length >= 3 && !STOP.has(w)))

/** To dos a note links to: a checklist line that names the to do (two shared words), or the note's workspace. */
export function linkedTodos<T extends SampleTodo>(note: SampleNote, todos: T[], paths: Record<string, string>): T[] {
  const checks = note.blocks.filter((b): b is Extract<NoteBlock, { kind: 'check' }> => b.kind === 'check').map((b) => words(b.text))
  const ws = noteWs(note, paths)
  return todos.filter((t) => {
    const tw = [...words(t.text)]
    return checks.some((c) => tw.filter((w) => c.has(w)).length >= 2) || ws === t.ws
  })
}

/** This week's to dos: due Monday to Sunday (stale and undated ones are left out). */
const WEEKDAYS = ['Today', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export function weekTodos<T extends SampleTodo>(todos: T[]): T[] {
  return todos.filter((t) => WEEKDAYS.includes(t.when))
}

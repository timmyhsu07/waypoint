// I1, V7-N3: the Notes page list as a nested tree like an editor's explorer: folders first, then pages; a folder
// can be collapsed. `tree` builds the nodes, `flatten` the visible rows for the open state.

import type { NotePage } from '../api'
import { AGENDA_DIR, parseAgenda } from './agenda'

export type TreeNode =
  | { kind: 'folder'; dir: string; label: string; depth: number; children: TreeNode[] }
  | { kind: 'page'; path: string; label: string; depth: number; bytes: number }

export type TreeRow = TreeNode

function name(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/, '')
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** Agendas newest first by year and week number (as text, w9 would sort above w49). */
function weekKey(path: string): number {
  const a = parseAgenda(name(path))
  return a ? a.year * 100 + a.n : -1
}

/** `extraDirs`: folders shown even while empty. Agenda pages show as `<name>.txt`, newest first. */
export function tree(pages: NotePage[], extraDirs: string[] = []): TreeNode[] {
  type Dir = { dirs: Map<string, Dir>; pages: NotePage[] }
  const root: Dir = { dirs: new Map(), pages: [] }
  const dirAt = (parts: string[]): Dir => {
    let d = root
    for (const part of parts) {
      if (!d.dirs.has(part)) d.dirs.set(part, { dirs: new Map(), pages: [] })
      d = d.dirs.get(part)!
    }
    return d
  }
  for (const e of extraDirs) dirAt(e.split('/'))
  for (const p of pages) {
    const parts = p.path.split('/')
    dirAt(parts.slice(0, -1)).pages.push(p)
  }
  const build = (d: Dir, prefix: string, depth: number): TreeNode[] => {
    const out: TreeNode[] = [...d.dirs.keys()].sort(cmp).map((k) => {
      const dir = prefix ? `${prefix}/${k}` : k
      return { kind: 'folder', dir, label: k, depth, children: build(d.dirs.get(k)!, dir, depth + 1) }
    })
    const agenda = prefix === AGENDA_DIR
    const files = [...d.pages].sort((a, b) =>
      agenda ? weekKey(b.path) - weekKey(a.path) || cmp(b.path, a.path) : cmp(a.path, b.path),
    )
    for (const p of files)
      out.push({ kind: 'page', path: p.path, label: agenda ? `${name(p.path)}.txt` : name(p.path), depth, bytes: p.bytes })
    return out
  }
  return build(root, '', 0)
}

/** The rows on screen: a folder in `closed` hides what is inside it. */
export function flatten(nodes: TreeNode[], closed: ReadonlySet<string>): TreeNode[] {
  const out: TreeNode[] = []
  for (const n of nodes) {
    out.push(n)
    if (n.kind === 'folder' && !closed.has(n.dir)) out.push(...flatten(n.children, closed))
  }
  return out
}

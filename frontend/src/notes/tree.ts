// I1: the Notes page list as a tree: pages at the top first, then each folder (`▾ week/`) with its pages.

import type { NotePage } from '../api'

export type TreeRow =
  | { kind: 'folder'; dir: string; label: string }
  | { kind: 'page'; path: string; label: string; depth: 0 | 1; bytes: number }

function name(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/, '')
}

export function tree(pages: NotePage[]): TreeRow[] {
  const byPath = [...pages].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  const rows: TreeRow[] = byPath
    .filter((p) => !p.path.includes('/'))
    .map((p) => ({ kind: 'page', path: p.path, label: name(p.path), depth: 0, bytes: p.bytes }))
  const dirs = new Map<string, NotePage[]>()
  for (const p of byPath) {
    const cut = p.path.lastIndexOf('/')
    if (cut < 0) continue
    const dir = p.path.slice(0, cut)
    dirs.set(dir, [...(dirs.get(dir) ?? []), p])
  }
  for (const dir of [...dirs.keys()].sort()) {
    rows.push({ kind: 'folder', dir, label: `${dir}/` })
    for (const p of dirs.get(dir)!)
      rows.push({ kind: 'page', path: p.path, label: name(p.path), depth: 1, bytes: p.bytes })
  }
  return rows
}

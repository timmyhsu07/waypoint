import { expect, test } from 'vitest'
import { tree } from './tree'

const page = (path: string, bytes = 10) => ({ path, bytes, mtime_ms: 0 })

test('tree groups pages by folder', () => {
  const rows = tree([
    page('week/2026-w49.md'),
    page('inbox.md', 3),
    page('research/glimpse.md'),
    page('week/2026-w48.md'),
  ])
  expect(rows).toEqual([
    { kind: 'page', path: 'inbox.md', label: 'inbox', depth: 0, bytes: 3 },
    { kind: 'folder', dir: 'research', label: 'research/' },
    { kind: 'page', path: 'research/glimpse.md', label: 'glimpse', depth: 1, bytes: 10 },
    { kind: 'folder', dir: 'week', label: 'week/' },
    { kind: 'page', path: 'week/2026-w48.md', label: '2026-w48', depth: 1, bytes: 10 },
    { kind: 'page', path: 'week/2026-w49.md', label: '2026-w49', depth: 1, bytes: 10 },
  ])
  expect(tree([page('a/b/c.md')])).toEqual([
    { kind: 'folder', dir: 'a/b', label: 'a/b/' },
    { kind: 'page', path: 'a/b/c.md', label: 'c', depth: 1, bytes: 10 },
  ])
  expect(tree([])).toEqual([])
})

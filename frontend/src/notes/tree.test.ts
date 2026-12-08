import { expect, test } from 'vitest'
import { AGENDA_DIR } from './agenda'
import { flatten, tree } from './tree'

const page = (path: string, bytes = 10) => ({ path, bytes, mtime_ms: 0 })
const brief = (rows: ReturnType<typeof flatten>) =>
  rows.map((r) => `${r.depth}${r.kind === 'folder' ? 'D' : 'P'} ${r.label}`)

test('tree nests folders first, then pages', () => {
  const rows = flatten(
    tree([page('week/2026-w49.md'), page('inbox.md', 3), page('a/b/c.md'), page('week/2026-w48.md')]),
    new Set(),
  )
  expect(brief(rows)).toEqual([
    '0D a',
    '1D b',
    '2P c',
    '0D week',
    '1P 2026-w48',
    '1P 2026-w49',
    '0P inbox',
  ])
  expect(tree([])).toEqual([])
})

test('a closed folder hides its contents; extra folders show while empty', () => {
  const nodes = tree([page('a/b/c.md')], ['x/y'])
  expect(brief(flatten(nodes, new Set(['a'])))).toEqual(['0D a', '0D x', '1D y'])
  expect(brief(flatten(nodes, new Set(['a/b'])))).toEqual(['0D a', '1D b', '0D x', '1D y'])
})

test('agenda pages show as .txt, newest first', () => {
  const d = 'workspaces/academic/weeks/'
  const rows = flatten(tree([page(`${d}2027-w1-jan1-a.md`), page(`${d}2027-w2-jan8-b.md`)]), new Set())
  expect(brief(rows).slice(3)).toEqual(['3P 2027-w2-jan8-b.txt', '3P 2027-w1-jan1-a.txt'])
})

test('agendas sort newest first by week number, not as text', () => {
  const nodes = flatten(
    tree([page(`${AGENDA_DIR}/2026-w9-feb26-a.md`), page(`${AGENDA_DIR}/2026-w49-dec3-b.md`), page(`${AGENDA_DIR}/2027-w1-jan1-c.md`)]),
    new Set(),
  )
  expect(nodes.filter((n) => n.kind === 'page').map((n) => n.label)).toEqual([
    '2027-w1-jan1-c.txt',
    '2026-w49-dec3-b.txt',
    '2026-w9-feb26-a.txt',
  ])
})

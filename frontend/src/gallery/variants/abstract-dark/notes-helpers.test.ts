import { describe, expect, it } from 'vitest'
import { buildTree, checkCounts, headings, linksOut, parseLines, serialize, sizeLabel, weekFile } from './notes-helpers'

describe('notes helpers', () => {
  it('round-trips blocks through markdown lines', () => {
    const text = serialize([
      { kind: 'h', text: 'Goals' },
      { kind: 'check', text: 'One', done: true },
      { kind: 'p', text: 'See [[Other]]' },
    ])
    expect(text).toBe('## Goals\n- [x] One\nSee [[Other]]')
    expect(parseLines(text).map((l) => l.kind)).toEqual(['h', 'check', 'p'])
    expect(headings(text)[0]).toMatchObject({ text: 'Goals', level: 2 })
    expect(linksOut(text)).toEqual(['Other'])
    expect(checkCounts(text)).toEqual({ open: 0, done: 1 })
  })

  it('nests pages by path with folders first', () => {
    const tree = buildTree([
      { id: 'a', path: 'week/2026-w50.md' },
      { id: 'b', path: 'workspaces/research/glimpse.md' },
      { id: 'c', path: 'top.md' },
    ])
    expect(tree.map((n) => n.name)).toEqual(['week', 'workspaces', 'top.md'])
    expect(tree[1].children[0].children[0].page?.id).toBe('b')
  })

  it('sizes and week file names', () => {
    expect(sizeLabel(900)).toBe('900 B')
    expect(sizeLabel(2048)).toBe('2.0 KB')
    expect(weekFile(1).file).toBe('2027-w1-jan1-agenda.md')
    expect(weekFile(2).file).toBe('2027-w2-jan8-agenda.md')
  })
})

import { describe, expect, it } from 'vitest'
import { NOTES, NOTE_PATHS } from '../../sample'
import { changedLines, noteFile, noteTree, noteWs, parseMd, seedText, toggleCheck, weekTodos, wikiParts } from './notes'

describe('notes', () => {
  const seed = seedText(NOTES[0])

  it('writes a note as markdown and reads it back', () => {
    expect(seed.split('\n').slice(0, 6)).toEqual(['# Week 50', '', 'Finals week. Algorithms on Tuesday, then the OA before Sunday night.', '', '## Goals', '- [ ] Algorithms final, DP review'])
    const md = parseMd(seed)
    expect(md[0]).toEqual({ kind: 'h1', text: 'Week 50' })
    expect(md.filter((l) => l.kind === 'check').length).toBe(4)
    expect(md.find((l) => l.kind === 'check' && l.done)).toMatchObject({ text: 'Course Schedule redo' })
  })

  it('toggles a checkbox and marks the changed lines', () => {
    const t = toggleCheck(seed, 5)
    expect(t.split('\n')[5]).toBe('- [x] Algorithms final, DP review')
    expect(toggleCheck(t, 5)).toBe(seed)
    expect(changedLines(seed, `${t}\nnew line`).filter(Boolean)).toEqual(['mod', 'add'])
  })

  it('finds [[links]] and the note they open', () => {
    expect(wikiParts('see [[GLIMPSE log]] and [[nope]]', NOTES)).toEqual([
      { t: 'see ' }, { t: '[[GLIMPSE log]]', link: 'GLIMPSE log', id: 'glimpse-log' }, { t: ' and ' }, { t: '[[nope]]', link: 'nope', id: undefined },
    ])
  })

  it('builds the tree from the real paths, and folds', () => {
    const rows = noteTree(NOTES, NOTE_PATHS)
    expect(rows.map((r) => r.name)).toEqual(['week', '2026-w50.md', 'workspaces', 'academic', 'algorithms-dp.md', 'internships', '2026-12-13 oa-prep.md', 'realtorch', '2026-12-09 onboarding.md', 'research', 'glimpse-log.md', 'time-series.md'])
    expect(noteTree(NOTES, NOTE_PATHS, { workspaces: true }).map((r) => r.name)).toEqual(['week', '2026-w50.md', 'workspaces'])
    expect(noteFile('week-50', NOTE_PATHS)).toBe('2026-w50.md')
    expect(noteWs(NOTES[1], NOTE_PATHS)).toBe('research')
    expect(noteWs(NOTES[0], NOTE_PATHS)).toBeNull()
  })

  it("this week's to dos leave out stale ones", () => {
    expect(weekTodos([{ when: 'Fri' }, { when: 'Stale 9d' }, { when: 'Today' }] as never[]).length).toBe(2)
  })
})

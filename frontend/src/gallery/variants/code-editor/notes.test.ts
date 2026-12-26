import { describe, expect, it } from 'vitest'
import { NOTES, NOTE_PATHS } from '../../sample'
import { changedLines, noteFile, noteTree, noteWs, parseMd, seedText, toggleCheck, weekTodos, wikiParts } from './notes'

describe('notes', () => {
  const seed = seedText(NOTES[0])

  it('writes a note as markdown and reads it back', () => {
    expect(seed.split('\n').slice(0, 6)).toEqual(['# Week 51', '', 'Finals week. Algorithms on Tuesday, then the OA before Sunday night.', '', '## Goals', '- [ ] Algorithms final, DP review'])
    const md = parseMd(seed)
    expect(md[0]).toEqual({ kind: 'h1', text: 'Week 51' })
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

  it('builds the tree by year, month and week, and folds', () => {
    const o = { view: 'dates' as const, iso: '2026-12-14', workspaces: [{ id: 'research', name: 'Research' }], current: 'week-51' }
    const rows = noteTree(NOTES, NOTE_PATHS, o)
    expect(rows.map((r) => r.name)).toEqual(['2026', 'year page', 'december', 'month page', 'dec 14 – 20', 'week page', 'ablation run', 'dec 7 – 13', 'nov 30 – dec 6', 'november', '2025', 'no date'])
    expect(rows.map((r) => r.last)).toContainEqual([false, false, false, true])
    expect(noteTree(NOTES, NOTE_PATHS, { ...o, shut: { 2026: true } }).map((r) => r.name)).toEqual(['2026', '2025', 'no date'])
    expect(noteTree(NOTES, NOTE_PATHS, { ...o, view: 'workspaces' }).map((r) => r.name)).toContain('glimpse-log.md')
    expect(noteFile('week-51', NOTE_PATHS)).toBe('2026-w51.md')
    expect(noteWs(NOTES[1], NOTE_PATHS)).toBe('research')
    expect(noteWs(NOTES[0], NOTE_PATHS)).toBeNull()
  })

  it("this week's to dos leave out stale ones", () => {
    expect(weekTodos([{ when: 'Fri' }, { when: 'Stale 9d' }, { when: 'Today' }] as never[]).length).toBe(2)
  })
})

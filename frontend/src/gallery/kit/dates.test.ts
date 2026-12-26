import { describe, expect, it } from 'vitest'
import { crumbs, noteRows, spotOf, weekFolder, weekLabel, type TreePage } from './dates'

const page = (path: string, folder = ''): TreePage => ({ id: path, path, folder, title: path.replace(/^.*\//, '').replace('.md', '') })
const WS = [{ id: 'research', name: 'Research' }, { id: 'academic', name: 'Academic' }]
const iso = '2026-12-14'
const names = (pages: TreePage[], more: object = {}) => noteRows(pages, { view: 'dates', iso, workspaces: WS, ...more }).map((r) => `${'  '.repeat(r.depth)}${r.label}`)

describe('notes by date', () => {
  it('reads a date from the path only when there is one', () => {
    expect(spotOf('year/2026.md')).toEqual({ is: 'year', year: 2026 })
    expect(spotOf('month/2026-12.md')).toEqual({ is: 'month', year: 2026, month: 11 })
    expect(spotOf('month/2026-13.md')).toBeNull()
    expect(spotOf('workspaces/research/2026-02-31 no.md')).toBeNull()
    expect(spotOf('workspaces/research/glimpse-log.md')).toBeNull()
  })

  it("puts the app's week page in the week the backend names", () => {
    expect(crumbs('week/2026-w51.md')).toEqual(['2026', 'December', 'Dec 14 – 20'])
    expect(crumbs('week/2026-w01.md')).toEqual(['2026', 'January', 'Dec 29 – Jan 4'])
    expect(weekFolder(new Date(2027, 0, 1, 12))).toMatchObject({ year: 2026, month: 11, n: 53 })
    expect(weekLabel(new Date(2026, 11, 14, 12))).toBe('Dec 14 – 20')
  })

  it('nests year, month, week, newest first, and opens only what holds today', () => {
    const pages = [page('year/2026.md'), page('month/2026-12.md'), page('week/2026-w51.md'), page('workspaces/research/2026-12-15 ablation.md'), page('week/2026-w50.md'), page('week/2026-w46.md'), page('workspaces/research/2025-06-03 start.md'), page('scratch.md')]
    expect(names(pages)).toEqual(['2026', '  Year page', '  December', '    Month page', '    Dec 14 – 20', '      Week page', '      ablation', '    Dec 7 – 13', '  November', '2025', 'No date'])
  })

  it('opens the folders around the open page, unless they were folded by hand', () => {
    const pages = [page('week/2026-w46.md')]
    expect(names(pages, { current: 'week/2026-w46.md' })).toContain('      Week page')
    expect(names(pages, { current: 'week/2026-w46.md', shut: { '2026/11': true } })).toEqual(['2026', '  December', '    Dec 14 – 20', '  November'])
  })

  it('always shows this week, and + makes a page dated in the week it was pressed in', () => {
    const rows = noteRows([page('week/2026-w50.md')], { view: 'dates', iso, workspaces: WS })
    const week = rows.filter((r) => r.kind === 'week')
    expect(week.map((r) => [r.label, r.count])).toEqual([['Dec 14 – 20', 0], ['Dec 7 – 13', 1]])
    expect(week[0].add?.make('Lab sync').path).toBe('week/2026-12-14 lab-sync.md')
    expect(week[1].add?.make('Lab sync').path).toBe('week/2026-12-07 lab-sync.md')
    expect(rows.find((r) => r.kind === 'month')?.add?.make('').path).toBe('month/2026-12.md')
  })

  it('by workspace, leaves dated week pages out and keeps loose pages in', () => {
    const rows = noteRows([page('week/2026-w51.md', 'This week'), page('workspaces/academic/weeks/2026-w50-dec10-finals.md', 'Academic'), page('scratch.md')], { view: 'workspaces', iso, workspaces: WS })
    expect(rows.map((r) => r.label)).toEqual(['Research', 'Academic', 'Weekly agendas', '2026-w50-dec10-finals', 'No workspace', 'scratch'])
    expect(rows[0].add?.make('Lab sync').path).toBe('workspaces/research/2026-12-14 lab-sync.md')
    expect(rows[0].add?.make('Lab sync', false).path).toBe('workspaces/research/lab-sync.md')
    expect(rows[2].add?.make('Winter').path).toMatch(/^workspaces\/academic\/weeks\/2026-w51-dec17-winter\.md$/)
  })
})

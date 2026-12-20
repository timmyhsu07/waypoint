import { expect, test } from 'vitest'
import type { CalEvent, Task } from '../api'
import { freeTime, linksOut, miniMonth, nextMonth, outline, pageStats, prevMonth, relTime, resolveLink, weekLoad } from './sidepanels'

// Thu 2026-12-17
const at = (h: number, m = 0, day = 17) => new Date(2026, 11, day, h, m)
function ev(s: Date, e: Date, extra: Partial<CalEvent> = {}): CalEvent {
  return {
    id: String(s.getTime()), calendar_id: 'c', calendar: 'C', color: '', summary: 'x', location: '',
    start: s.toISOString(), end: e.toISOString(), all_day: false, status: 'confirmed', transparent: false, declined: false, ...extra,
  }
}
function task(due: string | null, minutes: number | null, extra: Partial<Task> = {}): Task {
  return {
    id: 1, title: 't', node_id: null, box: null, due, minutes, importance: 2, status: 'open', link: null,
    created_ms: 0, touched_ms: 0, done_ms: null, score: 0, hot: false, ...extra,
  }
}

test('freeTime merges overlaps and skips all-day, declined, transparent', () => {
  const events = [
    ev(at(10), at(12)), ev(at(11), at(13)),
    ev(at(14), at(15), { declined: true }), ev(at(14), at(15), { transparent: true }),
    ev(at(0), at(0, 0), { all_day: true, start: '2026-12-17', end: '2026-12-18' }),
  ]
  const r = freeTime(at(9), events, [task('2026-12-17', 180), task('2026-12-18', 60), task('2026-12-17', 60, { status: 'done' })])
  expect(r.freeMin).toBe(15 * 60 - 180)
  expect(r.dueMin).toBe(180)
  expect(r.guessed).toBe(false)
  expect(r.text).toBe('12h free · 3h of to dos due')
})

test('freeTime guesses 30 minutes and handles midnight', () => {
  const r = freeTime(at(21, 50), [], [task('2026-12-17', null), task('2026-12-17', 150)])
  expect(r.guessed).toBe(true)
  expect(r.dueMin).toBe(180)
  expect(r.text).toBe('2h 10m free · ~3h of to dos due')
  const late = freeTime(at(23, 59, 17), [ev(at(23, 0), at(23, 59, 18))], [])
  expect(late.freeMin).toBe(0)
  expect(late.text.startsWith('0m free')).toBe(true)
  expect(freeTime(at(20), [ev(at(22), at(26))], []).freeMin).toBe(120)
  expect(freeTime(at(20, 0), [], []).text).toBe('4h free · 0m of to dos due')
})

test('weekLoad bars', () => {
  const rows = weekLoad(at(8), [ev(at(9), at(17)), ev(at(9), at(10), { declined: true })], [
    task('2026-12-17', 90), task('2026-12-19', 20 * 60),
  ])
  expect(rows).toHaveLength(7)
  expect(rows[0].label).toBe('THU')
  expect(rows[0].hours).toBe(9.5)
  expect(rows[0].text).toBe('9.5h')
  expect(rows[0].filled).toBe(7)
  expect(rows[0].bar).toBe('███████▒▒▒▒▒')
  expect(rows[1].bar).toBe('▒'.repeat(12))
  expect(rows[1].text).toBe('0h')
  expect(rows[2].hot).toBe(true)
  expect(rows[2].filled).toBe(11)
  for (const r of rows) {
    expect(r.bar).toHaveLength(12)
    expect(r.bar.endsWith('█')).toBe(false)
  }
  expect(weekLoad(at(8), [ev(at(0), at(12))], [])[0].filled).toBe(9)
  expect(weekLoad(at(8), [ev(at(0), at(23, 59))], [])[0].filled).toBe(11)
})

test('miniMonth grid', () => {
  // June 2026 starts on Monday; five weeks used but always 6 rows
  const june = miniMonth(2026, 5, at(8), [])
  expect(june).toHaveLength(6)
  expect(june[0][0].date).toBe('2026-06-01')
  expect(june[0][0].inMonth).toBe(true)
  // Aug 2026 starts on Saturday: needs 6 rows, first cell is Jul 27
  const aug = miniMonth(2026, 7, at(8), [])
  expect(aug[0][0].date).toBe('2026-07-27')
  expect(aug[0][0].inMonth).toBe(false)
  expect(aug[5][0].inMonth).toBe(true)
  const dec = miniMonth(2026, 11, at(8), [
    ev(at(9), at(19), { id: 'a' }), ev(at(0), at(0), { all_day: true, start: '2026-12-02', end: '2026-12-04' }),
  ])
  const flat = dec.flat()
  const d17 = flat.find((c) => c.date === '2026-12-17')!
  expect(d17.today).toBe(true)
  expect(d17.dot).toBe(true)
  expect(d17.heavy).toBe(true)
  expect(flat.find((c) => c.date === '2026-12-02')!.dot).toBe(true)
  expect(flat.find((c) => c.date === '2026-12-03')!.dot).toBe(true)
  expect(flat.find((c) => c.date === '2026-12-04')!.dot).toBe(false)
  expect(flat.find((c) => c.date === '2026-12-02')!.heavy).toBe(false)
  expect(prevMonth(2027, 0)).toEqual({ year: 2026, month0: 11 })
  expect(nextMonth(2026, 11)).toEqual({ year: 2027, month0: 0 })
  expect(nextMonth(2026, 4)).toEqual({ year: 2026, month0: 5 })
})

test('outline skips fences and trailing hashes', () => {
  const t = '# One #\n```\n# not\n```\ntext\n## Two ##\n#nospace\n~~~\n### no\n~~~\n###### Six'
  expect(outline(t)).toEqual([
    { level: 1, title: 'One', line: 0 },
    { level: 2, title: 'Two', line: 5 },
    { level: 6, title: 'Six', line: 10 },
  ])
})

test('links', () => {
  expect(linksOut('[[a]] [[ b ]] [[a|label]] [[c#head]] [[a]]')).toEqual(['a', 'b', 'c'])
  const paths = ['week/2026-w50.md', 'workspaces/Research.md']
  expect(resolveLink('research', paths)).toBe('workspaces/Research.md')
  expect(resolveLink('Workspaces/research', paths)).toBe('workspaces/Research.md')
  expect(resolveLink('2026-W50', paths)).toBe('week/2026-w50.md')
  expect(resolveLink('nope', paths)).toBeNull()
})

test('pageStats ignores fenced code', () => {
  const t = 'one two\n- [ ] a\n  * [ ] b\n- [x] c\n- [X] d\n```\nfoo bar baz\n- [ ] no\n```\nend'
  expect(pageStats(t)).toEqual({ words: 2 + 4 + 4 + 3 + 3 + 1, open: 2, done: 2 })
})

test('relTime', () => {
  const now = 10_000_000_000
  expect(relTime(now - 20_000, now)).toBe('just now')
  expect(relTime(now - 12 * 60_000, now)).toBe('12m ago')
  expect(relTime(now - 3 * 3_600_000, now)).toBe('3h ago')
  expect(relTime(now - 2 * 86_400_000, now)).toBe('2d ago')
})

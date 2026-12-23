import { expect, test } from 'vitest'
import { weekPage } from './agenda'

const DIR = 'workspaces/academic/weeks'

test('a week page is this week, or the week after the newest one', () => {
  expect(weekPage([], '2026-12-23', 'Limits')).toEqual({ title: 'Week 51, Limits', path: `${DIR}/2026-w51-dec17-limits.md` })
  const first = [{ path: `${DIR}/2026-w51-dec17-limits.md` }]
  expect(weekPage(first, '2026-12-23', 'Series').path).toBe(`${DIR}/2026-w52-dec24-series.md`)
  expect(weekPage([{ path: 'week/2026-w52.md' }], '2026-12-23', 'Series').path).toBe(`${DIR}/2026-w51-dec17-series.md`)
})

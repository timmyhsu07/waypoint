import { expect, test } from 'vitest'
import type { Task } from '../api'
import { pagePath, weekBounds, weekProgress, weekTasks } from './week'

function task(id: number, due: string | null, status: 'open' | 'done' = 'open'): Task {
  return {
    id,
    title: `t${id}`,
    node_id: null,
    box: null,
    due,
    minutes: null,
    importance: 2,
    status,
    link: null,
    created_ms: 0,
    touched_ms: 0,
    done_ms: null,
    score: 0,
    hot: false,
  }
}

test('weekBounds runs Monday to Sunday', () => {
  expect(weekBounds('2026-12-06')).toEqual({ start: '2026-11-30', end: '2026-12-06' })
  expect(weekBounds('2026-11-30')).toEqual({ start: '2026-11-30', end: '2026-12-06' })
  expect(weekBounds('2027-01-01')).toEqual({ start: '2026-12-28', end: '2027-01-03' })
})

test("weekTasks keeps this week's open and done to dos", () => {
  const tasks = [
    task(1, '2026-12-01'),
    task(2, '2026-12-06', 'done'),
    task(3, '2026-11-29'),
    task(4, '2026-12-07'),
    task(5, null),
    task(6, '2026-11-30'),
  ]
  expect(weekTasks(tasks, '2026-11-30', '2026-12-06').map((t) => t.id)).toEqual([6, 1, 2])
})

test('weekProgress counts done', () => {
  const p = weekProgress([task(1, 'x', 'done'), task(2, 'x'), task(3, 'x'), task(4, 'x')])
  expect(p).toEqual({ done: 1, total: 4, bar: '█'.repeat(8) + '░'.repeat(22) })
  expect(weekProgress([])).toEqual({ done: 0, total: 0, bar: '░'.repeat(30) })
})

test('pagePath turns a typed name into a page path', () => {
  expect(pagePath('research/glimpse')).toBe('research/glimpse.md')
  expect(pagePath('  Big Ideas.md ')).toBe('Big Ideas.md')
  expect(pagePath('../x')).toBeNull()
  expect(pagePath('a/b/c/d')).toBeNull()
  expect(pagePath('')).toBeNull()
})

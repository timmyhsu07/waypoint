import { expect, test } from 'vitest'
import { loadedNow, loadFailed, staleText, type Fresh } from './freshness'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

test('a good load has no stale text; a failure after it keeps the load time', () => {
  const good = loadedNow({}, 'mail', 1000)
  expect(staleText(good, 'mail', 1000 + DAY)).toBeNull()
  const bad = loadFailed(good, 'mail')
  expect(bad.mail).toEqual({ at: 1000, failed: true })
  expect(staleText(bad, 'todos', 1000)).toBeNull()
  expect(staleText(loadedNow(bad, 'mail', 2000), 'mail', 2000)).toBeNull()
})

test('unchanged input comes back as the same object', () => {
  const empty: Fresh = {}
  expect(loadFailed(empty, 'week')).toBe(empty)
  const good = loadedNow(empty, 'week', 5)
  expect(loadedNow(good, 'week', 5)).toBe(good)
  const bad = loadFailed(good, 'week')
  expect(loadFailed(bad, 'week')).toBe(bad)
})

test.each([
  [-5, 'Updated just now'],
  [0, 'Updated just now'],
  [MIN - 1, 'Updated just now'],
  [MIN, 'Updated 1 min ago'],
  [8 * MIN, 'Updated 8 min ago'],
  [HOUR - 1, 'Updated 59 min ago'],
  [HOUR, 'Updated 1 h ago'],
  [2 * HOUR, 'Updated 2 h ago'],
  [DAY - 1, 'Updated 23 h ago'],
  [DAY, 'Updated 1 day ago'],
  [2 * DAY - 1, 'Updated 1 day ago'],
  [3 * DAY, 'Updated 3 days ago'],
])('age %i ms reads %s', (age, text) => {
  const f = loadFailed(loadedNow({}, 'notes', 10_000), 'notes')
  expect(staleText(f, 'notes', 10_000 + age)).toBe(text)
})

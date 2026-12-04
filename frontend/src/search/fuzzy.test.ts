import { expect, test } from 'vitest'
import { score } from './fuzzy'

test('word prefix beats substring beats in-order letters', () => {
  expect(score('code', 'Visual Studio Code')).toBe(3)
  expect(score('udio', 'Visual Studio Code')).toBe(2)
  expect(score('vsc', 'Visual Studio Code')).toBe(1)
  expect(score('xyz', 'Visual Studio Code')).toBe(0)
})

test('every token must match', () => {
  expect(score('chr way', 'Google Chrome — Waypoint docs')).toBe(6)
  expect(score('chr zzz', 'Google Chrome — Waypoint docs')).toBe(0)
})

test('case and blank query', () => {
  expect(score('CODE', 'visual studio code')).toBe(3)
  expect(score('  ', 'anything')).toBe(1)
})

test('a later word-start match counts even when an earlier match is mid-word', () => {
  expect(score('port', 'Report — port forwarding')).toBe(3)
})

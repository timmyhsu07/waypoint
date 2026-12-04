import { expect, test } from 'vitest'
import { escape, initialSelection, isComposing, moveSelection } from './keys'

test('empty query starts on the second row', () => {
  expect(initialSelection('', 5)).toBe(1)
  expect(initialSelection('', 1)).toBe(0)
  expect(initialSelection('co', 5)).toBe(0)
})

test('selection clamps at both ends', () => {
  expect(moveSelection(0, -1, 3)).toBe(0)
  expect(moveSelection(2, 1, 3)).toBe(2)
  expect(moveSelection(1, 1, 3)).toBe(2)
  expect(moveSelection(0, 1, 0)).toBe(0)
})

test('Esc clears the query first, then hides', () => {
  expect(escape('chr')).toEqual({ query: '', hide: false })
  expect(escape('')).toEqual({ query: '', hide: true })
})

test('keys during IME composition are ignored', () => {
  expect(isComposing({ isComposing: true })).toBe(true)
  expect(isComposing({ keyCode: 229 })).toBe(true)
  expect(isComposing({ isComposing: false, keyCode: 13 })).toBe(false)
})

import { expect, test } from 'vitest'
import { inField, initialSelection, isComposing, keepSelection, moveSelection } from './keys'

test('blank query starts on the second window row', () => {
  expect(initialSelection('', 6, 9)).toBe(7)
  expect(initialSelection('', 0, 5)).toBe(1)
  expect(initialSelection('', 6, 1)).toBe(0)
  expect(initialSelection('co', 6, 9)).toBe(0)
})

test('keepSelection keeps the same item after a refresh', () => {
  expect(keepSelection('win:4', ['node:1', 'win:3', 'win:4'], 0)).toBe(2)
  expect(keepSelection('win:9', ['node:1', 'win:3'], 1)).toBe(1)
  expect(keepSelection(undefined, ['node:1'], 0)).toBe(0)
})

test('selection clamps at both ends', () => {
  expect(moveSelection(0, -1, 3)).toBe(0)
  expect(moveSelection(2, 1, 3)).toBe(2)
  expect(moveSelection(1, 1, 3)).toBe(2)
  expect(moveSelection(0, 1, 0)).toBe(0)
})

test('keys during IME composition are ignored', () => {
  expect(isComposing({ isComposing: true })).toBe(true)
  expect(isComposing({ keyCode: 229 })).toBe(true)
  expect(isComposing({ isComposing: false, keyCode: 13 })).toBe(false)
})

test('keys typed in a text field belong to the field', () => {
  const key = (target: unknown) => ({ target }) as unknown as KeyboardEvent
  expect(inField(key({ tagName: 'INPUT' }))).toBe(true)
  expect(inField(key({ tagName: 'TEXTAREA' }))).toBe(true)
  expect(inField(key({ tagName: 'DIV', isContentEditable: true }))).toBe(true)
  expect(inField(key({ tagName: 'BUTTON' }))).toBe(false)
  expect(inField(key(null))).toBe(false)
})

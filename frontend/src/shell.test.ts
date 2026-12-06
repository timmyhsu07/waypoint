import { expect, test } from 'vitest'
import { shellMode } from './shell'

test('shellMode: ?shell= says which window hosts the page; anything else is a browser tab', () => {
  expect(shellMode('?shell=switcher')).toBe('switcher')
  expect(shellMode('?shell=app')).toBe('app')
  expect(shellMode('?other=1&shell=app')).toBe('app')
  expect(shellMode('')).toBe('browser')
  expect(shellMode('?shell=evil')).toBe('browser')
})

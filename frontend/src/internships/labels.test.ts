import { expect, test } from 'vitest'
import { sheetHint, storyLine } from './labels'

test('storyLine: checking, the error, no story, or what it found', () => {
  const done = { running: false, last_ms: 1, last_error: null, frames: 12, read: 12, found: 5, new: 3 }
  expect(storyLine({ ...done, last_ms: null, frames: 0, found: 0, new: 0 })).toBe('')
  expect(storyLine({ ...done, running: true })).toBe('Checking…')
  expect(storyLine({ ...done, last_error: 'Not signed in to Instagram in Chrome' })).toBe(
    'Not signed in to Instagram in Chrome',
  )
  expect(storyLine({ ...done, frames: 0, found: 0, new: 0 })).toBe('No story up right now')
  expect(storyLine(done)).toBe('3 new from 12 frames')
  expect(storyLine({ ...done, frames: 5, read: 1, new: 1 })).toBe('1 new from 1 frame')
  expect(storyLine({ ...done, read: 0, found: 0, new: 0 })).toBe('Nothing new since the last check')
})

test('sheetHint: what Add waits for, or null once it can write to the Sheet', () => {
  const ready = { linked: true, gid: 0, connected: true, allowed: true }
  expect(sheetHint(ready)).toBeNull()
  expect(sheetHint({ ...ready, linked: false, gid: null })).toBe('Link your Sheet to add roles to it')
  expect(sheetHint({ ...ready, connected: false, allowed: false })).toBe('Connect Google to add to your Sheet')
  expect(sheetHint({ ...ready, allowed: false })).toBe('Press Connect Google again to allow Sheets')
})

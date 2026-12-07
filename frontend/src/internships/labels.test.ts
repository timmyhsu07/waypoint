import { expect, test } from 'vitest'
import { storyLine } from './labels'

test('storyLine: checking, the error, no story, or what it found', () => {
  const done = { running: false, last_ms: 1, last_error: null, frames: 12, found: 5, new: 3 }
  expect(storyLine({ ...done, last_ms: null, frames: 0, found: 0, new: 0 })).toBe('')
  expect(storyLine({ ...done, running: true })).toBe('Checking…')
  expect(storyLine({ ...done, last_error: 'Not signed in to Instagram in Chrome' })).toBe(
    'Not signed in to Instagram in Chrome',
  )
  expect(storyLine({ ...done, frames: 0, found: 0, new: 0 })).toBe('No story up right now')
  expect(storyLine(done)).toBe('3 new from 12 frames')
  expect(storyLine({ ...done, frames: 1, new: 1 })).toBe('1 new from 1 frame')
})

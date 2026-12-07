// G7: labels for the zero2sudo story check. Pure, so they can be tested without a page.

import type { StoryCheck } from '../api'

/** G7: the line beside Check zero2sudo: Checking…, the error, no story, or "3 new from 12 frames". */
export function storyLine(s: StoryCheck): string {
  if (s.running) return 'Checking…'
  if (s.last_error) return s.last_error
  if (s.last_ms === null) return ''
  if (s.frames === 0) return 'No story up right now'
  return `${s.new} new from ${s.frames} frame${s.frames === 1 ? '' : 's'}`
}

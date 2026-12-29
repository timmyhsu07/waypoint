// G7: labels for the zero2sudo story check, and G2's Sheet. Pure, so they can be tested without a page.

import type { SheetState, StoryCheck } from '../api'

/** G7: the line beside Check zero2sudo: Checking…, the error, no story, nothing new, or "3 new from 12 frames". */
export function storyLine(s: StoryCheck): string {
  if (s.running) return 'Checking…'
  if (s.last_error) return s.last_error
  if (s.last_ms === null) return ''
  if (s.frames === 0) return 'No story up right now'
  if (s.read === 0) return 'Nothing new since the last check'
  return `${s.new} new from ${s.read} frame${s.read === 1 ? '' : 's'}`
}

/** G2: what Add waits for before it can write a role into my Sheet; null once it can. */
export function sheetHint(s: SheetState): string | null {
  if (!s.linked) return 'Link your Sheet to add roles to it'
  if (!s.connected) return 'Connect Google to add to your Sheet'
  if (!s.allowed) return 'Press Connect Google again to allow Sheets'
  return null
}

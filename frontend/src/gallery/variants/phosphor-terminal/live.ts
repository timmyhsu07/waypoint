// What only the live app needs (`d.live`): telling loading from empty, and real links for what the gallery only says.

import type { Group } from '../../../live/actions'
import { loadOf } from '../../kit/hubLive'
import type { Demo } from '../../useDemo'
import type { Reading } from './levels'

/** The line that stands in for data not there yet; null once every group loaded, when an empty list is really empty. */
export function waiting(d: Demo, ...groups: Group[]): string | null {
  const states = groups.map((g) => loadOf(d, g))
  return states.includes('failed') ? 'Could not load this.' : states.includes('loading') ? 'Loading…' : null
}

/** A reading without a number or a judgment until its data is there. */
export function read(d: Demo, r: Reading, ...groups: Group[]): Reading {
  const wait = waiting(d, ...groups)
  return wait ? { ...r, value: wait, word: '', level: 'ok' } : r
}

export const withScheme = (url: string) => (/^(https?|mailto):/i.test(url) ? url : `https://${url}`)
export const hostOf = (url: string) => url.replace(/^https?:\/\//i, '').split('/')[0]
/** A review holds only its title here, so this is LeetCode's search for it. */
export const leetcode = (title: string) => `https://leetcode.com/problemset/?search=${encodeURIComponent(title)}`
export const GOOGLE_CALENDAR = 'https://calendar.google.com/'

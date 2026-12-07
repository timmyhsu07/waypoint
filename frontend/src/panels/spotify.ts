// O14 Now playing (09): the progress bar, times and the panel's meta from what Hammerspoon last pushed.

import type { SpotifyState } from '../api'

/** `█` for the part played, `░` for the rest, `width` cells. */
export function progress(pos: number, dur: number, width = 22): string {
  const n = dur > 0 ? Math.max(0, Math.min(width, Math.round((pos / dur) * width))) : 0
  return '█'.repeat(n) + '░'.repeat(width - n)
}

export function mmss(s: number): string {
  const t = Math.max(0, Math.floor(s))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

/** Where the track is now: the pushed position, plus the time since while playing, never past the end. */
export function positionNow(st: SpotifyState, nowMs: number): number {
  if (st.state === 'unknown') return 0
  const pos = st.position_s ?? 0
  if (st.state !== 'playing') return pos
  const at = pos + Math.max(0, nowMs - st.at_ms) / 1000
  return st.duration_s ? Math.min(at, st.duration_s) : at
}

export function spotifyMeta(st: SpotifyState): string {
  if (st.state === 'unknown') return ''
  if (st.state === 'closed') return st.installed ? 'closed' : 'not found'
  return st.state
}

/**
 * Whether to ask Hammerspoon for a refresh: once each time the backend knows nothing (before the first push, or
 * after a restart forgot it), and again only after a known state came in between.
 */
export function askRefresh(st: SpotifyState, asked: boolean): { refresh: boolean; asked: boolean } {
  if (st.state !== 'unknown') return { refresh: false, asked: false }
  return { refresh: !asked, asked: true }
}

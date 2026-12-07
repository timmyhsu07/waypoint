import { expect, test } from 'vitest'
import type { SpotifyState } from '../api'
import { askRefresh, mmss, positionNow, progress, spotifyMeta } from './spotify'

const AT = Date.parse('2026-12-06T20:00:00')

const track = (state: 'playing' | 'paused', position_s: number): Extract<SpotifyState, { installed: boolean }> => ({
  installed: true,
  state,
  title: 'Song',
  artist: 'Band',
  album: 'Record',
  position_s,
  duration_s: 200,
  at_ms: AT,
})

test('progress fills 22 cells', () => {
  expect(progress(0, 200)).toBe('░'.repeat(22))
  expect(progress(100, 200)).toBe('█'.repeat(11) + '░'.repeat(11))
  expect(progress(200, 200)).toBe('█'.repeat(22))
  expect(progress(300, 200)).toBe('█'.repeat(22))
  expect(progress(5, 0)).toBe('░'.repeat(22))
  expect(progress(1, 4, 4)).toBe('█░░░')
})

test('mmss writes minutes and seconds', () => {
  expect(mmss(0)).toBe('0:00')
  expect(mmss(65.7)).toBe('1:05')
  expect(mmss(3600)).toBe('60:00')
})

test('positionNow ticks while playing and stops at the end', () => {
  expect(positionNow(track('playing', 10), AT + 5_000)).toBe(15)
  expect(positionNow(track('playing', 190), AT + 60_000)).toBe(200)
  expect(positionNow(track('playing', 10), AT - 5_000)).toBe(10)
})

test('positionNow holds while paused', () => {
  expect(positionNow(track('paused', 42), AT + 60_000)).toBe(42)
  expect(positionNow({ state: 'unknown' }, AT)).toBe(0)
})

test('spotifyMeta names each state', () => {
  expect(spotifyMeta(track('playing', 0))).toBe('playing')
  expect(spotifyMeta(track('paused', 0))).toBe('paused')
  expect(spotifyMeta({ ...track('paused', 0), state: 'closed' })).toBe('closed')
  expect(spotifyMeta({ ...track('paused', 0), state: 'closed', installed: false })).toBe('not found')
  expect(spotifyMeta({ state: 'unknown' })).toBe('')
})

test('askRefresh: one refresh each time the state turns unknown, as after a backend restart', () => {
  const unknown: SpotifyState = { state: 'unknown' }
  expect(askRefresh(unknown, false)).toEqual({ refresh: true, asked: true })
  expect(askRefresh(unknown, true)).toEqual({ refresh: false, asked: true })
  expect(askRefresh(track('paused', 10), true)).toEqual({ refresh: false, asked: false })
  expect(askRefresh(unknown, false)).toEqual({ refresh: true, asked: true })
})

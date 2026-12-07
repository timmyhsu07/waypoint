import { expect, test } from 'vitest'
import { buttonLabel, clockText, FOCUS_S, IDLE, leftS, pause, reset, start, tick, timerFrom } from './timer'

const NOW = Date.parse('2026-12-06T20:00:00')
const PSET = { id: 3, title: 'Pset 9' }

test('start runs 25 minutes', () => {
  expect(FOCUS_S).toBe(1500)
  const t = start(IDLE, NOW)
  expect(t).toEqual({ state: 'running', ends_ms: NOW + 1_500_000, left_s: 1500, task: null })
  expect(leftS(t, NOW + 60_000)).toBe(1440)
  expect(leftS(t, NOW + 500)).toBe(1500)
  expect(leftS(t, NOW - 600_000)).toBe(1500)
  expect(buttonLabel(t)).toBe('Pause')
  expect(buttonLabel(IDLE)).toBe('Start')
})

test('pause keeps what is left and resume continues', () => {
  const p = pause(start(IDLE, NOW, PSET), NOW + 60_000)
  expect(p).toEqual({ state: 'paused', ends_ms: null, left_s: 1440, task: PSET })
  expect(leftS(p, NOW + 600_000)).toBe(1440)
  expect(buttonLabel(p)).toBe('Resume')
  const r = start(p, NOW + 600_000)
  expect(r).toEqual({ state: 'running', ends_ms: NOW + 600_000 + 1_440_000, left_s: 1440, task: PSET })
  expect(pause(p, NOW)).toBe(p)
})

test('start with a to do begins a new 25 minutes', () => {
  const running = start(IDLE, NOW)
  expect(start(running, NOW + 5_000)).toBe(running)
  expect(start(running, NOW + 5_000, PSET)).toEqual({
    state: 'running',
    ends_ms: NOW + 5_000 + 1_500_000,
    left_s: 1500,
    task: PSET,
  })
})

test('reset goes back to 25 minutes and keeps the task', () => {
  const t = reset(pause(start(IDLE, NOW, PSET), NOW + 60_000))
  expect(t).toEqual({ state: 'idle', ends_ms: null, left_s: 1500, task: PSET })
  expect(buttonLabel(t)).toBe('Start')
})

test('tick ends a running timer at zero', () => {
  const t = start(IDLE, NOW, PSET)
  expect(tick(t, NOW + 1_499_000)).toBe(t)
  const done = tick(t, NOW + 1_500_000)
  expect(done).toEqual({ state: 'done', ends_ms: null, left_s: 0, task: PSET })
  expect(leftS(done, NOW + 2_000_000)).toBe(0)
  expect(buttonLabel(done)).toBe('Start')
  expect(tick(IDLE, NOW)).toBe(IDLE)
})

test('timerFrom ends a timer that passed while closed', () => {
  const running = start(IDLE, NOW, PSET)
  expect(timerFrom(JSON.parse(JSON.stringify(running)), NOW + 60_000)).toEqual(running)
  expect(timerFrom(running, NOW + 3_600_000)).toEqual({ state: 'done', ends_ms: null, left_s: 0, task: PSET })
  const paused = pause(running, NOW + 60_000)
  expect(timerFrom(paused, NOW + 9_999_999)).toEqual(paused)
})

test('timerFrom rejects garbage', () => {
  for (const v of [
    null,
    'x',
    7,
    {},
    { state: 'boom', ends_ms: null, left_s: 10, task: null },
    { state: 'running', ends_ms: null, left_s: 10, task: null },
    { state: 'paused', ends_ms: null, left_s: -1, task: null },
    { state: 'paused', ends_ms: null, left_s: 1501, task: null },
    { state: 'idle', ends_ms: null, left_s: 1500, task: { id: 'x', title: 'a' } },
    { state: 'idle', ends_ms: null, left_s: 1500, task: { id: 1, title: 'a'.repeat(501) } },
  ]) {
    expect(timerFrom(v, NOW)).toEqual(IDLE)
  }
})

test('clockText pads minutes and seconds', () => {
  expect(clockText(1500)).toBe('25:00')
  expect(clockText(65)).toBe('01:05')
  expect(clockText(0)).toBe('00:00')
})

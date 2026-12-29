import { expect, test } from 'vitest'
import type { Status } from '../api'
import { statusMeta, statusRows } from './status'

const NOW = Date.parse('2026-12-06T20:00:00')
const MIN = 60_000

const healthy: Status = {
  google: { connected: true, last_sync: NOW - 2 * MIN, last_error: null, syncing: false },
  windows: { count: 12, pushed_ms: NOW - 90 * MIN },
  extension: { connected: true },
  model: { ok: true, text: 'Claude Pro' },
}

test('statusRows says how old each sync is', () => {
  expect(statusRows(healthy, NOW)).toEqual([
    { id: 'gmail', label: 'Gmail', val: 'SYNC 2M', down: false },
    { id: 'calendar', label: 'Calendar', val: 'SYNC 2M', down: false },
    { id: 'windows', label: 'Windows', val: '12 · 1H', down: false },
    { id: 'chrome', label: 'Chrome', val: 'CONNECTED', down: false },
    { id: 'model', label: 'Model', val: 'Claude Pro', down: false },
  ])
})

test('statusRows marks a stale, failed or missing sync down', () => {
  const stale = statusRows({ ...healthy, google: { ...healthy.google, last_sync: NOW - 20 * MIN } }, NOW)
  expect(stale[0]).toEqual({ id: 'gmail', label: 'Gmail', val: 'SYNC 20M', down: true })
  const daily = { ...healthy.google, last_sync: NOW - 23 * 60 * MIN }
  expect(statusRows({ ...healthy, google: { ...daily, stale_ms: 26 * 60 * MIN } }, NOW)[0].down).toBe(false)
  expect(statusRows({ ...healthy, google: { ...daily, last_sync: NOW - 27 * 60 * MIN, stale_ms: 26 * 60 * MIN } }, NOW)[0].down).toBe(true)
  expect(statusRows({ ...healthy, google: { ...daily, stale_ms: null } }, NOW)[0].down).toBe(false)
  const failed = statusRows({ ...healthy, google: { ...healthy.google, last_error: 'Sync failed: quota' } }, NOW)
  expect(failed[0]).toEqual({ id: 'gmail', label: 'Gmail', val: 'Sync failed: quota', down: true })
  const out = statusRows({ ...healthy, google: { ...healthy.google, connected: false } }, NOW)
  expect(out[1]).toEqual({ id: 'calendar', label: 'Calendar', val: 'NOT CONNECTED', down: true })
  const now = statusRows({ ...healthy, google: { ...healthy.google, syncing: true } }, NOW)
  expect(now[0].val).toBe('SYNCING')
})

test('statusRows marks windows down only before the first push', () => {
  const rows = statusRows({ ...healthy, windows: { count: 0, pushed_ms: null } }, NOW)
  expect(rows[2]).toEqual({ id: 'windows', label: 'Windows', val: '0 · NO PUSH YET', down: true })
})

test('statusRows marks Chrome and the model down', () => {
  const rows = statusRows(
    { ...healthy, extension: { connected: false }, model: { ok: false, text: 'Claude Pro at its limit until 21:00' } },
    NOW,
  )
  expect(rows.slice(3).map((r) => [r.val, r.down])).toEqual([
    ['OFF', true],
    ['Claude Pro at its limit until 21:00', true],
  ])
})

test('statusMeta counts what is down', () => {
  expect(statusMeta(statusRows(healthy, NOW))).toBe('all ok')
  expect(statusMeta(statusRows({ ...healthy, extension: { connected: false } }, NOW))).toBe('1 down')
})

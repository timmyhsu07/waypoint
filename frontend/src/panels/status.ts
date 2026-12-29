// O6 Status (10): one row each for Gmail, Calendar, the window list, the Chrome extension and the model.

import type { Status } from '../api'

export type StatusId = 'gmail' | 'calendar' | 'windows' | 'chrome' | 'model'
export type StatusRow = { id: StatusId; label: string; val: string; down: boolean }

/** For a backend that doesn't say `stale_ms`: the sync runs every 3 minutes, one older than this has stopped. */
const SYNC_STALE_MS = 15 * 60_000

function age(ms: number, now: number): string {
  const m = Math.max(0, Math.floor((now - ms) / 60_000))
  if (m < 1) return 'NOW'
  if (m < 60) return `${m}M`
  const h = Math.floor(m / 60)
  return h < 48 ? `${h}H` : `${Math.floor(h / 24)}D`
}

function tooOld(g: Status['google'], now: number): boolean {
  const most = g.stale_ms === undefined ? SYNC_STALE_MS : g.stale_ms
  return most !== null && g.last_sync !== null && now - g.last_sync > most
}

function syncRow(id: 'gmail' | 'calendar', label: string, g: Status['google'], now: number): StatusRow {
  if (!g.connected) return { id, label, val: 'NOT CONNECTED', down: true }
  if (g.syncing) return { id, label, val: 'SYNCING', down: false }
  if (g.last_error) return { id, label, val: g.last_error, down: true }
  if (g.last_sync === null) return { id, label, val: 'NEVER SYNCED', down: true }
  return { id, label, val: `SYNC ${age(g.last_sync, now)}`, down: tooOld(g, now) }
}

export function statusRows(s: Status, now: number): StatusRow[] {
  const w = s.windows
  return [
    syncRow('gmail', 'Gmail', s.google, now),
    syncRow('calendar', 'Calendar', s.google, now),
    w.pushed_ms === null
      ? { id: 'windows', label: 'Windows', val: `${w.count} · NO PUSH YET`, down: true }
      : { id: 'windows', label: 'Windows', val: `${w.count} · ${age(w.pushed_ms, now)}`, down: false },
    s.extension.connected
      ? { id: 'chrome', label: 'Chrome', val: 'CONNECTED', down: false }
      : { id: 'chrome', label: 'Chrome', val: 'OFF', down: true },
    { id: 'model', label: 'Model', val: s.model.text, down: !s.model.ok },
  ]
}

export function statusMeta(rows: StatusRow[]): string {
  const down = rows.filter((r) => r.down).length
  return down === 0 ? 'all ok' : `${down} down`
}

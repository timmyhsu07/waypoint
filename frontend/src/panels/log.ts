// O12 Log (11): the run log's last rows as time, a word for the job, and its result or error.

import type { RunLogRow } from '../api'

export type LogRow = { t: string; a: string; m: string; down: boolean }

const SYNCS: Record<string, string> = { sync_gmail: 'GMAIL', sync_calendar: 'CALENDAR' }

function hhmm(iso: string): string {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function logRow(r: RunLogRow): LogRow {
  const t = hhmm(r.ts)
  if (r.job in SYNCS) {
    return { t, a: 'SYNC', m: r.ok ? `${SYNCS[r.job]} · ${r.result ?? 'done'}` : (r.error ?? 'failed'), down: !r.ok }
  }
  const a = r.job.replace(/_/g, ' ').toUpperCase()
  if (!r.ok) return { t, a, m: r.error ?? 'failed', down: true }
  const result = r.result ?? 'done'
  return { t, a, m: r.tokens > 0 ? `${(r.tokens / 1000).toFixed(1)}K tok · ${result}` : result, down: false }
}

export function logRows(runs: RunLogRow[]): LogRow[] {
  return runs.map(logRow)
}

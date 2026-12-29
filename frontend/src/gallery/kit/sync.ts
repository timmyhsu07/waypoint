// Y2 (0.19): what the Sync page shows, for sample and live data alike: six things that come from elsewhere, when each
// came last and when it comes next. Pure; live/toData.ts makes a SyncData from GET /api/sync.

import { clock } from '../../time'
import { emit } from '../../ui'

export type SyncId = 'mail' | 'calendar' | 'prep' | 'sheet' | 'story' | 'windows'
export type SyncRow = {
  id: SyncId
  /** When it last came: "8:00 AM", "Tue"; empty when it never did. */
  when: string
  /** What came of it, or why it failed. */
  said: string
  ok: boolean
  busy: boolean
}
export type Daily = { on: boolean; at: string; started: boolean; from: string }
export type SyncData = {
  /** Empty until it was read. */
  rows: SyncRow[]
  /** Google is signed in; without it mail and calendar can't come. */
  connected: boolean
  sheet: 'linked' | 'none' | 'refused'
  daily: Daily
}

/** `verb` is the row's button. Only the story calls a model. */
export const SOURCES: Record<SyncId, { name: string; about: string; verb: string }> = {
  mail: { name: 'Gmail', about: 'Primary inbox, read only', verb: 'Sync' },
  calendar: { name: 'Google Calendar', about: 'The calendars you show, read only', verb: 'Sync' },
  prep: { name: 'Prep notes', about: 'Problems done in Obsidian', verb: 'Sync' },
  sheet: { name: 'Internships sheet', about: 'Your Google Sheet, on Add only', verb: 'Check' },
  story: { name: 'Internship story', about: 'zero2sudo, read by a model', verb: 'Check' },
  windows: { name: 'Windows and tabs', about: 'From your Mac and Chrome', verb: 'Refresh' },
}
/** What Sync everything asks for: not the story (it calls a model), not the Sheet (nothing in it is shown here), and not
 * the windows, which come by themselves and whose refresh flips through every Space. */
export const EVERYTHING: SyncId[] = ['mail', 'calendar', 'prep']
export const USES = { model: 'One model call', none: 'No tokens' }
export const usesModel = (id: SyncId) => id === 'story'

/** "18:30" as "6:30 PM". */
export const atText = (at: string) => clock(new Date(`2027-01-01T${at}:00`))
/** Every hour of the day, and the saved time when it is between two. */
export const hours = (at: string) => [...new Set([...Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`), at])].sort()
const dayName = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
export const startsText = (d: Daily) => (d.started ? 'Every day' : `${dayName(d.from)}, ${d.from.slice(0, 4)}`)

export function nextText(id: SyncId, d: Daily, now: number): string {
  if (id === 'sheet') return 'Only when you add one'
  if (id === 'story') return 'Only when you press Check'
  if (id === 'windows') return 'Always live'
  if (!d.started && id !== 'prep') return `Every 3 minutes until ${dayName(d.from)}`
  if (!d.on) return 'Only when you press Sync'
  if (!d.started) return `${dayName(d.from)}, ${atText(d.at)}`
  const n = new Date(now)
  const ahead = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}` < d.at
  return `${ahead ? 'Today' : 'Tomorrow'}, ${atText(d.at)}`
}

/** The row's own line: "8:00 AM, 3 threads changed". */
export function lastText(r: SyncRow): string {
  if (r.busy) return r.id === 'story' ? 'Checking' : 'Syncing'
  // With no time nothing was tried: it is missing something ("Not linked"), which is no failed sync.
  if (!r.ok) return r.when ? ['Failed', r.when, r.said].filter(Boolean).join(', ') : r.said
  return r.when && r.said ? `${r.when}, ${r.said}` : r.said || syncedText(r)
}

/** For the page whose data it is: "Synced 8:00 AM". */
export function syncedText(r: SyncRow | undefined): string {
  if (!r) return ''
  if (r.busy) return lastText(r)
  if (!r.ok) return r.when ? `Last sync failed, ${r.when}` : r.said
  const verb = r.id === 'story' ? 'Checked' : 'Synced'
  return r.when ? `${verb} ${r.when}` : `Not ${verb.toLowerCase()} yet`
}

/** Opens the Sync page over the page; every design's bar listens (nav/model.ts). */
export const openSync = () => emit({ type: 'settings', open: true, sync: true })

/** The sample's sync: it is done at once. */
export function syncedNow(s: SyncData, ids: SyncId[], when: string): SyncData {
  return { ...s, rows: s.rows.map((r) => (ids.includes(r.id) ? { ...r, when, ok: true, said: r.id === 'story' ? 'nothing new' : 'no change' } : r)) }
}

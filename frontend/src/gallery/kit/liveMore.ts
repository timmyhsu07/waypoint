// Build 0.12: hooks on the live store in live/hubMore.ts, for all four designs. In the gallery `d.hub` is not there:
// every hook then returns null, asks for nothing, and the design shows its sample.

import { useEffect, useSyncExternalStore } from 'react'
import type { Group } from '../../live/actions'
import { staleText } from '../../live/freshness'
import type { MoreSnapshot, ProblemNote, ThreadView } from '../../live/hubMore'
import type { Demo } from '../useDemo'
import { count } from './rules'

const never = () => () => {}
const none = () => null

export function useMore(d: Demo): MoreSnapshot | null {
  const more = d.hub?.more
  return useSyncExternalStore<MoreSnapshot | null>(more?.subscribe ?? never, more?.get ?? none)
}

/** The picked thread with its messages, read when `on` (its page shows) and again when a sync brought a newer one. */
export function useThread(d: Demo, on = true): ThreadView | null {
  const more = d.hub?.more
  const { mailId, data } = d.state
  const row = data.mail.find((m) => m.id === mailId)
  const id = row?.id ?? ''
  const sent = data.mailSent[id]?.date
  useEffect(() => {
    if (more && on && id) void more.openThread(id)
  }, [more, on, id, sent])
  const snap = useMore(d)
  return snap && id ? (snap.threads[id] ?? { state: 'loading', messages: [] }) : null
}

/** A problem's Obsidian note, read only; null while none is asked for. */
export function useProblemNote(d: Demo, slug: string | null | undefined): ProblemNote | null {
  const more = d.hub?.more
  useEffect(() => {
    if (more && slug) void more.openProblemNote(slug)
  }, [more, slug])
  const snap = useMore(d)
  return snap && slug ? (snap.problemNotes[slug] ?? { state: 'loading', note: null }) : null
}

/** When a page was last committed (epoch ms), read again when the file changes; null when not known. */
export function useCommitTime(d: Demo, path: string, edited: string): number | null {
  const more = d.hub?.more
  useEffect(() => {
    if (more && path) void more.readCommit(path)
  }, [more, path, edited])
  return useMore(d)?.commits[path] ?? null
}

/** The internship Sheet's state, read when `on`; null in the gallery and until it was read. */
export function useSheet(d: Demo, on = true): MoreSnapshot['sheet'] {
  const more = d.hub?.more
  useEffect(() => {
    if (more && on) void more.readSheet()
  }, [more, on])
  return useMore(d)?.sheet ?? null
}

/** Where the Obsidian notes are; null in the gallery and until it was read. */
export function useVault(d: Demo): MoreSnapshot['vault'] {
  const more = d.hub?.more
  useEffect(() => {
    if (more) void more.readVault()
  }, [more])
  return useMore(d)?.vault ?? null
}

/** "2 messages, 1 attachment", from the thread itself; null until it was read. */
export function threadCounts(t: ThreadView | null): string | null {
  if (t?.state !== 'ready') return null
  const files = t.messages.reduce((n, m) => n + m.attachments.length, 0)
  return `${count(t.messages.length, 'message')}, ${files ? count(files, 'attachment') : 'no attachments'}`
}

/** "Updated 8 min ago" and a Retry, when a group's last reload failed and what shows is older; else null. */
export function staleOf(d: Demo, group: Group): { text: string; retry: () => void } | null {
  const text = d.fresh ? staleText(d.fresh, group, d.state.data.now) : null
  return text ? { text, retry: () => void d.reload?.([group]) } : null
}

/** "today", "yesterday", "12 days ago". */
export function daysAgo(ms: number, now: number): string {
  const at = (t: number) => new Date(t).setHours(12, 0, 0, 0)
  const n = Math.max(0, Math.round((at(now) - at(ms)) / 864e5))
  return n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`
}

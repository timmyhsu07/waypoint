// C1, O2: how the Inbox names triage labels and who set them, and which rows each filter shows.

import type { MailThread, Triage } from '../api'

export type InboxFilter = 'reply' | 'fyi' | 'unread' | 'all'

export const FILTERS: [InboxFilter, string][] = [
  ['reply', 'Needs reply'],
  ['fyi', 'FYI'],
  ['unread', 'Unread'],
  ['all', 'All'],
]

/** Needs reply also holds new mail waiting for triage, so nothing waits unseen while the model is down. */
export function inFilter(t: MailThread, f: InboxFilter): boolean {
  if (f === 'reply') return t.triage === 'reply' || t.triage === 'new'
  if (f === 'fyi') return t.triage === 'fyi'
  if (f === 'unread') return t.unread
  return true
}

const LABEL: Record<Triage, string> = { reply: 'Needs reply', fyi: 'FYI', ignore: 'Ignore', new: 'New' }

export function triageText(t: Triage | null): string {
  return t === null ? '' : LABEL[t]
}

const BY: Record<string, string> = {
  me: 'by you',
  rule: 'by your rule for this sender',
  replied: 'you replied last',
  gmail: "Gmail's Promotions or Social",
  noreply: 'no-reply sender',
  model: 'by the model',
}

export function byText(by: string | null): string {
  return by === null ? '' : (BY[by] ?? '')
}

const EMPTY: Record<InboxFilter, string> = {
  reply: 'No mail needs a reply',
  fyi: 'No FYI mail',
  unread: 'No unread mail',
  all: 'No mail in the inbox',
}

export function emptyText(f: InboxFilter): string {
  return EMPTY[f]
}

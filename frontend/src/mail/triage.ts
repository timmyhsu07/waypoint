// DEC5: the Inbox's two tabs and which rows each shows. Triage labels are not shown in the Inbox.

import type { MailThread } from '../api'

export type InboxTab = 'all' | 'priority'

export const TABS: [InboxTab, string][] = [
  ['all', 'ALL'],
  ['priority', 'NEEDS REPLY / PRIORITY'],
]

/** ALL is every Primary thread; the second tab holds the flagged ones. */
export function inTab(t: MailThread, tab: InboxTab): boolean {
  return tab === 'all' ? true : t.priority === true
}

export function tabCount(threads: MailThread[], tab: InboxTab): number {
  return threads.filter((t) => inTab(t, tab)).length
}

const EMPTY: Record<InboxTab, string> = {
  all: 'No mail in the inbox',
  priority: 'Nothing flagged',
}

export function emptyText(tab: InboxTab): string {
  return EMPTY[tab]
}

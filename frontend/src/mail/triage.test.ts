import { expect, test } from 'vitest'
import type { MailThread } from '../api'
import { emptyText, inTab, tabCount, type InboxTab } from './triage'

const t = (over: Partial<MailThread>): MailThread => ({
  thread_id: 't',
  subject: 's',
  from_name: 'Ada',
  from_addr: 'ada@example.com',
  date_ms: 1,
  snippet: '',
  unread: false,
  count: 1,
  triage: null,
  triage_by: null,
  ...over,
})

test('ALL holds every thread; the second tab holds the flagged ones', () => {
  const rows = [
    t({ thread_id: 'a', priority: true }),
    t({ thread_id: 'b', triage: 'reply' }),
    t({ thread_id: 'c', priority: false }),
    t({ thread_id: 'd', priority: true, unread: true }),
  ]
  const ids = (tab: InboxTab) => rows.filter((r) => inTab(r, tab)).map((r) => r.thread_id)
  expect(ids('all')).toEqual(['a', 'b', 'c', 'd'])
  expect(ids('priority')).toEqual(['a', 'd'])
  expect(tabCount(rows, 'all')).toBe(4)
  expect(tabCount(rows, 'priority')).toBe(2)
})

test('empty text for each tab', () => {
  expect((['all', 'priority'] as InboxTab[]).map(emptyText)).toEqual(['No mail in the inbox', 'Nothing flagged'])
})

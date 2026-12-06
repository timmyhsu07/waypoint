import { expect, test } from 'vitest'
import type { MailThread } from '../api'
import { byText, emptyText, inFilter, triageText, type InboxFilter } from './triage'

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

test('Needs reply holds reply and new mail; FYI, Unread and All', () => {
  const rows = [
    t({ thread_id: 'r', triage: 'reply' }),
    t({ thread_id: 'n', triage: 'new' }),
    t({ thread_id: 'f', triage: 'fyi', unread: true }),
    t({ thread_id: 'i', triage: 'ignore' }),
    t({ thread_id: 'x' }),
  ]
  const ids = (f: InboxFilter) => rows.filter((r) => inFilter(r, f)).map((r) => r.thread_id)
  expect(ids('reply')).toEqual(['r', 'n'])
  expect(ids('fyi')).toEqual(['f'])
  expect(ids('unread')).toEqual(['f'])
  expect(ids('all')).toEqual(['r', 'n', 'f', 'i', 'x'])
})

test('labels and who set them read as words', () => {
  expect(['reply', 'fyi', 'ignore', 'new', null].map((x) => triageText(x as MailThread['triage']))).toEqual([
    'Needs reply',
    'FYI',
    'Ignore',
    'New',
    '',
  ])
  expect(['me', 'rule', 'replied', 'gmail', 'noreply', 'model', null].map((x) => byText(x))).toEqual([
    'by you',
    'by your rule for this sender',
    'you replied last',
    "Gmail's Promotions or Social",
    'no-reply sender',
    'by the model',
    '',
  ])
  expect((['reply', 'fyi', 'unread', 'all'] as InboxFilter[]).map(emptyText)).toEqual([
    'No mail needs a reply',
    'No FYI mail',
    'No unread mail',
    'No mail in the inbox',
  ])
})

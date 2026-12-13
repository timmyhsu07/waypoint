import { expect, test } from 'vitest'
import type { MailThread } from '../api'
import { mailProvider } from './mail'

const thread = (id: string, subject: string, from: string, over: Partial<MailThread> = {}): MailThread => ({
  thread_id: id,
  subject,
  from_name: from,
  from_addr: `${from.toLowerCase()}@example.com`,
  date_ms: 1_000,
  snippet: '',
  unread: false,
  count: 1,
  triage: null,
  triage_by: null,
  ...over,
})

async function provider(threads: MailThread[], read: string[] = [], originals: string[] = []) {
  const p = mailProvider({
    fetchMail: async () => threads,
    act: { read: (id) => read.push(id), original: async (id) => void originals.push(id) },
  })
  await p.refresh()
  return p
}

test('mail rows show only at the root with a query', async () => {
  const p = await provider([thread('t1', 'Lab sync notes', 'Ada'), thread('t2', 'OA due', 'Recruiting')])
  expect(p.search('', null)).toEqual([])
  expect(p.search('lab', { node: 1 })).toEqual([])
  expect(p.search('lab', null).map((r) => [r.kind, r.code, r.title, r.sub])).toEqual([
    ['mail', 'MAIL', 'Lab sync notes', 'Ada'],
  ])
  expect(p.search('recruit', null).map((r) => r.title)).toEqual(['OA due']) // the sender matches too
  expect(p.label).toBe('MAIL')
})

test('at most 20 mail rows, best match then newest first', async () => {
  const many = Array.from({ length: 30 }, (_, i) => thread(`t${i}`, `Report ${i}`, 'Ada', { date_ms: i }))
  const p = await provider(many)
  const rows = p.search('report', null)
  expect(rows).toHaveLength(20)
  expect(rows[0].title).toBe('Report 29')
})

test('Read opens the Inbox on that thread', async () => {
  const read: string[] = []
  const p = await provider([thread('t1', 'Lab sync notes', 'Ada')], read)
  const [row] = p.search('lab', null)
  const [r] = p.actions(row)
  expect([r.id, r.label, r.key]).toEqual(['read', 'Read', '↵'])
  await r.run()
  expect(read).toEqual(['t1'])
})

test('Original shows the thread in Gmail', async () => {
  const originals: string[] = []
  const p = await provider([thread('t1', 'Lab sync notes', 'Ada')], [], originals)
  const [row] = p.search('lab', null)
  const [, o] = p.actions(row)
  expect([o.id, o.label, o.key]).toEqual(['original', 'Original', 'O'])
  await o.run()
  expect(originals).toEqual(['t1'])
})

test('unread mail is tagged UNREAD; triage labels give no tag (triage is off)', async () => {
  const p = await provider([
    thread('t1', 'Lab sync agenda', 'Ada', { unread: true, triage: 'reply' }),
    thread('t2', 'Lab sync notes', 'Bob', { unread: true, triage: 'fyi' }),
  ])
  expect(Object.fromEntries(p.search('lab', null).map((r) => [r.key, r.tag]))).toEqual({
    'mail:t1': 'UNREAD',
    'mail:t2': 'UNREAD',
  })
})

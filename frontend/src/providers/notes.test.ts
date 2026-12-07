import { expect, test } from 'vitest'
import type { NotePage } from '../api'
import { notesProvider } from './notes'

const page = (path: string, mtime_ms = 0): NotePage => ({ path, bytes: 10, mtime_ms })

async function provider(pages: NotePage[], opened: string[] = []) {
  const p = notesProvider({ fetchPages: async () => pages, open: (path) => opened.push(path) })
  await p.refresh()
  return p
}

test('note rows: the newest pages for nothing typed, else matching names', async () => {
  const p = await provider([page('research/glimpse.md', 1), page('week/2026-w50.md', 3), page('boxes/Research.md', 2)])
  expect(p.search('', null).map((r) => r.title)).toEqual(['week/2026-w50', 'boxes/Research', 'research/glimpse'])
  expect(p.search('glim', null).map((r) => [r.code, r.title])).toEqual([['NOTE', 'research/glimpse']])
  expect(p.search('research', null).map((r) => r.title)).toEqual(['boxes/Research', 'research/glimpse'])
  expect(p.search('x', { node: 1 })).toEqual([])
})

test('Enter opens the page in Notes', async () => {
  const opened: string[] = []
  const p = await provider([page('research/glimpse.md')], opened)
  const [open] = p.actions(p.search('glim', null)[0])
  expect([open.id, open.label, open.key]).toEqual(['open-note', 'Open in Notes', '↵'])
  await open.run()
  expect(opened).toEqual(['research/glimpse.md'])
})

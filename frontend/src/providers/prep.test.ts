import { expect, test } from 'vitest'
import type { DueReview, Prep } from '../api'
import { prepProvider } from './prep'

const due = (slug: string, title: string, over: Partial<DueReview> = {}): DueReview => ({
  slug,
  title,
  difficulty: 'Medium',
  url: `https://leetcode.com/problems/${slug}/`,
  step: 1,
  due_date: '2026-12-06',
  ...over,
})

const PREP: Prep = {
  due: [
    due('number-of-islands', 'Number of Islands'),
    due('merge-intervals', 'Merge Intervals', { due_date: '2026-12-04' }),
  ],
  more: 0,
  recent: [],
  coverage: [],
  week: { week: '2026-W49', minutes: 0, target: [720, 900] },
}

async function provider() {
  const opened: string[] = []
  const logged: string[] = []
  const p = prepProvider({
    fetchPrep: async () => PREP,
    openUrl: (u) => opened.push(u),
    goPrep: (prefill) => logged.push(prefill),
    today: () => '2026-12-06',
  })
  await p.refresh()
  return { p, opened, logged }
}

test('nothing without lc', async () => {
  const { p } = await provider()
  expect(p.search('', null)).toEqual([])
  expect(p.search('islands', null)).toEqual([])
  expect(p.search('lcx', null)).toEqual([])
  expect(p.search('lc', { node: 1 })).toEqual([])
  expect(p.leads?.('islands')).toBe(false)
})

test('lc lists what is due', async () => {
  const { p, opened, logged } = await provider()
  const rows = p.search('lc', null)
  expect(rows.map((r) => [r.kind, r.code, r.title, r.sub])).toEqual([
    ['prep', 'REVIEW', 'Number of Islands', 'STEP 2 · 3D · DUE'],
    ['prep', 'REVIEW', 'Merge Intervals', 'STEP 2 · 3D · 2D LATE'],
  ])
  const [open, log] = p.actions(rows[0])
  expect([open.key, open.label, log.key, log.label]).toEqual(['↵', 'Open', 'L', 'Log'])
  await open.run()
  await log.run()
  expect(opened).toEqual(['https://leetcode.com/problems/number-of-islands/'])
  expect(logged).toEqual(['number-of-islands'])
  expect(p.leads?.('LC ')).toBe(true)
})

test('lc with a URL offers to log it', async () => {
  const { p, logged } = await provider()
  const rows = p.search('lc https://leetcode.com/problems/merge-intervals/description/', null)
  expect(rows.map((r) => [r.code, r.title])).toEqual([
    ['LOG', 'Log an attempt: merge-intervals'],
    ['REVIEW', 'Merge Intervals'],
  ])
  await p.actions(rows[0])[0].run()
  expect(logged).toEqual(['merge-intervals'])
  expect(p.search('lc two-sum', null).map((r) => r.title)).toEqual(['Log an attempt: two-sum'])
  expect(p.search('lc islands', null).map((r) => r.title)).toEqual(['Log an attempt: islands', 'Number of Islands'])
  expect(p.search('lc not a slug', null).map((r) => r.title)).toEqual([])
})

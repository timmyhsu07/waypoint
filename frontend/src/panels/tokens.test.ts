import { expect, test } from 'vitest'
import type { UsageDay } from '../api'
import { capLine, colWidth, dayLine, jobBars, jobId, jobName, tokenChart } from './tokens'

const day = (date: string, tokens: number, jobs: Record<string, number> = {}, api_usd = 0): UsageDay => ({
  date,
  tokens,
  api_usd,
  jobs,
})

test('tokenChart scales to the busiest day', () => {
  const c = tokenChart([day('2026-12-05', 0), day('2026-12-06', 4000), day('2026-12-07', 2500)])
  expect(c.top).toBe(4000)
  expect(c.cols[1].cells).toEqual(['█', '█', '█', '█', '█', '█'])
  expect(c.cols[0].cells).toEqual([' ', ' ', ' ', ' ', ' ', ' '])
  // 2500 / 4000 of 48 eighths is 30: three full rows, then 6 of 8 in the fourth from the bottom.
  expect(c.cols[2].cells).toEqual([' ', ' ', '▆', '█', '█', '█'])
  expect(c.cols[1].aria).toBe('SUN 12.06, 4.0K tokens')
})

test('tokenChart rounds the top up to a whole K and never divides by zero', () => {
  expect(tokenChart([day('2026-12-06', 1234)]).top).toBe(2000)
  expect(tokenChart([day('2026-12-06', 0)]).top).toBe(1000)
})

test('columns fit the 250 px chart at every range', () => {
  // IBM Plex Mono at 12 px is 7.2 px a character; each column is its width plus a gap but at 30 days.
  expect([colWidth(7), colWidth(14), colWidth(30)]).toEqual([3, 1, 1])
  for (const n of [7, 14, 30]) expect(n * (colWidth(n) + (n >= 30 ? 0 : 1)) * 7.2).toBeLessThanOrEqual(250)
})

test('dayLine says Pro or API', () => {
  expect(dayLine(day('2026-12-06', 4200))).toBe('SUN 12.06 · 4.2K tokens · Pro $0.00')
  expect(dayLine(day('2026-12-06', 300, {}, 0.0123))).toBe('SUN 12.06 · 0.3K tokens · API $0.012')
})

test("jobBars: each job's share of the range, biggest first, in plain words", () => {
  const bars = jobBars([
    day('2026-12-05', 1200, { triage: 1200 }),
    day('2026-12-06', 800, { triage: 500, draft_reply: 300 }),
  ])
  expect(bars).toEqual([
    { name: 'Mail triage', bar: '████████████░░', v: '1.7K', pct: '85%' },
    { name: 'Reply drafts', bar: '██░░░░░░░░░░░░', v: '0.3K', pct: '15%' },
  ])
})

test('jobName says what each job is', () => {
  expect(['triage', 'story_internships', 'test', 'some_new_job'].map(jobName)).toEqual([
    'Mail triage',
    'Story check',
    'Account tests',
    'some new job',
  ])
})

test('capLine spells out the daily cap and the busiest day', () => {
  const days = [day('2026-12-05', 30_000, {}, 0.01), day('2026-12-06', 6_000, {}, 0.002)]
  expect(capLine(days, 300_000)).toBe('Daily cap 300K · busiest day 10% of it · API $0.012')
})

test('a job is found again by its name', () => {
  const ids = ['triage', 'parse_event', 'story_internships', 'test', 'some_new_job']
  expect(ids.map(jobName).map(jobId)).toEqual(ids)
})

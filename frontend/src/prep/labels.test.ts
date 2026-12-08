import { expect, test } from 'vitest'
import {
  clockText,
  coverageBar,
  hoursBar,
  hoursLine,
  parsePatterns,
  reviewLabel,
  slugFrom,
  verdictCode,
} from './labels'

test('neetcode URLs count and other sites do not', () => {
  expect(slugFrom('https://neetcode.io/problems/two-integer-sum')).toBe('two-integer-sum')
  expect(slugFrom('https://www.neetcode.io/problems/3sum/question?list=neetcode150')).toBe('3sum')
  expect(slugFrom('https://neetcode.com/problems/two-sum')).toBeNull()
  expect(slugFrom('https://example.com/problems/two-sum')).toBeNull()
})

test('a slug comes from a bare slug or any problem URL', () => {
  expect(slugFrom('two-sum')).toBe('two-sum')
  expect(slugFrom('  Two-Sum ')).toBe('two-sum')
  expect(slugFrom('https://leetcode.com/problems/two-sum/description/?envType=daily')).toBe('two-sum')
  expect(slugFrom('leetcode.com/problems/lru-cache')).toBe('lru-cache')
  expect(slugFrom('https://www.leetcode.com/problems/3sum/#x')).toBe('3sum')
  for (const bad of ['', 'two sum', 'https://example.com/problems/two-sum/', '../etc', '-x', 'a'.repeat(200)]) {
    expect(slugFrom(bad)).toBeNull()
  }
})

test('the hours bar fills to 15 h with the 12 h mark', () => {
  const t: [number, number] = [720, 900]
  expect(hoursBar(0, t)).toBe('░'.repeat(24) + '│' + '░'.repeat(6))
  expect(hoursBar(12 * 60, t)).toBe('█'.repeat(24) + '│' + '░'.repeat(6))
  expect(hoursBar(16 * 60, t)).toBe('█'.repeat(24) + '│' + '█'.repeat(6))
  expect(hoursBar(45, t)).toBe('█' + '░'.repeat(23) + '│' + '░'.repeat(6))
})

test('the hours line says how far from 12 h', () => {
  expect(hoursLine(570, [720, 900])).toEqual({
    hours: '9.5',
    rest: 'of 12 h · 2.5 h to go',
  })
  expect(hoursLine(780, [720, 900])).toEqual({
    hours: '13.0',
    rest: 'of 12 h · on target',
  })
  expect(hoursLine(960, [720, 900])).toEqual({
    hours: '16.0',
    rest: 'of 12 h · past 15 h',
  })
})

test('a review says its step, its gap and when it is due', () => {
  expect(reviewLabel(2, '2026-12-06', '2026-12-06')).toBe('STEP 3 · 7D · DUE')
  expect(reviewLabel(0, '2026-12-04', '2026-12-06')).toBe('STEP 1 · 1D · 2D LATE')
  expect(reviewLabel(5, '2027-02-04', '2026-12-06')).toBe('CHECK · 60D · IN 60D')
})

test('patterns are typed as a comma list of known names', () => {
  const known = ['two pointers', 'greedy', 'DP 2D']
  expect(parsePatterns('Greedy, dp 2d', known)).toEqual({
    ok: true,
    patterns: ['greedy', 'DP 2D'],
  })
  expect(parsePatterns('  ', known)).toEqual({ ok: true, patterns: null })
  expect(parsePatterns('greedy, vibes', known)).toEqual({
    ok: false,
    error: 'Unknown pattern: vibes',
  })
})

test('verdicts get short codes for the log', () => {
  expect(verdictCode('Accepted')).toBe('AC')
  expect(verdictCode('Wrong Answer')).toBe('WA')
  expect(verdictCode('Time Limit Exceeded')).toBe('TLE')
  expect(verdictCode('Something New')).toBe('SOMETHING NEW')
})

test('coverage bars count solved problems up to 8', () => {
  expect(coverageBar(0)).toBe('········')
  expect(coverageBar(3)).toBe('■■■·····')
  expect(coverageBar(12)).toBe('■■■■■■■■')
})

test('the timer reads h:mm:ss', () => {
  expect(clockText(0)).toBe('0:00:00')
  expect(clockText(65_000)).toBe('0:01:05')
  expect(clockText(3_725_000)).toBe('1:02:05')
  expect(clockText(-5)).toBe('0:00:00')
})

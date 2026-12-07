import { expect, test } from 'vitest'
import { boxCode, dueLabel, dueText, leftLabel, taskMeta } from './labels'

const TODAY = '2026-12-05' // a Saturday

test('task meta: box code and length; the due date reads on the title line (D1)', () => {
  expect(taskMeta({ box: 'Research', minutes: 90, due: '2026-12-11' }, TODAY)).toBe('RES · 90M')
  expect(taskMeta({ box: null, minutes: null, due: '2026-12-05' }, TODAY)).toBe('')
  expect(taskMeta({ box: null, minutes: null, due: null }, TODAY)).toBe('')
  expect(boxCode('Parking lot')).toBe('PAR')
  expect(boxCode('AI')).toBe('AI')
})

test('due labels', () => {
  expect(dueLabel('2026-12-05', TODAY)).toBe('TODAY')
  expect(dueLabel('2026-12-06', TODAY)).toBe('TMRW')
  expect(dueLabel('2026-12-11', TODAY)).toBe('FRI')
  expect(dueLabel('2026-12-15', TODAY)).toBe('12.15')
  expect(dueLabel('2026-12-03', TODAY)).toBe('2 D LATE')
})

test('days left', () => {
  expect(leftLabel('2026-12-05', TODAY)).toBe('TODAY')
  expect(leftLabel('2026-12-06', TODAY)).toBe('1 D')
  expect(leftLabel('2026-12-11', TODAY)).toBe('6 D')
  expect(leftLabel('2026-12-04', TODAY)).toBe('1 D LATE')
})

test('dueText reads "Due Fri 12.11"', () => {
  expect(dueText('2026-12-11')).toBe('Due Fri 12.11')
  expect(dueText('2027-01-04')).toBe('Due Mon 01.04')
})

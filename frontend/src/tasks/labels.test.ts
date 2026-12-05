import { expect, test } from 'vitest'
import { boxCode, dueLabel, leftLabel, taskMeta } from './labels'

const TODAY = '2026-12-05' // a Saturday

test('task meta: box code, length, due', () => {
  expect(taskMeta({ box: 'Research', minutes: 90, due: '2026-12-11' }, TODAY)).toBe('RES · 90M · FRI')
  expect(taskMeta({ box: null, minutes: null, due: '2026-12-05' }, TODAY)).toBe('TODAY')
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

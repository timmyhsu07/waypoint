import { expect, test } from 'vitest'
import { deadlineDate, deadlineParts } from './deadline'

const TODAY = '2026-12-07'

test('dates read like Dec. 10, May without a dot, no leading zero', () => {
  expect(deadlineDate('2026-12-10', TODAY)).toBe('Dec. 10')
  expect(deadlineDate('2026-05-01', TODAY)).toBe('May 1')
  expect(deadlineDate('2026-09-09', TODAY)).toBe('Sep. 9')
})

test('another year shows its year', () => {
  expect(deadlineDate('2027-01-03', TODAY)).toBe('Jan. 3, 2027')
})

test('parts: due, late, and notes only when there are some', () => {
  expect(deadlineParts({ title: 'Group Presentation', due: '2026-12-10', notes: ' Lead a warm-up ' }, TODAY)).toEqual({
    title: 'Group Presentation',
    when: 'Due Dec. 10',
    late: false,
    notes: 'Lead a warm-up',
  })
  expect(deadlineParts({ title: 'Pset', due: '2026-12-05', notes: '' }, TODAY)).toEqual({
    title: 'Pset',
    when: 'Late Dec. 5',
    late: true,
    notes: null,
  })
  expect(deadlineParts({ title: 'Today', due: TODAY }, TODAY).late).toBe(false)
})

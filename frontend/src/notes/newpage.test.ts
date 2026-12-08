import { expect, test } from 'vitest'
import { newPagePath, today } from './newpage'

const d = 'workspaces/research/glimpse'

test('a free name is used as typed', () => {
  expect(newPagePath(d, ' Idea ', [])).toBe(`${d}/Idea.md`)
  expect(newPagePath(d, 'Idea.md', [])).toBe(`${d}/Idea.md`)
})

test('a taken name gets 2, 3', () => {
  expect(newPagePath(d, 'Idea', [`${d}/Idea.md`])).toBe(`${d}/Idea 2.md`)
  expect(newPagePath(d, 'Idea', [`${d}/Idea.md`, `${d}/Idea 2.md`])).toBe(`${d}/Idea 3.md`)
})

test('a prefix goes in front; bad names are refused', () => {
  expect(newPagePath(d, 'Idea', [], '2027-01-02 ')).toBe(`${d}/2027-01-02 Idea.md`)
  expect(newPagePath(d, '  ', [])).toBeNull()
  expect(newPagePath(d, 'a/b', [])).toBeNull()
  expect(newPagePath(d, 'x'.repeat(70), [])).toBeNull()
})

test('today is the local date', () => {
  expect(today(new Date(2027, 0, 2))).toBe('2027-01-02')
})

test('an Auto-date prefix and a taken name', () => {
  const dir = 'workspaces/internships'
  expect(newPagePath(dir, 'Call', [`${dir}/2027-01-02 Call.md`], '2027-01-02 ')).toBe(`${dir}/2027-01-02 Call 2.md`)
})

import { expect, test } from 'vitest'
import { agendaName, nextAgendaWeek, parseAgenda, weekOf } from './agenda'

test('agendaName follows DEC4', () => {
  expect(agendaName(2027, 1, 'Midterm Prep!')).toBe('2027-w1-jan1-midterm-prep')
  expect(agendaName(2027, 2, 'x')).toBe('2027-w2-jan8-x')
  expect(agendaName(2027, 6, 'a')).toBe('2027-w6-feb5-a')
  expect(agendaName(2027, 1, '')).toBe('2027-w1-jan1')
  expect(agendaName(2027, 1, 'a'.repeat(80)).length + 3).toBeLessThanOrEqual(60)
})

test('weekOf counts from Jan 1', () => {
  expect(weekOf(new Date(2027, 0, 1))).toEqual({ year: 2027, n: 1 })
  expect(weekOf(new Date(2027, 0, 7))).toEqual({ year: 2027, n: 1 })
  expect(weekOf(new Date(2027, 0, 8))).toEqual({ year: 2027, n: 2 })
  expect(weekOf(new Date(2027, 11, 31))).toEqual({ year: 2027, n: 53 })
})

test('parseAgenda reads a name back and refuses others', () => {
  expect(parseAgenda('2027-w2-jan8-lab-notes.md')).toEqual({ year: 2027, n: 2, slug: 'lab-notes' })
  expect(parseAgenda('2027-w2-jan8')).toEqual({ year: 2027, n: 2, slug: '' })
  expect(parseAgenda('2027-w2-feb8-x')).toBeNull()
  expect(parseAgenda('notes')).toBeNull()
})

test('nextAgendaWeek: this week, or the one after the newest', () => {
  const today = new Date(2027, 0, 10)
  const dir = 'workspaces/academic/weeks/'
  expect(nextAgendaWeek([], today)).toEqual({ year: 2027, n: 2 })
  expect(nextAgendaWeek([`${dir}2027-w1-jan1-a.md`], today)).toEqual({ year: 2027, n: 2 })
  expect(nextAgendaWeek([`${dir}2027-w2-jan8-a.md`, 'x.md'], today)).toEqual({ year: 2027, n: 3 })
  expect(nextAgendaWeek([`${dir}2027-w53-dec31-a.md`], today)).toEqual({ year: 2028, n: 1 })
})

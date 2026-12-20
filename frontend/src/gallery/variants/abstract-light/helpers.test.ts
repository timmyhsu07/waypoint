import { describe, expect, it } from 'vitest'
import { wsName } from '../../demo'
import { EVENTS, NOTES, TODOS, WEEK } from '../../sample'
import { countWord, deadlines, durationLabel, groupByFolder, linkedTodos, nextEvent, timeRange, weekDayLabels } from './helpers'

describe('abstract-light helpers', () => {
  it('writes small counts as words', () => {
    expect(countWord(2)).toBe('two')
    expect(countWord(0)).toBe('no')
    expect(countWord(12)).toBe('12')
  })

  it('labels durations and time ranges in 12-hour time', () => {
    expect(durationLabel(2.25)).toBe('2 h 15 min')
    expect(durationLabel(0.75)).toBe('45 min')
    expect(durationLabel(2)).toBe('2 h')
    expect(timeRange(9.5, 10.75)).toBe('9:30 to 10:45 AM')
    expect(timeRange(10.75, 13)).toBe('10:45 AM to 1:00 PM')
  })

  it('finds the next event after 5:20 PM and the week deadlines in order', () => {
    expect(nextEvent(EVENTS, 17 + 20 / 60)?.title).toBe('Mock interview')
    expect(deadlines(WEEK).map((e) => e.title)).toEqual(['Algorithms final', 'Pset 9 due', 'Jane Street OA due'])
  })

  it('labels the days of other weeks', () => {
    expect(weekDayLabels(0)[0]).toBe('Mon 14')
    expect(weekDayLabels(1)[6]).toBe('Sun 27')
    expect(weekDayLabels(3)[0]).toBe('Mon 4')
  })

  it('links to dos by checklist line or by folder', () => {
    const ids = (id: string) => linkedTodos(NOTES.find((n) => n.id === id)!, TODOS, wsName).map((t) => t.id)
    expect(ids('week-50')).toEqual(['t1', 't2', 't3', 't9'])
    expect(ids('glimpse-log')).toEqual(['t1', 't6'])
    expect(ids('onboarding')).toEqual(['t8'])
  })

  it('groups notes by folder in first-seen order', () => {
    expect(groupByFolder(NOTES).map((g) => g.folder)).toEqual(['This week', 'Research', 'Internships', 'Academic', 'RealTorch'])
  })
})

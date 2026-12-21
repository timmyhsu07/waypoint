import { describe, expect, it } from 'vitest'
import { EVENTS, FREE, NOTES, PATTERNS, TODOS, WEEK } from '../../sample'
import { dayPct, deadlines, durationLabel, freeLeft, groupBy, linkedTodos, meterCells, nextEvent, sameTask, weakestFirst } from './helpers'

const NOW = 17 + 20 / 60

describe('block grid helpers', () => {
  it('labels durations', () => {
    expect(durationLabel(5 / 3)).toBe('1 h 40 min')
    expect(durationLabel(2)).toBe('2 h')
    expect(durationLabel(0.5)).toBe('30 min')
  })
  it('finds the next event and the free time left', () => {
    expect(nextEvent(EVENTS, NOW)?.title).toBe('Mock interview')
    expect(nextEvent(EVENTS, 20)).toBeNull()
    expect(durationLabel(freeLeft(FREE, NOW))).toBe('1 h 40 min')
  })
  it('places hours on the day', () => {
    expect(dayPct(8)).toBe(0)
    expect(dayPct(22)).toBe(100)
    expect(dayPct(15)).toBe(50)
  })
  it('fills meter cells', () => {
    expect(meterCells(0.65, 10).filter((c) => c === 'full')).toHaveLength(6)
    expect(meterCells(0.65, 10)[6]).toBe('half')
    expect(meterCells(2, 4)).toEqual(['full', 'full', 'full', 'full'])
  })
  it('lists deadlines in order and patterns weakest first', () => {
    expect(deadlines(WEEK).map((e) => e.title)).toEqual(['Algorithms final', 'Pset 9 due', 'Jane Street OA due'])
    expect(weakestFirst(PATTERNS)[0].name).toBe('DP 2D')
    expect(weakestFirst(PATTERNS).at(-1)?.name).toBe('Two pointers')
  })
  it('links to dos to a note', () => {
    expect(sameTask('UMAP ablation with 3 seeds', 'UMAP ablation, 3 seeds')).toBe(true)
    expect(sameTask('Jane Street OA', 'Two Sigma follow-up')).toBe(false)
    const week = linkedTodos(NOTES[0], TODOS).map((t) => t.id)
    expect(week.sort()).toEqual(['t1', 't2', 't3', 't9'])
    expect(linkedTodos(NOTES[1], TODOS).every((t) => t.ws === 'research')).toBe(true)
  })
  it('groups in first-seen order', () => {
    expect(groupBy(NOTES, (n) => n.folder).map((g) => g.key)).toEqual(['This week', 'Research', 'Internships', 'Academic', 'RealTorch'])
  })
})

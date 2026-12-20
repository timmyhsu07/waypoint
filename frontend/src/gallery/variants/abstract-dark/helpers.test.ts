import { describe, expect, it } from 'vitest'
import { EVENTS, FREE, NOTES, NOW, TODOS } from '../../sample'
import { agenda, dayFrac, durationLabel, linkedTodos, liveMemGb, nextEvent, ringPoint, screenForKey, stepScreen } from './helpers'

describe('abstract-dark helpers', () => {
  it('places hours on the 8 AM to 10 PM scale', () => {
    expect(dayFrac(8)).toBe(0)
    expect(dayFrac(22)).toBe(1)
    expect(dayFrac(15)).toBe(0.5)
    expect(dayFrac(6)).toBe(0)
  })

  it('writes durations in plain words', () => {
    expect(durationLabel(19 - NOW.hour)).toBe('1 h 40 min')
    expect(durationLabel(0.75)).toBe('45 min')
    expect(durationLabel(2)).toBe('2 h')
  })

  it('finds the next event and marks the agenda against now', () => {
    expect(nextEvent(EVENTS, NOW.hour)?.title).toBe('Mock interview')
    const rows = agenda(EVENTS, FREE, NOW.hour)
    expect(rows).toHaveLength(7)
    expect(rows.map((r) => r.when)).toEqual(['past', 'past', 'past', 'past', 'past', 'now', 'next'])
    expect(rows[5].kind).toBe('free')
  })

  it('puts the first station at the top and goes clockwise', () => {
    expect(ringPoint(0, 5)).toMatchObject({ x: 0, y: -1, side: 'top' })
    expect(ringPoint(1, 5).side).toBe('right')
    expect(ringPoint(2, 5).side).toBe('right')
    expect(ringPoint(3, 5).side).toBe('left')
    expect(ringPoint(4, 5).side).toBe('left')
  })

  it('maps number keys and steps through the screens', () => {
    expect(screenForKey('1')).toBe('map')
    expect(screenForKey('2')).toBe('today')
    expect(screenForKey('8')).toBe('models')
    expect(screenForKey('9')).toBeNull()
    expect(screenForKey('0')).toBeNull()
    expect(screenForKey('a')).toBeNull()
    expect(stepScreen('map', -1)).toBe('models')
    expect(stepScreen('models', 1)).toBe('map')
  })

  it('links a note to its to dos by words, else by folder', () => {
    const ids = (id: string) => linkedTodos(NOTES.find((n) => n.id === id)!, TODOS).map((t) => t.id)
    expect(ids('week-50')).toEqual(['t1', 't2', 't3', 't9'])
    expect(ids('time-series')).toEqual(['t6'])
    expect(ids('oa-prep')).toEqual(['t2', 't7'])
    expect(ids('onboarding')).toEqual(['t8'])
  })

  it('adds up live memory', () => {
    expect(liveMemGb([{ memGb: 0.62, mode: 'live' }, { memGb: 0.41, mode: 'asleep' }, { memGb: 0.18, mode: 'live' }])).toBe(0.8)
  })
})

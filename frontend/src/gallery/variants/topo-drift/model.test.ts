import { describe, expect, it } from 'vitest'
import { initialState, reduce, viewOf } from '../../demo'
import { calmSpans, daySources, freeBlocks, mapSources, plan, todayEvents } from './model'

const NOW_H = 17 + 20 / 60

describe('topo-drift model', () => {
  it('raises each workspace by its live memory and lowers it when a window sleeps', () => {
    const s0 = initialState('map')
    const before = mapSources(viewOf(s0)).find((x) => x.id === 'ws:research')
    const s1 = reduce(s0, { type: 'flipWindow', ws: 'research', index: 0 })
    const after = mapSources(viewOf(s1)).find((x) => x.id === 'ws:research')
    // Live memory plus 40% of what sleeping windows hold.
    expect(before?.h).toBeCloseTo(1.21 + 0.69 * 0.4, 2)
    expect(after?.h).toBeCloseTo(0.59 + 1.31 * 0.4, 2)
  })

  it('settles a to do peak when it is done', () => {
    const s0 = initialState('map')
    const s1 = reduce(s0, { type: 'toggleTodo', id: 't1' })
    expect(mapSources(viewOf(s0)).find((x) => x.id === 'todo:t1')?.h).toBeGreaterThan(0)
    expect(mapSources(viewOf(s1)).find((x) => x.id === 'todo:t1')?.h).toBe(0)
  })

  it('finds free time between events and plans today’s to dos after now', () => {
    const v = viewOf(initialState('today'))
    const events = todayEvents(v)
    const free = freeBlocks(events)
    expect(free.map((b) => [b.start, b.end])).toEqual([[10.75, 13], [13.75, 15], [16.5, 19]])
    const planned = plan(v.todos, free, NOW_H)
    expect(planned.map((p) => p.todo.id)).toEqual(['t4'])
    expect(planned[0].start).toBeCloseTo(NOW_H, 5)
    expect(daySources(events, planned, v.todos)).toHaveLength(events.length + 1)
    // The planned to do takes its time out of the calm water.
    expect(calmSpans(free, planned).length).toBe(4)
    expect(calmSpans(free, planned.map((p) => ({ ...p, todo: { ...p.todo, done: true } }))).length).toBe(3)
  })
})

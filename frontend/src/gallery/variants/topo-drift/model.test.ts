import { describe, expect, it } from 'vitest'
import { initialState, reduce, viewOf, week, type DemoState } from '../../demo'
import { buildWorkspaces } from '../../kit/hub'
import { HUB, calmSpans, closeSources, daySources, elevation, freeBlocks, mapLinks, mapSources, placesOf, plan, todayEvents } from './model'
import { fromMarkdown, linksOut, toMarkdown, words } from '../../kit/notes'
import { profilePaths, ridgeLine } from './profile'
import { dayMarks, loadCells, stack, tokenDates, weakestFirst, weekOf } from './rules'
import { readPlaces } from './settings'
import { readLine, toLine } from '../../kit/todo'

const NOW_H = 17 + 20 / 60
const NONE = { win: {}, todo: {}, todoGone: {} }
const build = (s: DemoState, l: Parameters<typeof buildWorkspaces>[1] = NONE) => buildWorkspaces(viewOf(s), l)
const map = (s: DemoState, l = NONE as Parameters<typeof buildWorkspaces>[1]) => {
  const ws = build(s, l)
  return mapSources(ws, placesOf(ws, {}), HUB)
}
const height = (list: ReturnType<typeof map>, id: string) => list.find((x) => x.id === id)?.h ?? NaN

describe('topo-drift land', () => {
  const s0 = initialState('map')

  it('raises each workspace by the memory it holds and lowers it when a window sleeps or closes', () => {
    const slept = reduce(s0, { type: 'flipWindow', ws: 'research', index: 0 })
    // Live memory plus 40% of what sleeping windows hold.
    expect(height(map(s0), 'ws:research')).toBeCloseTo(1.21 + 0.69 * 0.4, 2)
    expect(height(map(slept), 'ws:research')).toBeCloseTo(0.59 + 1.31 * 0.4, 2)
    expect(height(map(s0, { ...NONE, win: { 'research:0': { closed: true } } }), 'ws:research')).toBeCloseTo(0.59 + 0.69 * 0.4, 2)
  })

  it('moves a filed window’s memory to its new workspace', () => {
    const [before, after] = [build(s0), build(s0, { ...NONE, win: { 'research:0': { ws: 'prep' } } })]
    const e = (l: typeof before, id: string) => elevation(l.find((w) => w.id === id) ?? l[0])
    expect(e(after, 'prep') - e(before, 'prep')).toBeCloseTo(0.62, 2)
    expect(e(before, 'research') - e(after, 'research')).toBeCloseTo(0.62, 2)
  })

  it('settles a to do knoll when it is done', () => {
    expect(height(map(s0), 'todo:t1')).toBeGreaterThan(0)
    expect(height(map(reduce(s0, { type: 'toggleTodo', id: 't1' })), 'todo:t1')).toBe(0)
  })

  it('joins every workspace to a neighbour, and gives every window its own summit up close', () => {
    const ws = build(s0)
    const joined = new Set(mapLinks(ws, placesOf(ws, {})).flatMap((l) => [l.a, l.b]))
    expect(joined.size).toBe(5)
    const wins = closeSources(ws[0]).filter((x) => x.id.startsWith('win:'))
    expect(wins.map((x) => Math.round(x.h * 100))).toEqual([62, 41, 18, 28])
  })

  it('finds free time between events and plans today’s to dos after now', () => {
    const v = viewOf(s0)
    const events = todayEvents(week(s0).events)
    const free = freeBlocks(events)
    expect(free.map((b) => [b.start, b.end])).toEqual([[10.75, 13], [13.75, 15], [16.5, 19]])
    const planned = plan(v.todos, free, NOW_H)
    expect(planned.map((p) => p.todo.id)).toEqual(['t4'])
    // The planned to do takes its time out of the water.
    const calm = calmSpans(free, planned)
    expect(calm.length).toBe(4)
    expect(calmSpans(free, planned.map((p) => ({ ...p, todo: { ...p.todo, done: true } }))).length).toBe(3)
    expect(daySources(events, planned, v.todos, calm)).toHaveLength(events.length + 1 + 4)
  })
})

describe('topo-drift profiles', () => {
  it('passes exactly through its marks and never rises above their line', () => {
    const marks = [{ x: 0, y: 0.1 }, { x: 0.37, y: 0.9 }, { x: 1, y: 0.4 }]
    const line = ridgeLine(marks, 3)
    for (const m of marks) expect(line.find((p) => p.x === m.x)?.y).toBeCloseTo(m.y, 5)
    expect(Math.max(...line.map((p) => p.y))).toBeCloseTo(0.9, 5)
    expect(profilePaths(marks, 100, 50, { strata: 4 }).layers).toHaveLength(4)
  })

  it('raises a day where its events are', () => {
    const marks = dayMarks(week(initialState('calendar')).events.filter((e) => e.day === 1))
    const top = marks.reduce((a, b) => (b.y > a.y ? b : a))
    expect(top.x).toBeCloseTo((10 - 8) / 14, 2) // the 3 h final, centered on 10 AM
    expect([...marks].sort((a, b) => a.x - b.x)).toEqual(marks)
  })
})

describe('topo-drift rules', () => {
  it('reads and writes a to do as one line', () => {
    const v = viewOf(initialState('today'))
    const boxes = v.workspaces.map((w, i) => ({ id: i + 1, name: w.name }))
    const t = v.todos.find((x) => x.id === 't2') ?? v.todos[0]
    expect(readLine(toLine(t), boxes, v.now.iso)).toEqual({ ok: true, typed: { title: 'Jane Street OA', box: 'Internships', when: 'Sun', length: '1h', urgent: true, low: false } })
    expect(readLine('#res', boxes, v.now.iso).ok).toBe(false)
  })

  it('keeps a note’s text through markdown and back', () => {
    for (const n of viewOf(initialState('notes')).notes) expect(fromMarkdown(toMarkdown(n.blocks))).toEqual(n.blocks)
    expect(linksOut('See [[A]] and [[B]], [[A]]')).toEqual(['A', 'B'])
    expect(words('## Two words\n- [x] three more words')).toBe(5)
  })

  it('counts weeks both ways, and the days behind 14 numbers', () => {
    expect(weekOf('2026-12-14', new Date(2026, 11, 20, 12))).toBe(0)
    expect(weekOf('2026-12-14', new Date(2026, 11, 13, 12))).toBe(-1)
    expect(weekOf('2026-12-14', new Date(2026, 11, 21, 12))).toBe(1)
    expect(tokenDates('2026-12-14', 14).map((x) => x.label).join()).toBe('1,2,3,4,5,6,7,8,9,10,11,12,13,14')
  })

  it('never fills a day’s load bar, and puts the weakest pattern first', () => {
    expect(loadCells(40)).toBe(11)
    expect(weakestFirst(viewOf(initialState('prep')).patterns)[0].name).toBe('DP 2D')
  })

  it('stacks workspace cards around the open one and leaves moved ones alone', () => {
    const b = stack(['a', 'b', 'c'], 'a', { b: { x: 400, y: 90 } })
    expect(b.b).toMatchObject({ x: 400, y: 90 })
    expect(b.c.y).toBe(b.a.y + b.a.h + 10)
    expect(readPlaces('nonsense')).toEqual({})
  })
})

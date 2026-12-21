import { describe, expect, it } from 'vitest'
import { NOTES, TODOS, WORKSPACES } from '../../sample'
import { fieldKey, loadAt, traceContours } from './terrain'
import { CAMP, REGION_AT, fieldOf, notePlaces, regionLoad, trail } from './world'
import { parseMarkdown, splitLinks, toMarkdown } from './notebook'

const regions = WORKSPACES.map((w) => ({ id: w.id, todos: TODOS.filter((t) => t.ws === w.id) }))
const ev = (start: number, end: number, title: string, ws: 'academic' | 'prep' | 'research') => ({
  day: 0, start, end, title, ws, kind: 'event' as const, key: title, done: false,
})

describe('topo expedition land', () => {
  it('raises each region by its open hours and keeps camp flat', () => {
    const load = regionLoad(regions, [ev(13, 13.75, 'Lab sync', 'research')])
    expect(load.research).toBe(1.5 + 1 + 0.75)
    const f = fieldOf(load)
    expect(loadAt(f, CAMP.x, CAMP.y)).toBeLessThan(0.01)
    expect(loadAt(f, REGION_AT.academic.x, REGION_AT.academic.y)).toBeGreaterThan(load.academic * 0.9)
  })

  it('draws more lines where the load is higher', () => {
    const lo = traceContours(fieldOf({ research: 1, academic: 1, internships: 1, realtorch: 1, prep: 1 }))
    const hi = traceContours(fieldOf({ research: 8, academic: 1, internships: 1, realtorch: 1, prep: 1 }))
    expect(hi.levels.length).toBeGreaterThan(lo.levels.length)
    expect(fieldKey(fieldOf({ research: 1, academic: 1, internships: 1, realtorch: 1, prep: 1 }))).not.toBe(fieldKey(fieldOf({ research: 2, academic: 1, internships: 1, realtorch: 1, prep: 1 })))
  })

  it('orders the trail: past, now, to dos, then what is ahead, with one next stop', () => {
    const todo = { id: 't4', text: 'Merge Intervals review', ws: 'prep' as const, length: '30m', when: 'Today', urgent: false, done: false }
    const s = trail([ev(19, 19.75, 'Mock', 'prep'), ev(9.5, 10.75, 'Lecture', 'academic')], [todo], 17.33, '5:20 PM')
    expect(s.map((x) => x.kind)).toEqual(['event', 'now', 'todo', 'event'])
    expect(s.filter((x) => x.next).map((x) => x.title)).toEqual(['Merge Intervals review'])
    const done = trail([ev(19, 19.75, 'Mock', 'prep')], [{ ...todo, done: true }], 17.33, '5:20 PM')
    expect(done.find((x) => x.next)?.title).toBe('Mock')
  })

  it('places every note and round-trips markdown', () => {
    const at = notePlaces(NOTES)
    expect(Object.keys(at)).toHaveLength(NOTES.length)
    const lines = parseMarkdown(toMarkdown(NOTES[0]))
    expect(lines[0]).toEqual({ kind: 'h1', text: NOTES[0].title })
    expect(lines.filter((l) => l.kind === 'check')).toHaveLength(4)
    expect(splitLinks('See [[A]] and [[B]].')).toEqual(['See ', { link: 'A' }, ' and ', { link: 'B' }, '.'])
  })
})

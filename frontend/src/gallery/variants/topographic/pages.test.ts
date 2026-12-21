import { describe, expect, it } from 'vitest'
import { hourLabel12, NOTES, WEEK } from '../../sample'
import { parseMarkdown, toMarkdown } from './markdown'
import { PANELS } from './panels'
import { project } from './terrain/camera'
import { frameView, viewKey, type PlaceId } from './terrain/scene'
import { TOWNS } from './terrain/world'
import { fitLabels } from './weeklabels'

describe('markdown', () => {
  it('round-trips a note: headings, checklists, paragraphs', () => {
    for (const n of NOTES) {
      const lines = parseMarkdown(toMarkdown(n))
      expect(lines[0]).toEqual({ kind: 'h1', text: n.title })
      const back = lines.slice(1).map((l) => (l.kind === 'check' ? { kind: 'check', text: l.text, done: l.done } : { kind: l.kind === 'h' ? 'h' : 'p', text: l.text }))
      expect(back).toEqual(n.blocks)
    }
  })
  it('reads [x] as done and keeps [[links]] in the text', () => {
    expect(parseMarkdown('- [x] Ship it\nSee [[GLIMPSE log]]')).toEqual([
      { kind: 'check', text: 'Ship it', done: true },
      { kind: 'p', text: 'See [[GLIMPSE log]]' },
    ])
  })
})

describe('week labels', () => {
  const x = (h: number) => 120 + (h - 8) * 90
  it('shortens a label that would run into the next one, never the last', () => {
    const fri = [
      { day: 4, start: 11, end: 12, title: 'GLIMPSE group', ws: 'research' as const, kind: 'event' as const },
      { day: 4, start: 12.5, end: 13.5, title: 'Lunch with lab', ws: 'research' as const, kind: 'event' as const },
    ]
    const out = fitLabels(fri, x, 1400)
    expect(out[0].title.endsWith('…')).toBe(true)
    expect(out[1].title).toBe('Lunch with lab')
  })
  it('puts a late deadline label on the left of its peak', () => {
    const sun = WEEK.filter((e) => e.day === 6)
    const [l] = fitLabels(sun, x, 1400)
    expect(l.anchor).toBe('end')
    expect(hourLabel12(l.e.start)).toBe('8:00 PM')
  })
})

describe('page stations', () => {
  const places: PlaceId[] = ['today', 'calendar', 'prep', 'inbox', 'notes', 'models']
  it('gives every page its own view and frames the land into the band', () => {
    const keys = new Set(places.map((place) => viewKey({ kind: 'place', place })))
    expect(keys.size).toBe(places.length)
    for (const place of places) {
      const safe = { l: 0, t: 120, r: 1440, b: 400 }
      const { cam } = frameView({ kind: 'place', place }, 1440, 384, safe)
      expect(Number.isFinite(cam.F)).toBe(true)
      expect(cam.F).toBeGreaterThan(0)
    }
  })
  it('turns Notes toward the open note\'s town', () => {
    for (let i = 0; i < TOWNS.length; i++) {
      const safe = { l: 0, t: 90, r: 1440, b: 300 }
      const { cam } = frameView({ kind: 'place', place: 'notes', town: i }, 1440, 290, safe)
      const [px] = project(cam, TOWNS[i].x, TOWNS[i].y, TOWNS[i].z)
      expect(px).toBeGreaterThan(0)
      expect(px).toBeLessThan(1440)
    }
  })
  it('lists the Map panels in the app order', () => {
    expect(PANELS.map((p) => p.label)).toEqual(['Stats', 'Tokens', 'Now playing', 'Status', 'Log'])
  })
})

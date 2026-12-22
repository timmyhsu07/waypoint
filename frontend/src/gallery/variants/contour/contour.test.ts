import { describe, expect, it } from 'vitest'
import { EVENTS, FREE, NOTES, PATTERNS, TODOS, WORKSPACES } from '../../sample'
import { buildField, buildGround, buildParts, combine, gridSize, sampleField, summitAt, type Field } from './field'
import { dueThisWeek, linkedTodos, liveGb, ordinalWord, screenForKey, stepScreen } from './helpers'
import { isIndex, isolines, levelRange } from './isolines'
import { bands, bearing, footprint, labelRows, places, ringPath, ringPoint, summits, LAKE_WIDE } from './layout'
import { TEXT, WS_COLOR, contrast } from './looks'
import { parseMarkdown, splitLinks, toMarkdown } from './markdown'
import { dayBlocks, durationLabel, hoursOf, nextEvent, profilePath, stepInterval, strata, strataPath } from './profile'

function cone(cols: number, rows: number, cell: number, cx: number, cy: number): Field {
  const values = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) values[j * cols + i] = 10 - Math.hypot(i * cell - cx, j * cell - cy) / 10
  return { cols, rows, cell, values, owner: new Uint8Array(cols * rows), max: 10, min: -10 }
}

describe('isolines', () => {
  it('traces a cone as circles at the right radius', () => {
    const f = cone(61, 61, 4, 120, 120)
    const lines = isolines(f, 6, 1, 3) // levels 6, 7, 8 -> radii 40, 30, 20 px
    expect(lines.map((l) => l.level)).toEqual([6, 7, 8])
    lines.forEach((l, k) => {
      const r = 40 - 10 * k
      expect(l.segs.length).toBeGreaterThan(20)
      for (let i = 0; i < l.segs.length; i += 2) expect(Math.abs(Math.hypot(l.segs[i] - 120, l.segs[i + 1] - 120) - r)).toBeLessThan(0.6)
    })
  })

  it('draws nothing on flat ground and nothing for levels out of range', () => {
    const f = { cols: 10, rows: 10, cell: 4, values: new Float32Array(100).fill(0.5) }
    expect(isolines(f, 0.1, 0.1, 9).every((l) => l.segs.length === 0)).toBe(true)
    expect(isolines(cone(20, 20, 4, 40, 40), 50, 1, 2).every((l) => l.segs.length === 0)).toBe(true)
  })

  it('keeps one owner per segment', () => {
    const f = cone(30, 30, 4, 60, 60)
    f.owner.fill(3)
    const [l] = isolines(f, 7, 1, 1)
    expect(l.owners.length * 4).toBe(l.segs.length)
    expect([...l.owners].every((o) => o === 3)).toBe(true)
  })

  it('counts levels and index lines like a survey map', () => {
    expect(levelRange(0.02, 1.21, 0.1)).toEqual({ start: 0.1, count: 12 })
    expect(levelRange(0.3, 0.2, 0.1).count).toBe(0)
    expect(isIndex(0.5, 0.1)).toBe(true)
    expect(isIndex(0.4, 0.1)).toBe(false)
    expect(isIndex(0, 0.1)).toBe(false)
    expect(isIndex(1.0, 0.2)).toBe(true)
  })
})

describe('field', () => {
  const ws = WORKSPACES.map((w) => ({ id: w.id, liveGb: w.windows.filter((x) => x.mode === 'live').reduce((s, x) => s + x.memGb, 0), totalGb: w.memGb }))
  const W = 780
  const H = 700
  const spec = { w: W, h: H, cell: 5, summits: summits(ws, false), lake: LAKE_WIDE }

  it('raises each summit to its live memory over low ground, with water in the middle', () => {
    const f = buildField(spec)
    spec.summits.forEach((s, i) => {
      const top = sampleField(f, s.x * W, s.y * H)
      if (ws[i].liveGb === 0) expect(top).toBeLessThan(0.2)
      else expect(Math.abs(top - ws[i].liveGb)).toBeLessThan(0.25)
    })
    expect(sampleField(f, LAKE_WIDE.x * W, LAKE_WIDE.y * H)).toBeLessThan(-0.1)
    expect(f.max).toBeLessThan(1.6)
  })

  it('keeps open ground under the first 0.25 GB index line', () => {
    const g = buildGround(W, H, 5)
    expect(Math.max(...g)).toBeLessThan(0.25)
    expect(Math.min(...g)).toBeGreaterThan(0)
  })

  it('reuses a cached ground and builds within a frame budget', () => {
    const g = buildGround(W, H, 4)
    const t0 = performance.now()
    const f = buildField({ ...spec, cell: 4 }, g)
    const lines = isolines(f, 0.1, 0.1, 15)
    const ms = performance.now() - t0
    expect(lines.length).toBe(15)
    expect(gridSize(W, H, 4).cols).toBe(f.cols)
    expect(ms).toBeLessThan(250) // the browser does this in well under 50 ms; CI machines are slower
  })

  it('marks who owns each slope and nobody on the water', () => {
    const f = buildField(spec)
    const s = spec.summits[0]
    const i = Math.round((s.x * W) / 5)
    const j = Math.round((s.y * H) / 5)
    expect(f.owner[j * f.cols + i]).toBe(0)
    const li = Math.round((LAKE_WIDE.x * W) / 5)
    const lj = Math.round((LAKE_WIDE.y * H) / 5)
    expect(f.owner[lj * f.cols + li]).toBe(255)
  })

  it('a sleeping workspace leaves flat ground', () => {
    expect(summitAt({ x: 0.5, y: 0.5, r: 0.1, h: 0, seed: 1 }, 100, 100, 200, 200)).toBe(0)
  })
})

describe('layout', () => {
  it('rings the lake with the five summits, inside the box and clear of the water', () => {
    for (const narrow of [false, true]) {
      const at = places(narrow)
      expect(at.map((p) => p.id).sort()).toEqual(['academic', 'internships', 'prep', 'realtorch', 'research'])
      for (const p of at) {
        expect(p.x).toBeGreaterThan(0.08)
        expect(p.x).toBeLessThan(0.92)
        const dx = (p.x - LAKE_WIDE.x) / LAKE_WIDE.rx
        const dy = (p.y - LAKE_WIDE.y) / LAKE_WIDE.ry
        expect(Math.hypot(dx, dy)).toBeGreaterThan(1.1)
      }
    }
  })

  it('grows the footprint with total memory', () => {
    expect(footprint(1.9, false)).toBeGreaterThan(footprint(0.7, false))
  })

  it('splits a summit into bands as wide as each window', () => {
    const b = bands([0.6, 0.2, 0.2], 10, 100)
    expect(b[0].outer).toBe(110)
    expect(b[0].inner).toBeCloseTo(50)
    expect(b[2].inner).toBeCloseTo(10)
    expect(b.every((x) => x.mid < x.outer && x.mid > x.inner)).toBe(true)
  })

  it('nests rings of one summit (same outline, so contours never cross)', () => {
    for (let t = 0; t < Math.PI * 2; t += 0.3) {
      const a = ringPoint(0, 0, 50, 7, t)
      const b = ringPoint(0, 0, 60, 7, t)
      expect(Math.hypot(b.x, b.y)).toBeGreaterThan(Math.hypot(a.x, a.y))
    }
    expect(ringPoint(0, 0, 100, 3, 0, 0).x).toBeCloseTo(100)
    expect(ringPath(0, 0, 10, 1).endsWith('Z')).toBe(true)
  })

  it('reads bearings like a compass', () => {
    expect(bearing(0, 0, 0, -10)).toBe(0)
    expect(bearing(0, 0, 10, 0)).toBe(90)
    expect(bearing(0, 0, 0, 10)).toBe(180)
    expect(bearing(0, 0, -10, 0)).toBe(270)
  })

  it('moves a label to the next row when it would run into the one before', () => {
    expect(labelRows([0, 50, 300], [100, 80, 60])).toEqual([0, 1, 0])
    expect(labelRows([0, 120], [100, 50])).toEqual([0, 0])
  })
})

describe('profiles', () => {
  it('cuts the day into touching blocks with 6 h free', () => {
    const b = dayBlocks(EVENTS, FREE)
    expect(b[0].start).toBe(8)
    expect(b[b.length - 1].end).toBe(22)
    for (let i = 1; i < b.length; i++) expect(b[i].start).toBeCloseTo(b[i - 1].end)
    expect(hoursOf(b, 'free')).toBeCloseTo(6)
    expect(b.filter((x) => x.kind === 'event').map((x) => x.title)).toEqual(EVENTS.map((e) => e.title))
  })

  it('draws a profile path and closes it on a base', () => {
    const b = dayBlocks(EVENTS, FREE)
    const d = profilePath(b, (h) => h * 10, (l) => 100 - l * 50)
    expect(d.startsWith('M80')).toBe(true)
    expect(profilePath(b, (h) => h * 10, (l) => l, 0.1, { base: 120 }).endsWith('Z')).toBe(true)
  })

  it('names durations and the next event', () => {
    expect(durationLabel(2.25)).toBe('2 h 15 min')
    expect(durationLabel(0.75)).toBe('45 min')
    expect(durationLabel(2)).toBe('2 h')
    expect(nextEvent(EVENTS, 17 + 1 / 3)?.title).toBe('Mock interview')
  })

  it('maps review steps to 1, 3, 7, 14, 30 then 60 days', () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(stepInterval)).toEqual([1, 3, 7, 14, 30, 60, 60])
  })

  it('orders strata weakest first and steps their outline', () => {
    const s = strata(PATTERNS)
    expect(s[0].name).toBe('DP 2D')
    expect(s[s.length - 1].share).toBe(1)
    for (let i = 1; i < s.length; i++) expect(s[i].share).toBeGreaterThanOrEqual(s[i - 1].share)
    expect(strataPath(s, 100, 10).endsWith('Z')).toBe(true)
  })
})

describe('notes', () => {
  it('turns blocks into markdown and back', () => {
    const blocks = [
      { kind: 'p' as const, text: 'Finals week.' },
      { kind: 'h' as const, text: 'Goals' },
      { kind: 'check' as const, text: 'Jane Street OA', done: false },
      { kind: 'check' as const, text: 'Course Schedule redo', done: true },
    ]
    const md = toMarkdown(blocks)
    expect(md).toContain('## Goals')
    expect(md).toContain('- [ ] Jane Street OA\n- [x] Course Schedule redo')
    expect(parseMarkdown(md)).toEqual(blocks)
  })

  it('finds [[links]]', () => {
    expect(splitLinks('See [[GLIMPSE log]] first')).toEqual([
      { text: 'See ', link: false },
      { text: 'GLIMPSE log', link: true },
      { text: ' first', link: false },
    ])
    expect(splitLinks('plain')).toEqual([{ text: 'plain', link: false }])
  })
})

describe('looks', () => {
  it('keeps every text color at 4.5:1 or more on every ground', () => {
    for (const look of ['abstract', 'orbital'] as const) {
      const t = TEXT[look]
      for (const g of t.grounds) for (const c of [...t.body, ...t.accents]) expect(contrast(c, g), `${look} ${c} on ${g}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('gives each workspace its own color', () => {
    expect(new Set(Object.values(WS_COLOR)).size).toBe(5)
  })
})

describe('frame helpers', () => {
  it('maps keys 1 to 8 to screens and steps around the tuner', () => {
    expect(screenForKey('1')).toBe('map')
    expect(screenForKey('8')).toBe('models')
    expect(screenForKey('9')).toBeNull()
    expect(stepScreen('map', -1)).toBe('models')
    expect(stepScreen('models', 1)).toBe('map')
  })

  it('counts live memory and this week’s to dos', () => {
    expect(liveGb(WORKSPACES[0].windows)).toBe(1.21)
    expect(liveGb(WORKSPACES[4].windows)).toBe(0)
    const week = dueThisWeek(TODOS)
    expect(week.some((t) => t.when === 'Stale 9d')).toBe(false)
    expect(week.length).toBe(TODOS.length - 1)
  })

  it('links a note to the to dos it is about', () => {
    const glimpse = NOTES.find((n) => n.id === 'glimpse-log')!
    expect(linkedTodos(glimpse, TODOS).map((t) => t.id)).toContain('t1')
    const onboarding = NOTES.find((n) => n.id === 'onboarding')!
    expect(linkedTodos(onboarding, TODOS).every((t) => t.ws === 'realtorch')).toBe(true)
  })

  it('rescales cached summit shapes to the same field as a fresh build', () => {
    const sm = summits([{ id: 'research', liveGb: 1.2, totalGb: 1.9 }], false)
    const g = buildGround(200, 160, 5)
    const a = buildField({ w: 200, h: 160, cell: 5, summits: sm, lake: null }, g)
    const parts = buildParts(200, 160, 5, sm.map((s) => ({ ...s, h: 1 })), null)
    const b = combine(parts, g, [1.2])
    expect(Math.max(...a.values.map((v, i) => Math.abs(v - b.values[i])))).toBeLessThan(1e-5)
  })
})

it('uses calendar ordinals after the twentieth', () => {
  expect([21, 22, 23, 24, 31].map(ordinalWord)).toEqual(['21st', '22nd', '23rd', '24th', '31st'])
})

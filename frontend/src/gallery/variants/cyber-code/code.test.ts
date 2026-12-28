import { describe, expect, it } from 'vitest'
import { complete } from './commands'
import { tagsOf } from './ctx'
import { sunFrame, WIDE } from './sunrise'
import { clock12, crowded, evWhen, flipCheck, liveMem, nextFor, slug, span, sunRows } from './helpers'
import { num, read } from './line'
import { TEXT_ROLES, THEME_IDS, THEMES, contrast } from './themes'
import { THEMES as MONO_THEMES } from '../cyber-mono/themes'

describe('cyber-code lines', () => {
  it('reads the command, its words and its flags', () => {
    expect(read('  WS  Research ')).toEqual({ head: 'ws', args: ['Research'], rest: 'Research', flags: [] })
    expect(read('delete w1 --yes')).toEqual({ head: 'delete', args: ['w1'], rest: 'w1', flags: ['yes'] })
    expect(read('')).toEqual({ head: '', args: [], rest: '', flags: [] })
    expect([num('2'), num('0'), num('x'), num(undefined)]).toEqual([2, null, null, null])
  })
  it('completes from the front only', () => {
    expect(complete('wa', ['sleep res', 'wake res'])).toBe('wake res')
    expect(complete('wake res', ['wake res'])).toBeNull()
    expect(complete('', ['wake res'])).toBeNull()
  })
  it('tags a new workspace by its name, or its id when that is taken', () => {
    const list = [{ id: 'research', name: 'Research', index: 0 }, { id: 'w1', name: 'Side project', index: -1 }, { id: 'w2', name: 'Reservoir', index: -1 }]
    expect(tagsOf(list, ['RES'])).toEqual({ research: 'res', w1: 'sid', w2: 'w2' })
  })
})

describe('cyber-code helpers', () => {
  it('times, spans, names and memory', () => {
    expect([clock12(17.5), clock12(9), clock12(12.25), clock12(23.999)]).toEqual(['5:30 PM', '9:00 AM', '12:15 PM', '12:00 AM'])
    expect([span(100), span(30), span(120)]).toEqual(['1h 40m', '30m', '2h'])
    expect(slug('Top K Frequent')).toBe('top-k-frequent')
    expect(liveMem([{ memGb: 0.62, status: 'open' }, { memGb: 0.4, status: 'asleep' }, { memGb: 0.18, status: 'open' }])).toBe(0.8)
  })
  it('finds the next event of a workspace', () => {
    const ev = [
      { day: 0, start: 9, end: 10, title: 'a', ws: 'x' },
      { day: 2, start: 10, end: 11, title: 'c', ws: 'x' },
      { day: 1, start: 14, end: 15, title: 'b', ws: 'x' },
    ]
    const n = nextFor(ev, 'x', 12)!
    expect([n.title, evWhen(n)]).toEqual(['b', 'Tue 2:00 PM'])
    expect(nextFor(ev, 'y', 12)).toBeUndefined()
  })
  it('gives every cell of the sun one color, whatever the moment, and keeps the hours as they are', () => {
    const events = [{ start: 9.5, end: 11 }]
    const count = (f: string[]) => f.join('').replaceAll(' ', '').length
    const still = sunFrame(0, 14.5, events)
    for (const t of [0, 0.7, 3.3, 60]) {
      const f = sunFrame(t, 14.5, events)
      f.past.forEach((line, i) => {
        const rows = [line, f.ahead[i], f.event[i], f.corona[i]]
        expect(rows.every((r) => r.length === WIDE)).toBe(true)
        for (let x = 0; x < WIDE; x++) expect(rows.filter((r) => r[x] !== ' ').length).toBeLessThanOrEqual(1)
      })
      expect([count(f.past), count(f.event), count(f.ahead), f.now]).toEqual([count(still.past), count(still.event), count(still.ahead), still.now])
    }
    expect(count(sunFrame(0, 6, []).past)).toBe(0)
    expect(count(sunFrame(0, 23, []).ahead)).toBe(0)
    expect(sunFrame(0, 23, []).now).toBeNull()
  })
  it('draws a symmetric sun and flips a check line', () => {
    const r = sunRows(14, 24)
    expect(r).toEqual([...r].reverse())
    expect(flipCheck('a\n- [ ] One', 1)).toBe('a\n- [x] One')
  })
})

describe('cyber-code themes', () => {
  it('lists the seven in the order they are offered', () => {
    expect(THEME_IDS).toEqual(['orbital', 'glow', 'mono', 'steel', 'sumi', 'wangan', 'ghostwire'])
    expect(Object.keys(THEMES)).toEqual([...THEME_IDS])
  })
  for (const [id, t] of Object.entries(THEMES)) {
    it(`${id}: every text role reaches 4.5:1`, () => {
      const grounds = [t.bg, t.panel, t.hover]
      for (const r of TEXT_ROLES) for (const on of grounds) expect(contrast(t[r], on), `${r} on ${on}`).toBeGreaterThanOrEqual(4.5)
      for (const on of t.hotBg === 'transparent' ? grounds : [t.hotBg]) expect(contrast(t.hot, on), `hot on ${on}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.selFg, t.sel)).toBeGreaterThanOrEqual(4.5)
    })
  }
})

it('Orbital is Cyber mono\'s Orbital', () => {
  const mono = MONO_THEMES.find((t) => t.id === 'orbital')!
  const its = new Set([...Object.values(mono.t), ...mono.art, ...Object.values(mono.hues!), '#17112a', 'transparent', 'Orbital'])
  expect(Object.values(THEMES.orbital).filter((c) => !its.has(c))).toEqual([])
  expect([THEMES.orbital.sel, THEMES.orbital.now, THEMES.orbital.next]).toEqual([mono.t.ink, mono.t.now, mono.t.next])
})

it('gives labels that would collide a line each, and leaves the rest alone', () => {
  const [lab, advisor, dinner] = [{ start: 13, title: 'Lab sync' }, { start: 13.5, title: 'Advisor 1:1' }, { start: 19, title: 'Dinner' }]
  const line = crowded([dinner, advisor, lab], 4.5)
  expect([line.get(lab), line.get(advisor), line.get(dinner)]).toEqual([0, 1, undefined])
})

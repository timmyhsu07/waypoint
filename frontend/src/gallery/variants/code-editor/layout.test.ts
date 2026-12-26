import { describe, expect, it } from 'vitest'
import * as demo from '../../demo'
import { boardLayout } from './board'
import { TAB_ORDER, lineWidth, page, uiFor, type Ctx } from './doc'
import { splitOf } from './layout'

// The window Waypoint opens at, a small one and a wide one, less the explorer (210 or 250 px and its border).
const FILES = { 900: 689, 1280: 1069, 1728: 1477 } as const
const ctxOf = (s: demo.DemoState, cols: Ctx['cols']): Ctx => ({ view: demo.viewOf(s), state: s, narrow: false, ui: uiFor(s), cols })

describe('how two files share the window', () => {
  it('fits every page at 13 px, side by side or one under the other', () => {
    for (const [w, px] of Object.entries(FILES)) {
      for (const id of TAB_ORDER) {
        const { cols, stack, flex } = splitOf(id, px, 13, true)
        const p = page(id, ctxOf(demo.initialState(id), cols))
        for (const [doc, room] of [[p.g1, cols.main], [p.g2!, cols.side]] as const) {
          for (const l of doc.lines) {
            if (l.wrap || l.lens || l.slot) continue
            const used = Array.from(l.s.map((g) => g.t).join('').trimEnd()).length
            // The map is drawn at one width: in the small window it shrinks a little, never under 11 px.
            const max = doc.canvas === 'map' ? Math.floor((px - 12) / 11 / 0.6) - 5 : room
            expect(used, `${w} ${id} ${doc.file}: ${l.s.map((g) => g.t).join('')}`).toBeLessThanOrEqual(max)
          }
        }
        if (!stack) expect((flex[0] / (flex[0] + flex[1])) * px, `${w} ${id}`).toBeGreaterThanOrEqual((cols.main + 5) * 7.8)
      }
    }
  })

  it('stacks before it shrinks: Calendar at the usual size, more pages with larger text', () => {
    const stacked = (fs: number) => TAB_ORDER.filter((id) => splitOf(id, FILES[1280], fs, true).stack)
    expect(stacked(13)).toEqual(['calendar'])
    expect(stacked(14).length).toBeGreaterThan(1)
    expect(splitOf('calendar', FILES[1728], 13, true).stack).toBe(false)
  })

  it('shows all seven days with their names at both sizes', () => {
    for (const px of [FILES[900], FILES[1280]]) {
      const { cols } = splitOf('calendar', px, 13, true)
      const rows = page('calendar', ctxOf(demo.initialState('calendar'), cols)).g1.lines
      const head = rows.find((l) => l.s.some((g) => g.a === 'cday:6'))!
      expect(head.s.filter((g) => g.a?.startsWith('cday:'))).toHaveLength(7)
      expect(lineWidth(head)).toBeLessThanOrEqual(cols.main)
      // The hours line up under the day names, and so do the all-day events.
      const lead = (l: typeof head) => Array.from(l.s[0].t).length
      const top = rows.indexOf(head)
      expect(new Set(rows.slice(top, top + 6).map(lead)).size).toBe(1)
    }
  })

  it('puts the board in one column when it is narrow', () => {
    const cards = boardLayout(['a', 'b', 'c'], {}, 37)
    expect(cards.map((c) => c.x)).toEqual([0, 0, 0])
    expect(new Set(cards.map((c) => c.y)).size).toBe(3)
    expect(boardLayout(['a', 'b', 'c'], { 'b:a': { x: 60, y: 0 } }, 37)[0].x + 36).toBeLessThanOrEqual(37)
  })
})

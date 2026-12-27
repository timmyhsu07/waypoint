import { describe, expect, it } from 'vitest'
import * as demo from '../../demo'
import { uiFor, type Ctx } from './doc'
import { MAP_W, SMALL_W, mapDoc } from './map'

const draw = (narrow: boolean, folds: string[] = []) => {
  const s = demo.initialState('map')
  const ctx = { view: demo.viewOf(s), state: s, narrow, ui: { ...uiFor(s), folds } } as Ctx
  return mapDoc(ctx).map((l) => l.s)
}
const text = (rows: ReturnType<typeof draw>) => rows.map((r) => r.map((g) => g.t).join(''))
/** What a drawing says and does: its words box by box and every action, with the lines left out. */
const said = (rows: ReturnType<typeof draw>) =>
  [...new Set(text(rows).filter((t) => !t.startsWith('//')).flatMap((t) => t.split(/[^\S ]|[─│┌┐└┘├┤┬┴┊═║╔╗╚╝╟╢╤]+|\s{2,}/)).map((t) => t.trim()).filter(Boolean))].sort()
const acts = (rows: ReturnType<typeof draw>) => [...new Set(rows.flatMap((r) => r.map((g) => g.a).filter(Boolean)))].sort()

describe('the map on a small screen', () => {
  it('says and does what the wide one does, folded and unfolded', () => {
    for (const folds of [[], ['research', 'prep']]) {
      expect(said(draw(true, folds))).toEqual(said(draw(false, folds)))
      expect(acts(draw(true, folds))).toEqual(acts(draw(false, folds)))
    }
  })

  it('draws the same boxes in one column, each joined to Today', () => {
    const rows = text(draw(true))
    expect(SMALL_W).toBeLessThan(MAP_W / 2)
    for (const t of rows) expect(Array.from(t.trimEnd()).length).toBeLessThanOrEqual(SMALL_W)
    const n = demo.initialState('map').data.workspaces.length
    expect(rows.filter((t) => /┌─ .* ─*/.test(t)).length).toBe(n)
    expect(rows.filter((t) => /^[├└]─┤/.test(t)).length).toBe(n)
  })
})

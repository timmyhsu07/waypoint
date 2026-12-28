import { describe, expect, it } from 'vitest'
import * as demo from '../../demo'
import { buildWorkspaces } from '../../kit/hub'
import { factsOf, sortFacts } from './AllWorkspaces'
import type { AppKind } from './city'
import type { Camera } from './iso'
import { parts, tower } from './towers'

const APPS: AppKind[] = ['browser', 'code', 'notes', 'chat', 'other']
const cam: Camera = { theta: 0, scale: 33, tilt: 0.3, cx: 0, cy: 300 }

describe('the towers of the street', () => {
  it('stand exactly as high as their memory, whatever the app', () => {
    for (const app of APPS) for (const z of [8, 30, 90, 260]) {
      const all = parts(app, 2.4, z)
      expect(Math.max(...all.map((p) => p.z1)), `${app} ${z}`).toBeCloseTo(z)
      for (const p of all) expect(p.z1).toBeGreaterThan(p.z0)
    }
  })

  it('light up only when their window is open, and never change between two draws', () => {
    for (const app of APPS) {
      const at = (open: boolean) => tower(cam, app, 11, [4, 1.5], 2.4, 160, 0.5, open)
      const light = (open: boolean) => at(open).parts.map((p) => p.warm + p.cool + p.hot).join('').length
      expect(light(true)).toBeGreaterThan(light(false) * 4)
      expect(at(false).parts.every((p) => p.glow === '')).toBe(true)
      expect(at(true)).toEqual(at(true))
    }
  })
})

describe('All workspaces', () => {
  const s = demo.initialState('map')
  const v = demo.viewOf(s)
  const EMPTY = { win: {}, todo: {}, todoGone: {}, links: {}, text: {}, saved: {}, pages: [], pageGone: {}, noteId: null, opened: {}, closed: {}, sheet: '', selected: null, read: {}, file: {}, attempt: null }
  const facts = buildWorkspaces(v, EMPTY).map(factsOf)

  it('counts what each workspace has', () => {
    for (const f of facts) {
      expect(f.open).toBe(f.ws.windows.filter((w) => w.status === 'open').length)
      expect(f.todos).toBe(f.ws.todos.filter((t) => !t.done).length)
      expect(f.first === null).toBe(f.todos === 0)
    }
    expect(facts.find((f) => f.ws.id === 'internships')?.first?.when).toMatch(/stale/i)
  })

  it('puts the most first and keeps my order otherwise', () => {
    expect(sortFacts(facts, 'own')).toBe(facts)
    for (const by of ['gb', 'min', 'tabs'] as const) {
      const n = sortFacts(facts, by).map((f) => f[by])
      expect(n).toEqual([...n].sort((a, b) => b - a))
    }
  })
})

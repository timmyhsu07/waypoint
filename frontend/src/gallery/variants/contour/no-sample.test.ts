import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SCREENS, initialState, viewOf, type Screen } from '../../demo'
import { badSampleImportsIn } from '../../noSample'
import { SAMPLE_DATA, type DemoData } from '../../sample'
import type { Demo } from '../../useDemo'
import Contour from './index'

describe('contour reads data only through its hook', () => {
  it('imports no sample values', () => {
    const files = import.meta.glob('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
    expect(badSampleImportsIn(files)).toEqual([])
  })
})

const thesis = { id: 'thesis', name: 'Thesis', short: 'TH', sub: 'Writing', memGb: 0.4, windows: [{ app: 'Chrome', title: 'Draft', mode: 'live' as const, memGb: 0.4 }] }

/** A data hook stand-in: the state for a screen and its view; every action does nothing. */
function demoFor(screen: Screen, data: DemoData): Demo {
  const state = initialState(screen, data)
  const base = { live: true, state, view: viewOf(state) }
  return new Proxy(base, { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => undefined) }) as unknown as Demo
}

const render = (screen: Screen, data: DemoData, theme?: string) =>
  renderToString(createElement(Contour, { initialScreen: screen, embed: true, useData: (s: Screen) => demoFor(s, data), theme }))

describe('every screen renders with real sizes', () => {
  const extra = (n: number) => Array.from({ length: n }, (_, i) => ({ ...thesis, id: `extra-${i}`, name: `Extra ${i}` }))
  const added: DemoData = { ...SAMPLE_DATA, workspaces: [...SAMPLE_DATA.workspaces, thesis], mail: [], events: [], week: [], runs: [] }
  const nine: DemoData = { ...added, workspaces: [...SAMPLE_DATA.workspaces, ...extra(4)] }
  const empty: DemoData = { ...added, workspaces: [], notes: [], todos: [], free: [], tokens14d: [], accounts: [], jobs: [], patterns: [], reviews: [], attempts: [], noteCommits: [], cooldowns: [], status: [] }
  for (const s of SCREENS) {
    it(`${s.id} with an added workspace and no mail, events or runs`, () => {
      expect(render(s.id, added).length).toBeGreaterThan(0)
    })
    it(`${s.id} with nine workspaces`, () => {
      expect(render(s.id, nine).length).toBeGreaterThan(0)
    })
    it(`${s.id} with nothing at all`, () => {
      expect(render(s.id, empty).length).toBeGreaterThan(0)
    })
  }
  it('takes the look from the theme it is given', () => {
    expect(render('map', added, 'orbital')).toContain('data-look="orbital"')
    expect(render('map', added, 'abstract')).toContain('data-look="abstract"')
  })
})

describe('Contour in the live app', () => {
  const nine = { ...SAMPLE_DATA, workspaces: [...SAMPLE_DATA.workspaces, ...Array.from({ length: 4 }, (_, i) => ({ ...thesis, id: `extra-${i}`, name: `Extra ${i}` }))] }
  it('places every workspace on the live map', () => {
    const html = render('map', nine)
    for (const w of nine.workspaces) expect(html).toContain(`data-ws="${w.id}"`)
    expect(html).not.toContain('tim.hsu@example.edu')
    expect(html).not.toContain('Show the next state')
  })
  it('omits unsupported facts', () => {
    expect(render('prep', nine)).not.toContain('Next mock')
    expect(render('models', nine)).not.toContain('API spend')
  })
})

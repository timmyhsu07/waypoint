import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SCREENS, initialState, viewOf, type Screen } from '../../demo'
import { badSampleImportsIn } from '../../noSample'
import { SAMPLE_DATA, type DemoData } from '../../sample'
import type { Demo } from '../../useDemo'
import { ScreenView } from './screens'
import { LocalProvider } from './store'

describe('abstract-dark reads data only through its hook', () => {
  it('imports no sample values', () => {
    const files = import.meta.glob('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
    expect(badSampleImportsIn(files)).toEqual([])
  })
})

const thesis = { id: 'thesis', name: 'Thesis', short: 'TH', sub: 'Writing', memGb: 0.4, windows: [{ app: 'Chrome', title: 'Draft', mode: 'live' as const, memGb: 0.4 }] }

function demoFor(screen: Screen, data: DemoData): Demo {
  const state = initialState(screen, data)
  const base = { state, view: viewOf(state) }
  return new Proxy(base, { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => undefined) }) as unknown as Demo
}

const render = (screen: Screen, data: DemoData) =>
  renderToString(createElement(LocalProvider, { embed: true, children: createElement(ScreenView, { d: demoFor(screen, data) }) }))

describe('every screen renders with real sizes', () => {
  const added: DemoData = {
    ...SAMPLE_DATA,
    workspaces: [...SAMPLE_DATA.workspaces, thesis],
    mail: [],
    events: [],
    week: [],
    runs: [],
  }
  const empty: DemoData = { ...added, workspaces: [], notes: [], todos: [], free: [], tokens14d: [], accounts: [], jobs: [], patterns: [], reviews: [], attempts: [] }
  for (const s of SCREENS) {
    it(`${s.id} with an added workspace and no mail, events or runs`, () => {
      expect(render(s.id, added).length).toBeGreaterThan(0)
    })
    it(`${s.id} with nothing at all`, () => {
      expect(render(s.id, empty).length).toBeGreaterThan(0)
    })
  }
})

// Build 0.10 (DEC2): this design reads data only through its hook, and draws whatever the hook holds.

import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SCREENS, type Screen } from '../../demo'
import { badSampleImportsIn } from '../../noSample'
import { SAMPLE_DATA, type DemoData } from '../../sample'
import { useDemo } from '../../useDemo'
import Variant from './index'

describe('no sample data', () => {
  it('imports nothing from sample.ts but types and the allowed helpers', () => {
    const files = import.meta.glob('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
    expect(badSampleImportsIn(files)).toEqual([])
  })
})

function withWorkspaces(n: number): DemoData {
  const base = SAMPLE_DATA.workspaces
  const workspaces = Array.from({ length: n }, (_, i) =>
    base[i] ?? { id: `extra${i}`, name: `Extra ${i}`, short: `X${i}`, sub: 'Added', memGb: 0.3, windows: [] },
  )
  return { ...SAMPLE_DATA, workspaces, mail: [], events: [], free: [], week: [], notes: [], runs: [], attempts: [], reviews: [], patterns: [], log: [] }
}

describe('real sizes', () => {
  for (const n of [0, 1, 6, 9]) {
    it(`every screen renders with ${n} workspaces and empty lists`, () => {
      const data = n === 6 ? { ...withWorkspaces(6), workspaces: [...withWorkspaces(5).workspaces, { id: 'thesis', name: 'Thesis', short: 'TH', sub: 'Added', memGb: 0.2, windows: [] }] } : withWorkspaces(n)
      const useData = (screen: Screen) => useDemo(screen, data)
      for (const s of SCREENS) {
        expect(() => renderToString(createElement(Variant, { initialScreen: s.id, embed: false, useData })), s.id).not.toThrow()
      }
    })
  }
})

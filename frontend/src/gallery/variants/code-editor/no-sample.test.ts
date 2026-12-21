import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SCREENS, initialState, viewOf } from '../../demo'
import { badSampleImportsIn } from '../../noSample'
import { SAMPLE_DATA, type DemoData } from '../../sample'
import { useDemo } from '../../useDemo'
import CodeEditor from './index'

describe('code-editor reads data only through its hook', () => {
  it('imports nothing but types and layout helpers from sample.ts', () => {
    const files = import.meta.glob('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
    expect(badSampleImportsIn(files)).toEqual([])
  })

  const added = { id: 'thesis', name: 'Thesis', short: 'THS', sub: 'Writing', memGb: 0.8, windows: [{ app: 'Chrome', title: 'Draft', memGb: 0.4, mode: 'live' as const }] }
  const sizes: Record<string, DemoData> = {
    'sample plus an added workspace, no mail, events or runs': {
      ...SAMPLE_DATA, workspaces: [...SAMPLE_DATA.workspaces, added], mail: [], events: [], week: [], free: [], runs: [], cooldowns: [], notes: [],
    },
    'no workspaces and nothing else': {
      ...SAMPLE_DATA, workspaces: [], todos: [], savedTabs: {} as DemoData['savedTabs'], mail: [], events: [], week: [], free: [], runs: [], notes: [], reviews: [], attempts: [], patterns: [], accounts: [], jobs: [], cooldowns: [], status: [], suggested: [], tokens14d: [], noteCommits: [], backlinks: [],
    },
    'nine workspaces': {
      ...SAMPLE_DATA, workspaces: [...SAMPLE_DATA.workspaces, ...[1, 2, 3, 4].map((i) => ({ ...added, id: `w${i}`, name: `Extra ${i}` }))],
    },
  }

  for (const [name, data] of Object.entries(sizes)) {
    it(`renders every screen: ${name}`, () => {
      for (const sc of SCREENS) {
        const state = initialState(sc.id, data)
        const useData = () => ({ ...useDemo(sc.id), state, view: viewOf(state) })
        expect(() => renderToString(createElement(CodeEditor, { initialScreen: sc.id, embed: false, useData })), sc.id).not.toThrow()
      }
    })
  }
})

// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as f from './fixtures'
import type { Demo } from '../gallery/useDemo'

vi.mock('../api', () => ({
  getWorkspaces: async () => f.WORKSPACES,
  getNodes: async () => f.NODES,
  getWindows: async () => f.WINDOWS,
  getWorkspaceItems: async (id: number) => f.ITEMS[id] ?? [],
  getLinks: async (id: number) => f.LINKS[id] ?? [],
  getTasks: async () => f.TASKS,
  getMail: async () => {
    throw new Error('mail down')
  },
  getWeek: async () => f.WEEK,
  getNotes: async () => f.NOTES_INDEX,
  getNote: async (path: string) => f.NOTE_DOCS.find((d) => d.path === path),
  getNoteHistory: async () => ({ ok: true, count: 0, last_ms: null, recent: [] }),
  getPrep: async () => f.PREP,
  getPractice: async () => f.PRACTICE,
  getModels: async () => f.MODELS,
  getUsage: async () => f.USAGE,
  getStatus: async () => f.STATUS,
  getStoryCheck: async () => f.STORY,
  getSuggestions: async () => f.SUGGESTIONS,
  getSpotify: async () => f.SPOTIFY,
  getSettings: async () => ({}),
  getPrepSyncPreview: async () => ({ changes: [], write: true }),
}))

import { notePreviewPages, useLive } from './useLive'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('useLive', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows the API data, and one failing route does not block the others', async () => {
    let live: Demo | null = null
    const Probe = () => {
      live = useLive('today')
      return null
    }
    const root = createRoot(document.createElement('div'))
    await act(async () => {
      root.render(createElement(Probe))
    })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })
    const d = live as unknown as Demo
    expect(d.view.todos.map((t) => t.text)).toEqual(['Run the ablation', 'Write the plan', 'Someday thing'])
    expect(d.view.workspaces.map((w) => w.id)).toEqual(['research', 'realtorch', 'side-quest'])
    expect(d.state.data.mail).toEqual([])
    expect(d.state.data.notes.length).toBe(2)
    expect(d.state.data.accounts.length).toBe(3)
    await act(async () => root.unmount())
  })
})

it('includes a selected older note without increasing the number of reads', () => {
  const pages = Array.from({ length: 20 }, (_, i) => ({ ...f.NOTES_INDEX.pages[0], path: String(i), mtime_ms: i }))
  const index = { ...f.NOTES_INDEX, week: '1', pages }
  const chosen = notePreviewPages(index, '0')
  expect(chosen).toHaveLength(12)
  expect(chosen.slice(0, 3).map(p => p.path)).toEqual(['1', '0', '19'])
  expect(pages[0].path).toBe('0')
})

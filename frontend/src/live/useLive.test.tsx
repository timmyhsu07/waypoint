// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as f from './fixtures'
import type { Demo } from '../gallery/useDemo'

const saves = vi.hoisted(() => [] as unknown[][])
vi.mock('../api', () => ({
  NoteChanged: class extends Error {},
  saveNote: async (...a: unknown[]) => {
    saves.push(a)
    return { version: 'next' }
  },
  getWorkspaces: async () => f.WORKSPACES,
  getNodes: async () => f.NODES,
  getWindows: async () => f.WINDOWS,
  getWorkspaceItems: async (id: number) => f.ITEMS[id] ?? [],
  getLinks: async (id: number) => f.LINKS[id] ?? [],
  // As the server does: the open ones here, today's done ones with Today.
  getTasks: async () => f.TASKS,
  getToday: async () => ({ done_today: [{ ...f.TASKS[1], id: 99, status: 'done' }] }),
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

import { useHub, type Hub } from '../gallery/kit/hub'
import { loadOf } from '../gallery/kit/hubLive'
import { notePreviewPages, useLive } from './useLive'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('useLive', () => {
  afterEach(() => vi.restoreAllMocks())

  it('gives the round 5 hub real windows, closed ones too, and saves a note as the file text it loaded', async () => {
    let hub: Hub | null = null
    const Probe = () => {
      hub = useHub(useLive('notes'))
      return null
    }
    const root = createRoot(document.createElement('div'))
    const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))))
    await act(async () => root.render(createElement(Probe)))
    await settle()
    const h = () => hub as unknown as Hub
    expect(h().workspaces.find((w) => w.id === 'research')?.windows.map((w) => [w.key, w.status])).toEqual([['1', 'open'], ['2', 'asleep'], ['3', 'closed']])
    expect(h().pages).toHaveLength(f.NOTES_INDEX.pages.length)
    const doc = f.NOTE_DOCS.find((d) => d.path === h().page.id)!
    expect(h().page).toMatchObject({ md: doc.text, loaded: true, rev: 1 })
    await act(async () => h().savePage(doc.path, `${doc.text}x`, 1))
    await settle()
    expect(saves).toEqual([[doc.path, `${doc.text}x`, doc.version]])
    expect(h().page.state).toBe('saved')
    // An edit that started from another text of the file is held back, not written.
    await act(async () => h().savePage(doc.path, 'older', 0))
    await settle()
    expect(saves).toHaveLength(1)
    expect(h().fileDiffers(doc.path)).toBe(true)
    await act(async () => root.unmount())
  })

  it('keeps a to do finished today on the list, so it can be reopened', async () => {
    let d: ReturnType<typeof useLive> | null = null
    const Probe = () => {
      d = useLive('today')
      return null
    }
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(createElement(Probe)))
    await act(async () => void (await new Promise((r) => setTimeout(r, 20))))
    const seen = (d as unknown as ReturnType<typeof useLive>).state
    expect(seen.done['99']).toBe(true)
    expect(seen.data.todos.map((t) => t.id)).toEqual([...f.TASKS.map((t) => String(t.id)), '99'])
    await act(async () => root.unmount())
  })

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
    expect(d.view.todos.map((t) => t.text)).toEqual(['Run the ablation', 'Write the plan', 'Someday thing', 'Write the plan'])
    expect(d.view.workspaces.map((w) => w.id)).toEqual(['research', 'realtorch', 'side-quest'])
    expect(d.state.data.mail).toEqual([])
    // An empty Inbox that failed is not the same as one that loaded empty.
    expect([loadOf(d, 'mail'), loadOf(d, 'todos')]).toEqual(['failed', 'ready'])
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

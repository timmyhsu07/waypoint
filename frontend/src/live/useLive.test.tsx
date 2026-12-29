// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as f from './fixtures'
import type { Demo } from '../gallery/useDemo'
import type { LiveQuery } from './fakeLive'

const saves = vi.hoisted(() => [] as unknown[][])
/** getWeek and setEventDone, replaced by the calendar tests. */
const cal = vi.hoisted(() => ({ week: null as null | ((start: string, days: number) => unknown), marked: [] as unknown[][] }))
/** Every read of GET /api/live. */
/** `hold` keeps the next answer back until it settles. */
const live = vi.hoisted(() => ({ asked: [] as LiveQuery[], down: false, hold: null as Promise<void> | null }))
vi.mock('../api', async () => {
  const routes = {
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
  getWeek: async (start: string, days: number) => (cal.week ? cal.week(start, days) : f.WEEK),
  setEventDone: async (event: { id: string }, done: boolean) => void cal.marked.push([event.id, done]),
  getNotes: async () => f.NOTES_INDEX,
  getNote: async (path: string) => f.NOTE_DOCS.find((d) => d.path === path),
  getNoteHistory: async () => ({ ok: true, count: 0, last_ms: null, recent: [] }),
  getPrep: async () => f.PREP,
  getPractice: async () => f.PRACTICE,
  getModels: async () => f.MODELS,
  getUsage: async () => f.USAGE,
  getStatus: async () => f.STATUS,
  getSync: async () => f.SYNC,
  getStoryCheck: async () => f.STORY,
  getSuggestions: async () => f.SUGGESTIONS,
  getSpotify: async () => f.SPOTIFY,
  getSettings: async () => ({}),
  getHiddenEvents: async () => [],
  getNoteDues: async () => [],
  getPrepSyncPreview: async () => ({ changes: [], write: true }),
  }
  const { answerOf } = await import('./fakeLive')
  return { ...routes, getLive: async (q: LiveQuery) => {
    live.asked.push(q)
    if (live.down) throw new Error('down')
    const { hold } = live
    live.hold = null
    const answer = await answerOf(routes, q)
    await hold
    return answer
  } }
})

import { openOld } from '../gallery/kit/blank'
import { useHub, type Hub } from '../gallery/kit/hub'
import { loadOf } from '../gallery/kit/hubLive'
import { staleOf } from '../gallery/kit/liveMore'
import { notePreviewPages } from './notePages'
import { shownWeeks, useLive } from './useLive'
import { mondayKey } from './actions'
import { eventKey } from '../gallery/demo'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('useLive', () => {
  afterEach(() => (openOld(false), void vi.restoreAllMocks()))

  it('gives the round 5 hub real windows, closed ones too, and saves a note as the file text it loaded', async () => {
    openOld(true)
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

/** Back to the window, 11 s after the last read: within 10 s nothing is read. */
let ahead = 0
const realNow = Date.now.bind(Date)
const comeBack = () => {
  ahead += 11_000
  vi.spyOn(Date, 'now').mockImplementation(() => realNow() + ahead)
  window.dispatchEvent(new Event('focus'))
}
afterEach(() => void (ahead = 0))

describe('useLive: one read (S1)', () => {
  const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))))
  const mount = async () => {
    live.asked.length = 0
    let shown: Demo | null = null
    let renders = 0
    const Probe = () => {
      shown = useLive('today')
      renders++
      return null
    }
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(createElement(Probe)))
    await settle()
    return { d: () => shown as unknown as Demo, renders: () => renders, stop: () => act(async () => root.unmount()) }
  }
  const run = async (what: () => unknown) => {
    await act(async () => void (await what()))
    await settle()
  }
  afterEach(() => void (live.down = false))

  it('reads every group once, and again only what the page does not have', async () => {
    const t = await mount()
    // Models asks the accounts' CLIs, so the first time it comes by itself.
    expect(live.asked.map((q) => [q.groups.length, q.have.length])).toEqual([[10, 0], [1, 0]])
    await run(() => window.dispatchEvent(new Event('focus')))
    expect(live.asked).toHaveLength(2)
    await run(comeBack)
    expect(live.asked).toHaveLength(3)
    expect([live.asked[2].groups.length, live.asked[2].have.length]).toEqual([11, 10]) // mail's route fails
    // A small reload is not a full read: coming back later still reads.
    await run(() => t.d().reload?.(['todos']))
    await run(comeBack)
    expect(live.asked).toHaveLength(5)
    await t.stop()
  })

  it('redraws nothing when nothing changed, and once when something did', async () => {
    const t = await mount()
    // Settings carry the timer: a running one moves by itself, a stopped one doesn't.
    const before = t.renders()
    await run(comeBack)
    expect(t.renders()).toBe(before)
    const title = f.TASKS[0].title
    f.TASKS[0].title = 'Another title'
    try {
      await run(comeBack)
      expect(t.d().view.todos[0].text).toBe('Another title')
      expect(t.renders()).toBe(before + 1)
    } finally {
      f.TASKS[0].title = title
    }
    await t.stop()
  })

  it('does not call a group failed when a later read of it was faster', async () => {
    const t = await mount()
    const title = f.TASKS[0].title
    let free = () => {}
    live.hold = new Promise<void>((r) => (free = r))
    try {
      // The slow read finds nothing new and sends no parts; meanwhile the to dos change and a fast one brings them.
      await run(() => void t.d().reload?.(['todos']))
      f.TASKS[0].title = 'Another title'
      await run(() => t.d().reload?.(['todos']))
      await run(free)
      expect(t.d().view.todos[0].text).toBe('Another title')
      expect(staleOf(t.d(), 'todos')).toBeNull()
    } finally {
      f.TASKS[0].title = title
    }
    await t.stop()
  })

  it('keeps what it has when the backend is down, says how old it is, and catches up', async () => {
    const t = await mount()
    live.down = true
    await run(comeBack)
    expect(t.d().view.todos.length).toBeGreaterThan(0)
    expect(staleOf(t.d(), 'todos')?.text).toBe('Updated just now')
    live.down = false
    await run(comeBack)
    expect(staleOf(t.d(), 'todos')).toBeNull()
    await t.stop()
  })

  it('a reload after an action redraws even when the server says the same', async () => {
    const t = await mount()
    const id = t.d().view.todos[0].id
    await run(() => t.d().act({ type: 'toggleTodo', id }))
    expect(t.d().state.done[id]).toBe(true)
    await run(() => t.d().reload?.(['todos']))
    expect(live.asked.at(-1)?.groups).toEqual(['todos'])
    expect(t.d().state.done[id]).toBe(false)
    await t.stop()
  })
})

describe('useLive: other weeks', () => {
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const plus = (date: string, n: number) => {
    const d = new Date(`${date}T12:00:00`)
    return key(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))
  }
  const calls: [string, number][] = []
  const done = new Set<string>()
  let fail = false
  const event = (id: string, summary: string, date: string, from: string, over: object = {}) => ({
    ...f.WEEK.days[0].events[0], id, summary, start: `${date}T${from}:00:00`, end: `${date}T${from}:45:00`, done: done.has(id), ...over,
  })
  /** Every week has the same weekly event on Wednesday, one instance id per date. */
  const answer = (start: string, days: number) => ({
    start,
    next_event: null,
    days: Array.from({ length: days }, (_, i) => {
      const date = plus(start, i)
      return { date, events: new Date(`${date}T12:00:00`).getDay() === 3 ? [event(`w-${date}`, 'Weekly', date, '10')] : [] }
    }),
  })
  const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))))
  const mount = async () => {
    calls.length = 0
    cal.marked.length = 0
    done.clear()
    fail = false
    cal.week = (start, days) => {
      calls.push([start, days])
      if (fail) throw new Error('down')
      return answer(start, days)
    }
    let live: Demo | null = null
    const Probe = () => {
      live = useLive('calendar')
      return null
    }
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(createElement(Probe)))
    await settle()
    const d = () => live as unknown as Demo
    const run = async (what: () => unknown) => {
      await act(async () => void (await what()))
      await settle()
    }
    const thisWeek = mondayKey(d().state.data.now)
    return { d, run, thisWeek, next: plus(thisWeek, 7), stop: () => act(async () => root.unmount()) }
  }
  const others = () => calls.filter(([start]) => start !== mondayKey(Date.now()))

  afterEach(() => void (cal.week = null))

  it('asks for another week once and keeps it', async () => {
    const t = await mount()
    expect(others()).toEqual([])
    await t.run(() => t.d().nextWeek())
    expect(others()).toEqual([[t.next, 7]])
    expect(t.d().view.week).toMatchObject({ state: 'ready', events: [{ title: 'Weekly', week: t.next }] })
    await t.run(() => t.d().prevWeek())
    await t.run(() => t.d().nextWeek())
    expect(others()).toHaveLength(1)
    // Refreshed on focus only while it is on screen.
    await t.run(comeBack)
    expect(others()).toHaveLength(2)
    fail = true
    await t.run(comeBack)
    expect(t.d().view.week).toMatchObject({ state: 'ready', events: [{ title: 'Weekly' }] })
    fail = false
    await t.run(() => t.d().prevWeek())
    calls.length = 0
    await t.run(comeBack)
    expect(others()).toEqual([])
    await t.stop()
  })

  it('asks for a month in one request of six weeks', async () => {
    const t = await mount()
    calls.length = 0
    await t.run(() => t.d().setCalView('month'))
    const shown = shownWeeks({ weekOffset: 0, calView: 'month', miniMonth: 0 }, Date.now())
    expect(calls).toEqual([[shown[0], 42]])
    expect(Object.keys(t.d().state.data.otherWeeks ?? {}).sort()).toEqual(shown.filter((k) => k !== t.thisWeek))
    expect(t.d().view.miniMonth.cells.filter((c) => c.dot).length).toBeGreaterThan(3)
    await t.stop()
  })

  it('marks a failed week and asks again when it is opened again', async () => {
    const t = await mount()
    fail = true
    await t.run(() => t.d().nextWeek())
    expect(t.d().view.week).toMatchObject({ state: 'failed', events: [] })
    expect(others()).toHaveLength(1)
    fail = false
    await t.run(() => t.d().prevWeek())
    await t.run(() => t.d().nextWeek())
    expect(others()).toHaveLength(2)
    expect(t.d().view.week.state).toBe('ready')
    await t.stop()
  })

  it('dates what is shown when a reload fails, and Retry brings it up to date, the failed other week too', async () => {
    const t = await mount()
    expect(staleOf(t.d(), 'week')).toBeNull()
    fail = true
    await t.run(() => t.d().nextWeek())
    await t.run(() => t.d().reload?.(['week']))
    expect(t.d().loads?.week).toBe('ready')
    const stale = staleOf(t.d(), 'week')
    expect(stale?.text).toBe('Updated just now')
    // Mail never loaded at all, so there is nothing to date.
    expect(staleOf(t.d(), 'mail')).toBeNull()
    fail = false
    await t.run(() => stale?.retry())
    expect(staleOf(t.d(), 'week')).toBeNull()
    expect(t.d().view.week).toMatchObject({ state: 'ready', events: [{ title: 'Weekly' }] })
    await t.stop()
  })

  it('picks an event of another week', async () => {
    const t = await mount()
    await t.run(() => t.d().nextWeek())
    await t.run(() => t.d().pickEvent(eventKey(t.d().view.week.events[0])))
    expect(t.d().view.pickedEvent).toMatchObject({ title: 'Weekly', week: t.next, done: false })
    await t.stop()
  })

  it('marks the same weekly event done only in the week it is in', async () => {
    const t = await mount()
    const mine = eventKey(t.d().view.week.events[0])
    await t.run(() => t.d().nextWeek())
    const theirs = eventKey(t.d().view.week.events[0])
    expect(theirs).not.toBe(mine)
    const id = `w-${plus(t.next, 2)}`
    await t.run(() => t.d().toggleEventDone(theirs))
    expect(cal.marked).toEqual([[id, true]])
    done.add(id)
    await t.run(comeBack)
    expect([t.d().state.eventDone[theirs], t.d().state.eventDone[mine]]).toEqual([true, false])
    await t.stop()
  })
})

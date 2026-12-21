// ST-F2: useLive(), the gallery's hook on real data (read side). It returns what useDemo() returns, but the state's
// `data` comes from the API. Actions stay the demo ones until ST-F4. Nothing is logged: titles, subjects, URLs and
// note text live only in the returned state.

import { useCallback, useEffect, useRef } from 'react'
import * as api from '../api'
import type { Demo } from '../gallery/useDemo'
import { useDemo } from '../gallery/useDemo'
import type { Screen } from '../gallery/demo'
import type { DemoData } from '../gallery/sample'
import {
  emptyData, toInternships, toMail, toModels, toNotes, toPrep, toStats, toStatus, toTodos, toTracks, toWeekData,
  toWorkspaceData,
} from './toData'

const REFRESH_MS = 60_000
const CLOCK_MS = 30_000
const NOTES_READ = 12

type Part = Partial<DemoData>

const settled = async <T,>(list: Promise<T>[]): Promise<T[]> =>
  (await Promise.allSettled(list)).flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))

const mondayKey = (now: number) => {
  const d = new Date(now)
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`
}

/** One loader per group of fields. Each is independent: a failing route rejects only its own group. */
const LOADERS: ((now: number) => Promise<Part>)[] = [
  async () => {
    const [workspaces, nodes, windows] = await Promise.all([api.getWorkspaces(), api.getNodes(), api.getWindows()])
    const items: Record<number, api.WorkspaceItem[]> = {}
    const links: Record<number, api.LinkRow[]> = {}
    await Promise.allSettled([
      ...workspaces.map(async (w) => void (items[w.id] = await api.getWorkspaceItems(w.id))),
      ...nodes.map(async (n) => void (links[n.id] = await api.getLinks(n.id))),
    ])
    return toWorkspaceData({ workspaces, nodes, windows, items, links })
  },
  async (now) => toTodos(await api.getTasks('open'), now),
  async (now) => toMail(await api.getMail('all'), now),
  async (now) => toWeekData(await api.getWeek(mondayKey(now), 7), now),
  async (now) => {
    const [index, nodes] = await Promise.all([api.getNotes(), api.getNodes()])
    const pages = [...index.pages].sort((a, b) => (a.path === index.week ? -1 : b.path === index.week ? 1 : b.mtime_ms - a.mtime_ms)).slice(0, NOTES_READ)
    const docs = await settled(pages.map((p) => api.getNote(p.path)))
    const history = docs[0] ? await api.getNoteHistory(docs[0].path).catch(() => null) : null
    return toNotes({ index, docs, history, nodes, now })
  },
  async (now) => {
    const [prep, practice] = await Promise.all([api.getPrep(), api.getPractice()])
    return toPrep(prep, practice, now)
  },
  async (now) => {
    const [models, usage] = await Promise.all([api.getModels(), api.getUsage(14)])
    return toModels(models, usage, now)
  },
  async () => ({ status: toStatus(await api.getStatus()) }),
  async (now) => {
    const [check, suggestions] = await Promise.all([api.getStoryCheck(), api.getSuggestions()])
    return toInternships(check, suggestions, now)
  },
  async () => toTracks(await api.getSpotify()),
]

export function useLive(initialScreen: Screen = 'map'): Demo {
  const demo = useDemo(initialScreen, emptyData())
  const { act } = demo
  const alive = useRef(true)
  const acc = useRef<DemoData>(emptyData())

  const load = useCallback(async () => {
    const now = Date.now()
    acc.current = { ...acc.current, now }
    act({ type: 'data', data: { now } })
    await Promise.allSettled(
      LOADERS.map(async (loader) => {
        const part = await loader(now)
        if (!alive.current) return
        acc.current = { ...acc.current, ...part }
        act({ type: 'data', data: { ...part, stats: toStats(acc.current) } })
      }),
    )
  }, [act])

  useEffect(() => {
    alive.current = true
    const first = window.setTimeout(() => void load(), 0)
    const clock = window.setInterval(() => {
      const now = Date.now()
      acc.current = { ...acc.current, now }
      act({ type: 'data', data: { now } })
    }, CLOCK_MS)
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, REFRESH_MS)
    const onFocus = () => void load()
    window.addEventListener('focus', onFocus)
    return () => {
      alive.current = false
      window.clearTimeout(first)
      window.clearInterval(clock)
      window.clearInterval(tick)
      window.removeEventListener('focus', onFocus)
    }
  }, [load, act])

  return demo
}

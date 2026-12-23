import { SelectionContext } from '../styles/selections'
import { usePrepDraft } from '../styles/drafts'
// ST-F2, ST-F4: useLive(), the gallery's hook on real data. It returns what useDemo() returns, but the state's `data`
// comes from the API and the actions that touch real data call their routes (live/actions.ts); the UI-only ones stay
// the demo ones. Nothing is logged: titles, subjects, URLs and note text live only in the returned state.

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import * as api from '../api'
import { post } from '../shell'
import type { LiveHub, Loads } from '../gallery/kit/hubLive'
import type { Env, Group } from './actions'
import { makeLiveActions, mondayKey, weekEvents } from './actions'
import { createNotesStore } from './hubNotes'
import { makeHubWork } from './hubWork'
import { flusher } from '../flush'
import { leftS, timerFrom } from '../timer'
import type { ServerState } from '../gallery/demo'
import type { Demo } from '../gallery/useDemo'
import { useDemo } from '../gallery/useDemo'
import type { Screen } from '../gallery/demo'
import type { DemoData } from '../gallery/sample'
import {
  emptyData, emptyIds, workspaceIds, toInternships, toMail, toModels, toNotes, toPrep, toStats, toStatus, toTodos, toTracks, toWeekData,
  toWorkspaceData,
} from './toData'

const REFRESH_MS = 60_000
const CLOCK_MS = 30_000
const NOTES_READ = 12

/** Include the open note even if it is older than the recent preview list. */
export function notePreviewPages(index: api.NotesIndex, selected?: string) {
  const rank = (path: string) => path === index.week ? 0 : path === selected ? 1 : 2
  return [...index.pages].sort((a, b) => rank(a.path) - rank(b.path) || b.mtime_ms - a.mtime_ms).slice(0, NOTES_READ)
}

type Part = Partial<DemoData>

const settled = async <T,>(list: Promise<T>[]): Promise<T[]> =>
  (await Promise.allSettled(list)).flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))

import type { Ids } from './toData'

type Loaded = Part & { eventDone?: Record<string, boolean>; server?: ServerState; ids?: Partial<Ids>; notesIndex?: { index: api.NotesIndex; nodes: api.NodeRow[] } }

/** One loader per group of fields. Each is independent: a failing route rejects only its own group. */
const LOADERS: Record<Group, (now: number, selectedNote?: string) => Promise<Loaded>> = {
  workspaces: async () => {
    const [workspaces, nodes, windows] = await Promise.all([api.getWorkspaces(), api.getNodes(), api.getWindows()])
    const items: Record<number, api.WorkspaceItem[]> = {}
    const links: Record<number, api.LinkRow[]> = {}
    await Promise.allSettled([
      ...workspaces.map(async (w) => void (items[w.id] = await api.getWorkspaceItems(w.id))),
      ...nodes.map(async (n) => void (links[n.id] = await api.getLinks(n.id))),
    ])
    return { ...toWorkspaceData({ workspaces, nodes, windows, items, links }), ids: workspaceIds({ workspaces, nodes, windows, items, links }) }
  },
  // Today's done ones too, so a mistaken tick can be undone; without them the open ones still show.
  todos: async (now) => {
    const [open, done] = await Promise.all([api.getTasks('open'), api.getToday().then((t) => t.done_today, () => [])])
    return toTodos([...open, ...done.filter((t) => !open.some((o) => o.id === t.id))], now)
  },
  mail: async (now) => toMail(await api.getMail('all'), now),
  week: async (now) => {
    const week = await api.getWeek(mondayKey(now), 7)
    const events = weekEvents(week, now)
    return {
      ...toWeekData(week, now),
      eventDone: Object.fromEntries(events.map((e) => [e.key, !!e.raw.done])),
      ids: { events: Object.fromEntries(events.map((e) => [e.key, { calendar_id: e.raw.calendar_id, id: e.raw.id }])) },
    }
  },
  notes: async (now, selectedNote) => {
    const [index, nodes] = await Promise.all([api.getNotes(), api.getNodes()])
    const pages = notePreviewPages(index, selectedNote)
    const docs = await settled(pages.map((p) => api.getNote(p.path)))
    const history = docs[0] ? await api.getNoteHistory(docs[0].path).catch(() => null) : null
    return { ...toNotes({ index, docs, history, nodes, now }), notesIndex: { index, nodes } }
  },
  prep: async (now) => {
    const [prep, practice] = await Promise.all([api.getPrep(), api.getPractice()])
    const write = await api.getPrepSyncPreview().then((p) => p.write, () => undefined)
    const startedS = practice.running && practice.started_ms !== null ? Math.max(0, Math.round((now - practice.started_ms) / 1000)) : null
    return { ...toPrep(prep, practice, now), server: { practice: { running: practice.running, startedS }, ...(write === undefined ? {} : { writeBack: write }) } }
  },
  models: async (now) => {
    const [models, usage] = await Promise.all([api.getModels(), api.getUsage(14)])
    return { ...toModels(models, usage, now), server: { keySaved: models.providers.some((p) => p.id === 'anthropic' && p.connected) } }
  },
  status: async () => ({ status: toStatus(await api.getStatus()) }),
  internships: async (now) => {
    const [check, suggestions] = await Promise.all([api.getStoryCheck(), api.getSuggestions()])
    return { ...toInternships(check, suggestions, now), ids: { suggestions: suggestions.map((x) => x.id) } }
  },
  tracks: async () => toTracks(await api.getSpotify()),
  timer: async (now) => {
    const t = timerFrom((await api.getSettings()).timer, now)
    return { server: { focus: { running: t.state === 'running', paused: t.state === 'paused', leftS: leftS(t, now), what: t.task?.title ?? null } } }
  },
}
const ALL = Object.keys(LOADERS) as Group[]

export function useLive(initialScreen: Screen = 'map'): Demo {
  const selections = useContext(SelectionContext)
  const demo = useDemo(initialScreen, emptyData())
  const [prepUrl, setPrepUrl] = usePrepDraft()
  const { act } = demo
  const state = useMemo(() => ({ ...demo.state, prepUrl }), [demo.state, prepUrl])
  const alive = useRef(true)
  const acc = useRef<DemoData>(emptyData())
  const idsRef = useRef<Ids>(emptyIds())

  const [loads, setLoads] = useState<Loads>({})
  const notesRef = useRef<ReturnType<typeof createNotesStore> | null>(null)

  /** Loads the groups (all by default). A load is fresh: what the reducer kept on top of the data is dropped. */
  const load = useCallback(
    async (groups: Group[] = ALL) => {
      const now = Date.now()
      acc.current = { ...acc.current, now }
      act({ type: 'data', data: { now } })
      await Promise.allSettled(
        groups.map(async (group) => {
          const got = await LOADERS[group](now, selections?.values.notes).catch((e) => {
            // Only a group that never loaded is shown as failed; later failures keep the last good data.
            if (alive.current) setLoads((x) => (x[group] ? x : { ...x, [group]: 'failed' }))
            throw e
          })
          if (!alive.current) return
          const { eventDone, server, ids, notesIndex, ...part } = got
          setLoads((x) => (x[group] === 'ready' ? x : { ...x, [group]: 'ready' }))
          if (notesIndex) notesRef.current?.setIndex(notesIndex.index, notesIndex.nodes)
          if (ids) idsRef.current = { ...idsRef.current, ...ids }
          acc.current = { ...acc.current, ...part }
          act({ type: 'data', data: { ...part, stats: toStats(acc.current) }, fresh: true, eventDone, server })
        }),
      )
    },
    [act, selections],
  )

  const latest = useRef(state)
  useEffect(() => {
    latest.current = state
  })
  const env = useMemo<Env>(() => ({
    get: () => latest.current,
    ids: () => idsRef.current,
    act: action => {
      if (action.type === 'prepUrl') setPrepUrl(action.text)
      else act(action)
    },
  }), [act, setPrepUrl])
  const overrides = useMemo(() => makeLiveActions(api, { post }, (groups) => load(groups), env), [load, env])
  /** Build 0.11 (DEC3): what the round 5 designs' hub does on real data. */
  const hub = useMemo<LiveHub>(() => ({
    work: makeHubWork(api, { post }, (groups) => load(groups), env),
    notes: createNotesStore({ api, say: (verb, what) => env.act({ type: 'act', verb, what }), now: () => Date.now(), reload: (groups) => load(groups) }),
  }), [load, env])
  useEffect(() => {
    notesRef.current = hub.notes
    // A page typed a moment before the window hides or the app quits is still saved.
    return flusher.on(() => hub.notes.flush())
  }, [hub])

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

  return useMemo(() => ({ ...demo, ...overrides, state, setPrepUrl, live: true as boolean, hub, loads }), [demo, overrides, state, setPrepUrl, hub, loads])
}

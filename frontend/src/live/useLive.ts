import { SelectionContext } from '../styles/selections'
import { usePrepDraft } from '../styles/drafts'
// ST-F2, ST-F4: useLive(), the gallery's hook on real data. It returns what useDemo() returns, but the state's `data`
// comes from the API and the actions that touch real data call their routes (live/actions.ts); the UI-only ones stay
// the demo ones. Nothing is logged: titles, subjects, URLs and note text live only in the returned state.

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import * as api from '../api'
import { openUrl, post } from '../shell'
import type { LiveHub, Loads } from '../gallery/kit/hubLive'
import type { Env, Group } from './actions'
import { makeLiveActions, mondayKey, weekEvents } from './actions'
import { loadedNow, loadFailed, type Fresh } from './freshness'
import { createHubMore } from './hubMore'
import { createNotesStore } from './hubNotes'
import { makeHubWork } from './hubWork'
import { flusher } from '../flush'
import { leftS, timerFrom } from '../timer'
import type { DemoState, ServerState } from '../gallery/demo'
import type { Demo } from '../gallery/useDemo'
import { useDemo } from '../gallery/useDemo'
import type { Screen } from '../gallery/demo'
import type { DemoData } from '../gallery/sample'
import {
  emptyData, emptyIds, workspaceIds, toInternships, toMail, toModels, toNotes, toPrep, toPrepSync, toStats, toStatus, toTodos, toTracks, toWeekData,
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
    const { done, ids } = calCache(week, now)
    return { ...toWeekData(week, now), eventDone: done, ids: { events: ids } }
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
    const preview = await api.getPrepSyncPreview().catch(() => null)
    const startedS = practice.running && practice.started_ms !== null ? Math.max(0, Math.round((now - practice.started_ms) / 1000)) : null
    return { ...toPrep(prep, practice, now), prepSync: toPrepSync(preview), server: { practice: { running: practice.running, startedS }, ...(preview ? { writeBack: preview.write } : {}) } }
  },
  models: async (now) => {
    const [models, usage] = await Promise.all([api.getModels(), api.getUsage(30)])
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

/** The Monday `days` days on from `now`'s date. */
const mondayAfter = (now: number, days: number) => {
  const d = new Date(now)
  return mondayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime())
}

type CalShown = Pick<DemoState, 'weekOffset' | 'calView' | 'miniMonth'>

/** The Mondays the Calendar shows: the week stepped to, or the six of the month grid. This week can be one of them. */
export function shownWeeks({ weekOffset, calView, miniMonth }: CalShown, now: number): string[] {
  if (calView !== 'month') return [mondayAfter(now, 7 * weekOffset)]
  const d = new Date(now)
  const first = new Date(d.getFullYear(), d.getMonth() + miniMonth, 1).getTime()
  return Array.from({ length: 6 }, (_, i) => mondayAfter(first, 7 * i))
}

/** What an event needs to be shown done and marked, for one week. */
type CalCache = { done: Record<string, boolean>; ids: Ids['events'] }

function calCache(week: api.Week, now: number, monday?: string): CalCache {
  const events = weekEvents(week, now, monday)
  return {
    done: Object.fromEntries(events.map((e) => [e.key, !!e.raw.done])),
    ids: Object.fromEntries(events.map((e) => [e.key, { calendar_id: e.raw.calendar_id, id: e.raw.id, ...(monday ? { week: monday } : {}) }])),
  }
}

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
  const [fresh, setFresh] = useState<Fresh>({})
  const notesRef = useRef<ReturnType<typeof createNotesStore> | null>(null)

  const latest = useRef(state)
  useEffect(() => {
    latest.current = state
  })

  // ---- the calendar's other weeks: cached by Monday in `data.otherWeeks`
  /** The reducer keeps one map of done events and one of ids, so this week's and every other week's are kept together. */
  const thisCal = useRef<CalCache>({ done: {}, ids: {} })
  const otherCal = useRef<Record<string, CalCache>>({})
  /** The request each week is waiting on: never two at once for one week. */
  const flying = useRef(new Map<string, Promise<void>>())
  const allCal = useCallback((): CalCache => {
    const all = [...Object.values(otherCal.current), thisCal.current]
    return { done: Object.assign({}, ...all.map((c) => c.done)), ids: Object.assign({}, ...all.map((c) => c.ids)) }
  }, [])
  const putWeeks = useCallback(
    (weeks: NonNullable<DemoData['otherWeeks']>) => {
      const otherWeeks = { ...acc.current.otherWeeks, ...weeks }
      acc.current = { ...acc.current, otherWeeks }
      const { done, ids } = allCal()
      idsRef.current = { ...idsRef.current, events: ids }
      act({ type: 'data', data: { otherWeeks }, fresh: true, eventDone: done })
    },
    [act, allCal],
  )
  /** One request for `days` days from `start`, kept as the `wanted` weeks. A week that loaded before keeps that on failure. */
  const requestWeeks = useCallback(
    (start: string, days: number, wanted: string[]) => {
      const job = api
        .getWeek(start, days)
        .then(
          (answer) => {
            if (!alive.current) return
            const now = Date.now()
            const weeks: NonNullable<DemoData['otherWeeks']> = {}
            for (const monday of wanted) {
              const next = mondayAfter(new Date(`${monday}T12:00:00`).getTime(), 7)
              const part = { ...answer, start: monday, days: answer.days.filter((d) => d.date >= monday && d.date < next) }
              const { week, allDay = [] } = toWeekData(part, now, monday)
              otherCal.current[monday] = calCache(part, now, monday)
              weeks[monday] = { state: 'ready', events: week, allDay }
            }
            putWeeks(weeks)
          },
          () => {
            if (!alive.current) return
            const lost = wanted.filter((k) => acc.current.otherWeeks?.[k]?.state !== 'ready')
            putWeeks(Object.fromEntries(lost.map((k) => [k, { state: 'failed' as const, events: [], allDay: [] }])))
          },
        )
        .finally(() => wanted.forEach((k) => flying.current.delete(k)))
      wanted.forEach((k) => flying.current.set(k, job))
      return job
    },
    [putWeeks],
  )
  /** Asks for the `wanted` of the shown weeks: in one request, or around the ones already being asked for. */
  const askWeeks = useCallback(
    async (shown: string[], wanted: string[]) => {
      if (wanted.length === 0) return
      if (!shown.some((k) => flying.current.has(k))) return requestWeeks(shown[0], 7 * shown.length, wanted)
      const runs: string[][] = []
      shown.forEach((k, i) => {
        if (!wanted.includes(k)) return
        if (i > 0 && wanted.includes(shown[i - 1])) runs[runs.length - 1].push(k)
        else runs.push([k])
      })
      await Promise.all(runs.map((run) => requestWeeks(run[0], 7 * run.length, run)))
    },
    [requestWeeks],
  )
  /** With the `week` group's reload: the cached other weeks now on screen, and the ones that failed. */
  const refreshWeeks = useCallback(async () => {
    const onScreen = () => shownWeeks(latest.current, Date.now())
    // An answer already on its way may be older than what was just written: wait, then ask again.
    let waits: Promise<void>[]
    while ((waits = onScreen().flatMap((k) => flying.current.get(k) ?? [])).length > 0) await Promise.all(waits)
    if (!alive.current) return
    const shown = onScreen()
    const current = mondayKey(Date.now())
    await askWeeks(shown, shown.filter((k) => k !== current && (acc.current.otherWeeks?.[k]?.state ?? 'loading') !== 'loading'))
  }, [askWeeks])

  const { weekOffset, calView, miniMonth } = state
  const thisMonday = mondayKey(state.data.now)
  // Opening a week or month asks for what is not cached; one that failed is asked again.
  useEffect(() => {
    const shown = shownWeeks({ weekOffset, calView, miniMonth }, latest.current.data.now)
    const wanted = shown.filter((k) => k !== thisMonday && !flying.current.has(k) && acc.current.otherWeeks?.[k]?.state !== 'ready')
    if (wanted.length === 0) return
    putWeeks(Object.fromEntries(wanted.map((k) => [k, { state: 'loading' as const, events: [], allDay: [] }])))
    void askWeeks(shown, wanted)
  }, [weekOffset, calView, miniMonth, thisMonday, putWeeks, askWeeks])

  /** Loads the groups (all by default). A load is fresh: what the reducer kept on top of the data is dropped. */
  const load = useCallback(
    async (groups: Group[] = ALL) => {
      const now = Date.now()
      acc.current = { ...acc.current, now }
      act({ type: 'data', data: { now } })
      await Promise.allSettled([
        ...(groups.includes('week') ? [refreshWeeks()] : []),
        ...groups.map(async (group) => {
          const got = await LOADERS[group](now, selections?.values.notes).catch((e) => {
            // Only a group that never loaded is shown as failed; later failures keep the last good data.
            if (alive.current) {
              setLoads((x) => (x[group] ? x : { ...x, [group]: 'failed' }))
              setFresh((x) => loadFailed(x, group))
            }
            throw e
          })
          if (!alive.current) return
          const { eventDone, server, ids, notesIndex, ...part } = got
          setLoads((x) => (x[group] === 'ready' ? x : { ...x, [group]: 'ready' }))
          setFresh((x) => loadedNow(x, group, now))
          if (notesIndex) notesRef.current?.setIndex(notesIndex.index, notesIndex.nodes)
          if (ids) idsRef.current = { ...idsRef.current, ...ids }
          // This week's done events and ids replace only its own; the other weeks' stay.
          if (group === 'week') thisCal.current = { done: eventDone ?? {}, ids: ids?.events ?? {} }
          const cal = group === 'week' ? allCal() : null
          if (cal) idsRef.current = { ...idsRef.current, events: cal.ids }
          acc.current = { ...acc.current, ...part }
          act({ type: 'data', data: { ...part, stats: toStats(acc.current) }, fresh: true, eventDone: cal?.done ?? eventDone, server })
        }),
      ])
    },
    [act, selections, allCal, refreshWeeks],
  )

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
    more: createHubMore({ api, shell: { post }, openUrl, say: (verb, what) => env.act({ type: 'act', verb, what }), reload: (groups) => load(groups) }),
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

  return useMemo(() => ({ ...demo, ...overrides, state, setPrepUrl, live: true as boolean, hub, loads, fresh, reload: load }), [demo, overrides, state, setPrepUrl, hub, loads, fresh, load])
}

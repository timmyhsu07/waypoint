// ST-F4: useLive()'s actions on the real routes. Each override calls its route (or sends the shell a message), says
// what it did in verbs and counts only (never a title, subject, sender, URL, note text or key), then reloads the
// group of data it changed, so the screen shows the server's state. A route that fails leaves "Couldn't save" plus
// the verb, and reloads too. Nothing here sends mail, writes to Gmail or calls a model on its own.

import type * as Api from '../api'
import type { CalEvent, Week } from '../api'
import { bringBack, clockOf, eventKey } from '../gallery/demo'
import type { AccountTest, DemoAction, DemoState, ReviewResult } from '../gallery/demo'
import type { Demo } from '../gallery/useDemo'
import type { ShellMessage } from '../shell'
import { SOURCES, type SyncId } from '../gallery/kit/sync'
import { slugFrom } from '../prep/labels'
import { parseTask } from '../tasks/parse'
import { CAP_MAX, CAP_MIN } from '../models/labels'
import { jobId } from '../panels/tokens'
import { pause, reset, start, timerFrom } from '../timer'
import { afterClose, afterOpen } from '../workspaces/labels'
import { eventOf, slugOf, toWeekData } from './toData'
import type { Ids } from './toData'

export type ApiLike = typeof Api
export type ShellLike = { post: (m: ShellMessage) => void }
/** One group of fields the loader reads together (see useLive.ts). */
export type Group = 'workspaces' | 'todos' | 'mail' | 'week' | 'notes' | 'prep' | 'models' | 'status' | 'internships' | 'tracks' | 'timer'
export type Reload = (groups: Group[]) => Promise<void>
export type Env = {
  get: () => DemoState
  /** The server ids behind what is shown, from the last load. */
  ids: () => Ids
  act: (a: DemoAction) => void
  /** A typed line that was not saved goes back into its field. */
  unsaved?: (line: string) => void
  /** Pause before a reload after a shell message, so Hammerspoon can push its window list (default 600 ms). */
  wait?: (ms: number) => Promise<void>
}

type Overrides = Partial<Omit<Demo, 'state' | 'act' | 'view' | 'live'>>

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))
/** The item an action meant is gone or changed since the last load. */
class Stale extends Error {}
export const STALE_LINE: [string, string] = ['That item changed;', 'reloaded']
/** With a hint it still counts as solved, as in Mono's Prep. */
const verdictOf = (result: ReviewResult['result']): Pick<Api.AttemptIn, 'verdict' | 'hint'> =>
  result === 'Hint' ? { verdict: 'Accepted', hint: true } : { verdict: result === 'Accepted' ? 'Accepted' : 'Wrong Answer' }
const CAP_MIN_K = CAP_MIN / 1000
export const CAP_MAX_K = CAP_MAX / 1000

export const mondayKey = (now: number) => {
  const d = new Date(now)
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`
}

/** The week's shown events in toWeekData's order, each with the gallery's key and the real event. */
export function weekEvents(week: Week, now: number, monday?: string): { key: string; raw: CalEvent }[] {
  const raw = week.days.flatMap((d) => d.events as CalEvent[]).filter((e) => !e.all_day && !e.declined)
  return toWeekData(week, now, monday).week.flatMap((e, i) => (raw[i] ? [{ key: eventKey(e), raw: raw[i] }] : []))
}

/** After a window action's first reload, when to read again: the Mac takes from 1 s (hide) to several (reopen an app). */
const FOLLOW_MS = [900, 2000, 4500]

/** Reads the groups again a few times, so the page shows what the Mac did; a newer action takes over. */
export function makeFollow(reload: Reload, wait: (ms: number) => Promise<void>) {
  let turn = 0
  return async (groups: Group[]) => {
    const mine = ++turn
    for (const ms of FOLLOW_MS) {
      await wait(ms)
      if (mine !== turn) return
      await reload(groups)
    }
  }
}

export function makeLiveActions(api: ApiLike, shell: ShellLike, reload: Reload, env: Env): Overrides {
  const wait = env.wait ?? sleep
  const follow = makeFollow(reload, wait)
  const say = (verb: string, what = '') => env.act({ type: 'act', verb, what })

  /** S3: what the screen shows before the save is done, and how to take it back. Only the one thing it touched goes
      back, so whatever else changed meanwhile stays. */
  type Patch = (s: DemoState) => Partial<DemoState>
  /** `end` hears whether it was saved, and answers with the way back when there is one to go. */
  type AtOnce = { show: Patch; end: (saved: boolean) => Patch | null }
  /** Each thing with clicks still on their way: what the server has, and the number of the last click. Only that one
      takes it back, and to what the server has, not to what an earlier click showed. */
  const waiting = new Map<string, { has: unknown; last: number; left: number }>()
  function change<V>(key: string, was: V, to: V, set: (v: V) => Patch): AtOnce {
    const w = waiting.get(key) ?? { has: was, last: 0, left: 0 }
    waiting.set(key, w)
    const mine = ++w.last
    w.left++
    return {
      show: set(to),
      end: (saved) => {
        if (saved) w.has = to
        if (--w.left === 0) waiting.delete(key)
        return !saved && mine === w.last ? set(w.has as V) : null
      },
    }
  }
  const ticked = (map: 'done' | 'priority' | 'eventDone', key: string, on: boolean): AtOnce =>
    change<boolean>(`${map} ${key}`, !on, on, (v) => (s) => ({ [map]: { ...s[map], [key]: v } }))

  /** Runs one call; `done` is the verbs-and-counts line; always reloads. A failure's message is never shown. */
  /** Answers whether it was saved. */
  async function run<T>(label: string, groups: Group[], call: () => Promise<T>, done: (r: T) => [string, string] | null, settle = false, atOnce?: AtOnce) {
    let moved = false
    let saved = true
    if (atOnce) env.act({ type: 'atOnce', patch: atOnce.show })
    try {
      const r = await call()
      atOnce?.end(true)
      const line = done(r)
      if (line) say(line[0], line[1])
      if (settle) await wait(600)
      moved = settle
    } catch (e) {
      saved = false
      // The reload can fail too (the backend is away), so the screen goes back by itself.
      const back = atOnce?.end(false)
      if (back) env.act({ type: 'atOnce', patch: back })
      if (e instanceof Stale) say(...STALE_LINE)
      else say("Couldn't save", atOnce ? `${label}, changed back` : label)
    }
    await reload(groups)
    if (moved) void follow(groups)
    return saved
  }
  /** A line that was typed: when it is not saved, its field gets it back. */
  const typed = async (line: string, saving: Promise<boolean>) => {
    if (!(await saving)) env.unsaved?.(line)
  }

  const realWs = async (slug: string | undefined) => {
    const w = (await api.getWorkspaces()).find((x) => slugOf(x.name) === slug)
    if (!w) throw new Error('no workspace')
    return w
  }
  const accountId = async (name: string) => {
    const p = (await api.getModels()).providers.find((x) => x.name === name)
    if (!p) throw new Error('no account')
    return p.id
  }
  const selected = () => env.get().data.workspaces[env.get().wsIndex]?.id
  /** A workspace's open windows now (for Park). */
  const openWindows = async (slug: string | undefined) => {
    const w = await realWs(slug)
    return (await api.getWindows()).filter((x) => x.node_id === w.id && x.mode !== 'closed')
  }
  /** The window shown at `index`, found by its id; Stale when it is gone or no longer open in that workspace. */
  const windowAt = async (slug: string, index: number) => {
    const id = env.ids().windows[slug]?.[index]
    const row = (await openWindows(slug)).find((x) => x.id === id)
    if (id === undefined || !row) throw new Stale()
    return row
  }
  const tabItem = async (slug: string, index: number) => {
    const w = await realWs(slug)
    const id = env.ids().tabs[slug]?.[index]
    const item = (await api.getWorkspaceItems(w.id)).find((x) => x.id === id)
    if (id === undefined || !item) throw new Stale()
    return { w, item }
  }
  const suggestionId = async (index: number) => {
    const id = env.ids().suggestions[index]
    if (id === undefined || !(await api.getSuggestions()).some((x) => x.id === id)) throw new Stale()
    return id
  }
  const slugOfProblem = async (title: string) => {
    const prep = await api.getPrep()
    const hit = [...prep.due, ...prep.recent].find((p) => p.title === title)
    if (!hit) throw new Error('no problem')
    return hit.slug
  }
  /** The server runs one Google sync at a time, and says when it started none. */
  const begun = (what: string) => (started: boolean): [string, string] => (started ? ['Started', what] : ['Not started:', 'a sync is still running. Try again when it is done'])
  /** Y2: one row of the Sync page. The Sheet's check reads its header row only; the windows' one flips through the Spaces. */
  const syncOne = (id: SyncId) => {
    if (id === 'prep') return run('Prep sync', ['prep', 'todos', 'status'], () => api.syncPrep(), (r) => ['Synced', `Obsidian notes, ${r.done_from_vault} marked done`])
    if (id === 'story') return run('story check', ['internships', 'status'], () => api.startStoryCheck(), () => ['Started', 'zero2sudo story check'])
    if (id === 'sheet') return run('Sheet check', ['status'], () => api.getSheetColumns(), (r) => ['Found', `${plural(Object.keys(r.columns).length, 'column')} of the Sheet to fill`])
    if (id === 'windows') return run('sweep', [], async () => shell.post({ type: 'sweep' }), () => ['Started', 'a sweep of all Spaces'])
    return run(`${SOURCES[id].name} sync`, ['status'], () => api.syncGoogle(undefined, id === 'mail' ? 'gmail' : 'calendar'), begun(`${SOURCES[id].name} sync`))
  }
  const setOrder = (job: string, order: string[]) =>
    run('models', ['models'], () => api.setJobOrder(jobId(job), order), () => ['Changed', 'models for 1 job'])
  const order = (job: string) => env.get().jobOrder[job] ?? env.get().data.jobs.find((j) => j.job === job)?.models ?? []
  const setCap = (byK: number) => {
    const was = env.get().capK
    const k = Math.max(CAP_MIN_K, Math.min(CAP_MAX_K, was + byK))
    return run('cap', ['models'], () => api.setDailyCap(k * 1000), () => ['Set', `daily cap to ${k}K tokens`], false, change('cap', was, k, (capK) => () => ({ capK })))
  }
  /** The footer timer as the Terminal keeps it: the 'timer' setting, then Hammerspoon's end time. */
  const setTimer = async (change: (t: ReturnType<typeof timerFrom>, now: number) => ReturnType<typeof timerFrom>) => {
    const now = Date.now()
    const t = change(timerFrom((await api.getSettings()).timer, now), now)
    await api.putSetting('timer', t)
    shell.post({ type: 'timer', ends_ms: t.state === 'running' ? t.ends_ms : null })
    return t
  }
  const spotify = (action: 'toggle' | 'next' | 'prev' | 'open') => async () => {
    shell.post({ type: 'spotify', action })
    await wait(600)
    await reload(['tracks'])
  }
  /** The practice timer: the server says whether it runs, so a session started elsewhere is respected. */
  const practice = (want: 'start' | 'stop' | 'toggle') =>
    run(
      'practice timer',
      ['prep'],
      async () => {
        const running = (await api.getPractice()).running
        const stop = want === 'stop' || (want === 'toggle' && running)
        if (stop && running) await api.stopPractice()
        else if (!stop && !running) await api.startPractice()
        else return stop ? 'idle' : 'busy'
        return stop ? 'stopped' : 'started'
      },
      (r) => (r === 'started' ? ['Started', 'practice timer'] : r === 'stopped' ? ['Stopped', 'practice timer'] : ['Practice timer', r === 'busy' ? 'is already running' : 'is not running']),
    )

  return {
    // ---- to dos
    toggleTodo: (id) => {
      const done = env.get().done[id] ?? env.get().data.todos.find((t) => t.id === id)?.done ?? false
      return run('to do', ['todos', 'workspaces'], () => api.updateTask(Number(id), { status: done ? 'open' : 'done' }), () => [done ? 'Reopened' : 'Marked', done ? '1 to do' : '1 to do done'], false, ticked('done', id, !done))
    },
    addTodo: (text) =>
      typed(
        text,
        run(
          'to do',
          ['todos', 'workspaces'],
          async () => {
            const boxes = (await api.getNodes()).map((n) => ({ id: n.id, name: n.name }))
            const parsed = parseTask(text, boxes, clockOf(env.get().data.now).iso)
            if (!parsed.ok) return false
            await api.createTask(parsed.task)
            return true
          },
          (added) => (added ? ['Added', '1 to do'] : ["Couldn't add", 'the to do']),
        ),
      ),
    startTodo: (id) => {
      const todo = env.get().data.todos.find((t) => t.id === id)
      if (!todo) return Promise.resolve()
      return run('focus timer', ['timer'], () => setTimer((t, now) => start(t, now, { id: Number(id), title: todo.text })), () => ['Started', 'focus on 1 to do'])
    },
    resetFocus: () => run('focus timer', ['timer'], () => setTimer(reset), () => ['Reset', 'focus timer']),
    toggleFocus: () =>
      run('focus timer', ['timer'], () => setTimer((t, now) => (t.state === 'running' ? pause(t, now) : start(t, now))), (t) => [t.state === 'running' ? 'Started' : 'Paused', 'focus timer']),
    // ---- workspaces and windows
    flipWindow: (ws, index) =>
      run(
        'window',
        ['workspaces'],
        async () => {
          const row = await windowAt(ws, index)
          if (row.wid === null) throw new Stale()
          shell.post(row.mode === 'bar' ? { type: 'store', wid: row.wid } : { type: 'focus', wid: row.wid, space: row.space })
          return row.mode === 'bar'
        },
        (slept) => [slept ? 'Slept' : 'Woke', '1 window'],
        true,
      ),
    openAll: () =>
      run(
        'workspace',
        ['workspaces'],
        async () => {
          const r = await api.openWorkspace((await realWs(selected())).id)
          afterOpen(r).forEach((m) => shell.post(m))
          return r
        },
        (r) => ['Opened', `workspace, ${plural(r.opened + r.reused, 'tab')}, ${plural(r.reopen.length, 'window')} back`],
        true,
      ),
    park: () =>
      run(
        'workspace',
        ['workspaces'],
        async () => {
          const rows = (await openWindows(selected())).filter((x) => x.mode === 'bar' && x.wid !== null)
          rows.forEach((x) => shell.post({ type: 'store', wid: x.wid as number }))
          return rows.length
        },
        (n) => ['Parked', plural(n, 'window')],
        true,
      ),
    closeWorkspace: (idOrNote, note) =>
      run(
        'workspace',
        ['workspaces'],
        async () => {
          const r = await api.closeWorkspace((await realWs(note === undefined ? selected() : idOrNote)).id, note === undefined ? idOrNote : note)
          afterClose(r).forEach((m) => shell.post(m))
          return r
        },
        (r) => ['Closed', `workspace, saved ${plural(r.saved, 'tab')}`],
        true,
      ),
    fileHere: () => run('window', ['workspaces'], async () => api.fileFrontWindow((await realWs(selected())).id), () => ['Filed', 'front window']),
    addLastWindow: () => run('window', ['workspaces'], async () => api.fileFrontWindow((await realWs(selected())).id), () => ['Added', 'last window']),
    saveTabs: () => run('tabs', ['workspaces'], async () => api.saveWorkspaceTabs((await realWs(selected())).id), (r) => ['Saved', plural(r.saved, 'tab')]),
    cycleTabMode: (ws, index) =>
      run(
        'tab',
        ['workspaces'],
        async () => {
          const { w, item } = await tabItem(ws, index)
          const modes = ['close', 'sleep', 'live'] as const
          await api.setParkMode(w.id, item.id, modes[(modes.indexOf(item.park_mode) + 1) % modes.length])
        },
        () => ['Changed', '1 tab mode'],
      ),
    setTabMode: (ws, index, mode) =>
      run('tab', ['workspaces'], async () => {
        const { w, item } = await tabItem(ws, index)
        await api.setParkMode(w.id, item.id, mode)
      }, () => ['Changed', '1 tab mode']),
    forgetTab: (ws, index) =>
      run('tab', ['workspaces'], async () => {
        const { w, item } = await tabItem(ws, index)
        await api.removeWorkspaceItem(w.id, item.id)
      }, () => ['Forgot', '1 tab']),
    addWorkspace: (name) => run('workspace', ['workspaces'], () => api.createNode(name), () => ['Added', '1 workspace']),
    renameWorkspace: (id, name) =>
      run('workspace', ['workspaces'], async () => api.renameNode((await realWs(id)).id, name), () => ['Renamed', '1 workspace']),
    deleteWorkspace: (id) =>
      run('workspace', ['workspaces', 'todos'], async () => api.deleteNode((await realWs(id)).id), (r) => ['Deleted', `1 workspace, moved ${plural(r.moved, 'window')}`]),
    // ---- mail (no drafts, no replies, nothing sent)
    togglePriority: (id) => {
      const on = !(env.get().priority[id] ?? env.get().data.mail.find((m) => m.id === id)?.needsReply ?? false)
      return run('priority', ['mail'], () => api.setPriority(id, on), () => [on ? 'Flagged' : 'Unflagged', '1 thread'], false, ticked('priority', id, on))
    },
    // What it brings is read when it is done (useLive.ts asks how it stands).
    syncMail: () => run('mail sync', ['status'], () => api.syncGoogle(), begun('mail and calendar sync')),
    syncOne,
    syncAll: () => (syncOne('prep'), run('mail sync', ['status'], () => api.syncGoogle(), begun('a sync of mail, calendar and Prep notes'))),
    setDaily: (patch) => {
      const was = env.get().data.sync.daily
      const set = (daily: Partial<typeof was>) => (s: DemoState) => ({ data: { ...s.data, sync: { ...s.data.sync, daily: { ...s.data.sync.daily, ...daily } } } })
      const back = Object.fromEntries((Object.keys(patch) as (keyof typeof patch)[]).map((k) => [k, was[k]]))
      return run('daily sync', ['status'], () => api.putDaily(patch), () => ['Saved', 'the daily sync'], false, change<Partial<typeof was>>(`daily ${Object.keys(patch).join()}`, back, patch, set))
    },
    openInGmail: () => run('mail', [], () => api.openOriginal(env.get().mailId), () => ['Opened', '1 thread in Gmail']),
    setDraft: () => {},
    saveDraft: () => {},
    // ---- calendar (read only: no add event)
    toggleEventDone: (key) => {
      const on = !env.get().eventDone[key]
      return run(
        'event',
        ['week'],
        async () => {
          const now = env.get().data.now
          const id = env.ids().events[key]
          const hit = id && weekEvents(await api.getWeek(id.week ?? mondayKey(now), 7), now, id.week).find((e) => e.raw.calendar_id === id.calendar_id && e.raw.id === id.id)
          if (!hit) throw new Stale()
          await api.setEventDone(hit.raw, on)
        },
        () => [on ? 'Marked' : 'Reopened', on ? '1 event done' : '1 event'],
        false,
        ticked('eventDone', key, on),
      )
    },
    removeEvent: (event, every) => {
      if (event.repeats && every === undefined) return void env.act({ type: 'askRemove', event })
      const before = env.get().data
      env.act({ type: 'dropEvent', event })
      return run(
        'event',
        ['week'],
        async () => {
          const real = eventOf(event.ref)
          if (!real) throw new Stale()
          const id = await api.hideEvent(real, !!every)
          env.act({ type: 'removedNow', event: { id: String(id), title: event.title, when: '', every: !!every } })
        },
        () => ['Removed', every ? '1 repeating event' : '1 event'],
        false,
        { show: () => ({}), end: (saved) => (saved ? null : (s) => ({ data: bringBack(s.data, before, event) })) },
      )
    },
    putBackEvent: (id) => {
      env.act({ type: 'removedNow', event: null })
      return run('event', ['week'], () => api.putBackEvent(Number(id)), () => ['Put back', '1 event'])
    },
    setEventText: () => {},
    addEvent: () => {},
    // ---- prep
    // review(problem) only opens the design's form; the result is logged by reviewResult
    review: () => {},
    reviewResult: (problem, result, confidence) =>
      run(
        'review',
        ['prep'],
        async () =>
          api.addAttempt({ problem: await slugOfProblem(problem), ...verdictOf(result), confidence: Math.max(1, Math.min(4, confidence)) }),
        () => ['Logged', '1 review'],
      ),
    addProblem: (text, result, confidence) => {
      const line = text ?? env.get().prepUrl
      const slug = slugFrom(line)
      if (slug === null) {
        say('Not a LeetCode or NeetCode link')
        return Promise.resolve()
      }
      if (result === undefined) {
        say('Pick a result', 'before adding')
        return Promise.resolve()
      }
      return run(
        'problem',
        ['prep'],
        async () => {
          await api.addAttempt({ problem: slug, ...verdictOf(result), ...(confidence === undefined ? {} : { confidence: Math.max(1, Math.min(4, confidence)) }) })
          if (env.get().prepUrl === line) env.act({ type: 'prepUrl', text: '' })
        },
        () => ['Added', '1 problem'],
      )
    },
    addQuestion: ({ question, topic, result, minutes, sure }) =>
      typed(question, run('question', ['prep'], () => api.addQuestion({ question, topic, result, ...(minutes ? { minutes } : {}), ...(sure ? { confidence: sure } : {}) }), () => ['Added', '1 probability question'])),
    removeQuestion: (id) => run('question', ['prep'], () => api.removeQuestion(Number(id)), () => ['Deleted', '1 probability question']),
    prepSync: () => syncOne('prep'),
    setWriteBack: (on) =>
      run('write-back', ['prep'], () => api.setPrepWrite(on), () => [on ? 'Turned on' : 'Turned off', 'write done to Obsidian'], false, change('writeBack', !on, on, (writeBack: boolean) => () => ({ writeBack }))),
    editPatterns: (problem, pattern) =>
      run('patterns', ['prep'], async () => api.setPatterns(await slugOfProblem(problem), pattern.trim() ? [pattern.trim()] : null), () => ['Set', '1 problem patterns']),
    togglePrepTimer: () => practice('toggle'),
    practiceStart: () => practice('start'),
    practiceStop: () => practice('stop'),
    // ---- models
    capUp: () => setCap(10),
    capDown: () => setCap(-10),
    cycleModel: (job) => {
      const choices = env.get().data.modelChoices
      const now = env.get().jobModel[job] ?? order(job)[0]
      if (now === undefined || choices.length === 0) return
      const next = choices[(choices.indexOf(now) + 1) % choices.length]
      return setOrder(job, [next, ...order(job).slice(1).filter((m) => m !== next)])
    },
    pickModel: (job, model) => setOrder(job, [model, ...order(job).slice(1).filter((m) => m !== model)]),
    jobUp: (job, index) => {
      const o = [...order(job)]
      if (index < 1 || index >= o.length) return
      ;[o[index - 1], o[index]] = [o[index], o[index - 1]]
      return setOrder(job, o)
    },
    jobRemove: (job, index) => {
      const o = order(job).filter((_, i) => i !== index)
      return o.length === 0 ? undefined : setOrder(job, o)
    },
    jobBackup: (job) => {
      const o = order(job)
      const add = env.get().data.modelChoices.find((m) => !o.includes(m))
      return add ? setOrder(job, [...o, add]) : undefined
    },
    jobReset: (job) => run('models', ['models'], () => api.resetJobOrder(jobId(job)), () => ['Reset', 'models for 1 job']),
    // T3: Test asks for the sign-in only; the call is a button of its own.
    testAccount: async (name) => {
      const show = (stage: AccountTest['stage'], says: string) => env.act({ type: 'accountTest', name, stage, says })
      show('checking', 'Checking the sign-in')
      try {
        const r = await api.checkModel(await accountId(name))
        show(r.ok ? 'ready' : 'no', r.message)
        say('Checked', `1 account, ${r.ok ? 'signed in' : 'not ready'}`)
      } catch {
        show('no', "Couldn't check it")
        say("Couldn't check", '1 account')
      }
    },
    callAccount: async (name) => {
      const show = (stage: AccountTest['stage'], says: string) => env.act({ type: 'accountTest', name, stage, says })
      show('calling', 'Calling')
      try {
        const r = await api.testModel(await accountId(name))
        show(r.ok ? 'passed' : 'failed', r.ok ? `Passed in ${(r.ms / 1000).toFixed(1)} s, ${r.tokens.toLocaleString('en-US')} tokens` : r.message)
        say('Tested', `1 account, ${r.ok ? 'passed' : 'failed'}`)
      } catch {
        show('failed', "Couldn't make the call")
        say("Couldn't test", '1 account')
      }
      await reload(['models', 'status'])
    },
    /** The key's text goes straight to the Keychain route: never kept, logged or shown. Empty text or a flag does nothing. */
    saveKey: (key) => {
      if (typeof key !== 'string' || key === '') return
      return run('API key', ['models'], () => api.saveApiKey(key), () => ['Saved', 'API key'])
    },
    removeKey: () => run('API key', ['models'], () => api.removeApiKey(), () => ['Removed', 'API key']),
    // ---- internships (the check is the user's click)
    checkStory: () => syncOne('story'),
    addSuggestion: (index) =>
      run('suggestion', ['internships'], async () => api.addSuggestion(await suggestionId(index)), () => ['Added', '1 internship to the Sheet']),
    skipSuggestion: (index) =>
      run('suggestion', ['internships'], async () => api.skipSuggestion(await suggestionId(index)), () => ['Skipped', '1 internship']),
    // ---- Spotify, through the shell
    togglePlay: spotify('toggle'),
    prevTrack: spotify('prev'),
    nextTrack: spotify('next'),
    openSpotify: spotify('open'),
    // a design's own words may hold a title: keep the verb only
    doAct: (verb) => say(verb),
  }
}

// ST-F4: useLive()'s actions on the real routes. Each override calls its route (or sends the shell a message), says
// what it did in verbs and counts only (never a title, subject, sender, URL, note text or key), then reloads the
// group of data it changed, so the screen shows the server's state. A route that fails leaves "Couldn't save" plus
// the verb, and reloads too. Nothing here sends mail, writes to Gmail or calls a model on its own.

import type * as Api from '../api'
import type { CalEvent, Week } from '../api'
import { FOCUS_S, clockOf, eventKey } from '../gallery/demo'
import type { DemoAction, DemoState } from '../gallery/demo'
import type { Demo } from '../gallery/useDemo'
import type { ShellMessage } from '../shell'
import { parseTask } from '../tasks/parse'
import { afterClose, afterOpen } from '../workspaces/labels'
import { slugOf, toWeekData } from './toData'

export type ApiLike = typeof Api
export type ShellLike = { post: (m: ShellMessage) => void }
/** One group of fields the loader reads together (see useLive.ts). */
export type Group = 'workspaces' | 'todos' | 'mail' | 'week' | 'notes' | 'prep' | 'models' | 'status' | 'internships' | 'tracks'
export type Reload = (groups: Group[]) => Promise<void>
export type Env = {
  get: () => DemoState
  act: (a: DemoAction) => void
  /** Pause before a reload after a shell message, so Hammerspoon can push its window list (default 600 ms). */
  wait?: (ms: number) => Promise<void>
}

type Overrides = Partial<Omit<Demo, 'state' | 'act' | 'view' | 'live'>>

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))
const CAP_MIN_K = 10
const CAP_MAX_K = 200

export const mondayKey = (now: number) => {
  const d = new Date(now)
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`
}

/** The week's shown events in toWeekData's order, each with the gallery's key and the real event. */
export function weekEvents(week: Week, now: number): { key: string; raw: CalEvent }[] {
  const raw = week.days.flatMap((d) => d.events as CalEvent[]).filter((e) => !e.all_day && !e.declined)
  return toWeekData(week, now).week.flatMap((e, i) => (raw[i] ? [{ key: eventKey(e), raw: raw[i] }] : []))
}

export function makeLiveActions(api: ApiLike, shell: ShellLike, reload: Reload, env: Env): Overrides {
  const wait = env.wait ?? sleep
  const say = (verb: string, what = '') => env.act({ type: 'act', verb, what })

  /** Runs one call; `done` is the verbs-and-counts line; always reloads. A failure's message is never shown. */
  async function run<T>(label: string, groups: Group[], call: () => Promise<T>, done: (r: T) => [string, string] | null, settle = false) {
    try {
      const r = await call()
      const line = done(r)
      if (line) say(line[0], line[1])
      if (settle) await wait(600)
    } catch {
      say("Couldn't save", label)
    }
    await reload(groups)
  }

  const realWs = async (slug: string | undefined) => {
    const w = (await api.getWorkspaces()).find((x) => slugOf(x.name) === slug)
    if (!w) throw new Error('no workspace')
    return w
  }
  const selected = () => env.get().data.workspaces[env.get().wsIndex]?.id
  /** A workspace's open windows, in the order toData shows them. */
  const openWindows = async (slug: string | undefined) => {
    const w = await realWs(slug)
    return (await api.getWindows()).filter((x) => x.node_id === w.id && x.mode !== 'closed')
  }
  const tabItem = async (slug: string, index: number) => {
    const w = await realWs(slug)
    const item = (await api.getWorkspaceItems(w.id))[index]
    if (!item) throw new Error('no tab')
    return { w, item }
  }
  const slugOfProblem = async (title: string) => {
    const prep = await api.getPrep()
    const hit = [...prep.due, ...prep.recent].find((p) => p.title === title)
    if (!hit) throw new Error('no problem')
    return hit.slug
  }
  const setOrder = (job: string, order: string[]) =>
    run('models', ['models'], () => api.setJobOrder(job, order), () => ['Changed', 'models for 1 job'])
  const order = (job: string) => env.get().jobOrder[job] ?? env.get().data.jobs.find((j) => j.job === job)?.models ?? []
  const setCap = (byK: number) => {
    const k = Math.max(CAP_MIN_K, Math.min(CAP_MAX_K, env.get().capK + byK))
    return run('cap', ['models'], () => api.setDailyCap(k * 1000), () => ['Set', `daily cap to ${k}K tokens`])
  }
  const startFocus = () => {
    env.act({ type: 'focus' })
    shell.post({ type: 'timer', ends_ms: Date.now() + FOCUS_S * 1000 })
  }
  const spotify = (action: 'toggle' | 'next' | 'prev' | 'open') => async () => {
    shell.post({ type: 'spotify', action })
    await wait(600)
    await reload(['tracks'])
  }
  const practice = (running: boolean) =>
    run(
      'practice timer',
      ['prep'],
      async () => {
        if (running) await api.stopPractice()
        else await api.startPractice()
        env.act({ type: running ? 'practiceStop' : 'practiceStart' })
      },
      () => null,
    )

  return {
    // ---- to dos
    toggleTodo: (id) => {
      const done = env.get().done[id] ?? env.get().data.todos.find((t) => t.id === id)?.done ?? false
      return run('to do', ['todos', 'workspaces'], () => api.updateTask(Number(id), { status: done ? 'open' : 'done' }), () => [done ? 'Reopened' : 'Marked', done ? '1 to do' : '1 to do done'])
    },
    addTodo: (text) =>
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
    startTodo: (id) => {
      if (!env.get().data.todos.some((t) => t.id === id)) return
      if (!env.get().focus.running) startFocus()
    },
    toggleFocus: () => {
      if (env.get().focus.running) {
        env.act({ type: 'focus' })
        shell.post({ type: 'timer', ends_ms: null })
      } else startFocus()
    },
    // ---- workspaces and windows
    flipWindow: (ws, index) =>
      run(
        'window',
        ['workspaces'],
        async () => {
          const row = (await openWindows(ws))[index]
          if (!row || row.wid === null) throw new Error('no window')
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
      return run('priority', ['mail'], () => api.setPriority(id, on), () => [on ? 'Flagged' : 'Unflagged', '1 thread'])
    },
    syncMail: () => run('mail sync', ['mail', 'week'], () => api.syncGoogle(), () => ['Started', 'mail and calendar sync']),
    openInGmail: () => run('mail', [], () => api.openOriginal(env.get().mailId), () => ['Opened', '1 thread in Gmail']),
    setDraft: () => {},
    saveDraft: () => {},
    // ---- calendar (read only: no add event)
    toggleEventDone: (key) =>
      run(
        'event',
        ['week'],
        async () => {
          const now = env.get().data.now
          const hit = weekEvents(await api.getWeek(mondayKey(now), 7), now).find((e) => e.key === key)
          if (!hit) throw new Error('no event')
          await api.setEventDone(hit.raw, !hit.raw.done)
          return !hit.raw.done
        },
        (done) => [done ? 'Marked' : 'Reopened', done ? '1 event done' : '1 event'],
      ),
    setEventText: () => {},
    addEvent: () => {},
    // ---- prep
    review: (problem) =>
      run('review', ['prep'], async () => api.addAttempt({ problem: await slugOfProblem(problem), verdict: 'Accepted' }), () => ['Logged', '1 review']),
    reviewResult: (problem, result, confidence) =>
      run(
        'review',
        ['prep'],
        async () =>
          api.addAttempt({ problem: await slugOfProblem(problem), verdict: result === 'Accepted' ? 'Accepted' : 'Wrong Answer', confidence: Math.max(1, Math.min(4, confidence)) }),
        () => ['Logged', '1 review'],
      ),
    addProblem: (text) => {
      const problem = (text ?? env.get().prepUrl).trim()
      env.act({ type: 'prepUrl', text: '' })
      if (!problem) {
        say("Couldn't add", 'the problem')
        return Promise.resolve()
      }
      return run('problem', ['prep'], () => api.addAttempt({ problem, verdict: 'Accepted' }), () => ['Added', '1 problem'])
    },
    prepSync: () => run('Prep sync', ['prep', 'todos'], () => api.syncPrep(), (r) => ['Synced', `Obsidian notes, ${r.done_from_vault} marked done`]),
    setWriteBack: (on) =>
      run('write-back', ['prep'], async () => {
        await api.setPrepWrite(on)
        env.act({ type: 'writeBack', on })
      }, () => null),
    editPatterns: (problem, pattern) =>
      run('patterns', ['prep'], async () => api.setPatterns(await slugOfProblem(problem), pattern.trim() ? [pattern.trim()] : null), () => ['Set', '1 problem patterns']),
    togglePrepTimer: () => practice(env.get().practice.running),
    practiceStart: () => practice(false),
    practiceStop: () => practice(true),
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
    jobReset: (job) => run('models', ['models'], () => api.resetJobOrder(job), () => ['Reset', 'models for 1 job']),
    testAccount: (name) =>
      run(
        'account test',
        ['models', 'status'],
        async () => {
          const p = (await api.getModels()).providers.find((x) => x.name === name)
          if (!p) throw new Error('no account')
          return (await api.testModel(p.id)).ok
        },
        (ok) => ['Tested', `1 account, ${ok ? 'passed' : 'failed'}`],
      ),
    /** The key's text is passed straight to the Keychain route: never kept, logged or shown. */
    saveKey: (key) => {
      if (key === true) return
      const text = typeof key === 'string' ? key : ''
      return run(
        'API key',
        ['models'],
        async () => {
          if (text) await api.saveApiKey(text)
          else await api.removeApiKey()
          env.act({ type: 'saveKey', saved: text !== '' })
        },
        () => null,
      )
    },
    // ---- internships (the check is the user's click)
    checkStory: () => run('story check', ['internships'], () => api.startStoryCheck(), () => ['Started', 'zero2sudo story check']),
    addSuggestion: (index) =>
      run('suggestion', ['internships'], async () => api.addSuggestion(((await api.getSuggestions())[index] ?? { id: -1 }).id), () => ['Added', '1 internship to the Sheet']),
    skipSuggestion: (index) =>
      run('suggestion', ['internships'], async () => api.skipSuggestion(((await api.getSuggestions())[index] ?? { id: -1 }).id), () => ['Skipped', '1 internship']),
    // ---- Spotify, through the shell
    togglePlay: spotify('toggle'),
    prevTrack: spotify('prev'),
    nextTrack: spotify('next'),
    openSpotify: spotify('open'),
    // a design's own words may hold a title: keep the verb only
    doAct: (verb) => say(verb),
  }
}

// ST-B1: the live window, workspace and to do actions of the round 5 designs (gallery/kit/hub.ts keeps the session
// versions). Like actions.ts: each re-reads the server first, calls its route or sends the shell a message, says what
// it did in verbs and counts only (never a title, name, note or to do text), then reloads the groups it changed.

import type { TaskIn, WindowRow } from '../api'
import { clockOf } from '../gallery/demo'
import type { HubWindow } from '../gallery/sample'
import type { Todo } from '../gallery/kit/todo'
import { toLine } from '../gallery/kit/todo'
import { parseTask } from '../tasks/parse'
import type { TaskFields } from '../tasks/parse'
import { afterClose, afterOpen } from '../workspaces/labels'
import { STALE_LINE, makeFollow } from './actions'
import type { ApiLike, Env, Group, Reload, ShellLike } from './actions'
import { slugOf, windowStatus } from './toData'

/** The item an action meant is gone or changed since the last load. */
class Stale extends Error {}

const WINDOW: Group[] = ['workspaces']
const TODO: Group[] = ['todos', 'workspaces']
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))
type Line = [string, string]
const KEPT: Line = ['Kept', '1 window, it is locked']

export type HubWork = ReturnType<typeof makeHubWork>

export function makeHubWork(api: ApiLike, shell: ShellLike, reload: Reload, env: Env) {
  const wait = env.wait ?? sleep
  const follow = makeFollow(reload, wait)
  const say = (verb: string, what = '') => env.act({ type: 'act', verb, what })

  async function run(label: string, groups: Group[], call: () => Promise<Line>, settle = false) {
    let moved = false
    try {
      say(...(await call()))
      if (settle) await wait(600)
      moved = settle
    } catch (e) {
      if (e instanceof Stale) say(...STALE_LINE)
      else say("Couldn't save", label)
    }
    await reload(groups)
    if (moved) void follow(groups)
  }

  const shown = (id: number): HubWindow | undefined =>
    Object.values(env.get().data.hubWindows ?? {}).flat().find((w) => w.id === id)
  /** The window as the server has it now; Stale when it is gone, or no longer as the screen shows it. */
  const windowNow = async (id: number, fits: (row: WindowRow, seen: HubWindow | undefined) => boolean = () => true) => {
    const row = (await api.getWindows()).find((x) => x.id === id)
    if (!row || !fits(row, shown(id))) throw new Stale()
    return row
  }
  const realWs = async (slug: string) => {
    const w = (await api.getWorkspaces()).find((x) => slugOf(x.name) === slug)
    if (!w) throw new Stale()
    return w
  }
  const taskNow = async (id: string) => {
    if (!(await api.getTasks('all')).some((t) => t.id === Number(id))) throw new Stale()
    return Number(id)
  }

  const reopen = (row: WindowRow): Line => {
    shell.post({ type: 'reopen', bundle_id: row.bundle_id, pointer: row.pointer })
    return ['Reopened', '1 window']
  }
  const focus = (row: WindowRow, verb: string): Line => {
    shell.post({ type: 'focus', wid: row.wid as number, space: row.space })
    return [verb, '1 window']
  }
  const isClosed = (row: WindowRow) => windowStatus(row) === 'closed'
  const sameStatus = (row: WindowRow, seen: HubWindow | undefined) => !seen || seen.status === windowStatus(row)

  const editable = (t: TaskFields): TaskIn => ({
    title: t.title, node_id: t.node_id, due: t.due, minutes: t.minutes, importance: t.importance, link: t.link,
    ...(t.notes === undefined ? {} : { notes: t.notes }),
  })
  const save = (todo: Todo, change: TaskIn, done: Line) =>
    run('to do', TODO, async () => {
      await api.updateTask(await taskNow(todo.id), change)
      return done
    })

  return {
    // ---- windows
    openWindow: (id: number) =>
      run(
        'window',
        WINDOW,
        async () => {
          const row = await windowNow(id, (r, s) => !s || (s.status === 'closed') === isClosed(r))
          return isClosed(row) ? reopen(row) : focus(row, 'Went to')
        },
        true,
      ),
    flip: (id: number) =>
      run(
        'window',
        WINDOW,
        async () => {
          const row = await windowNow(id, sameStatus)
          const status = windowStatus(row)
          if (status === 'closed') return reopen(row)
          if (status === 'asleep') return focus(row, 'Woke')
          if (row.locked) return KEPT
          shell.post({ type: 'store', wid: row.wid as number })
          return ['Slept', '1 window']
        },
        true,
      ),
    closeWindow: (id: number) =>
      run(
        'window',
        WINDOW,
        async () => {
          const row = await windowNow(id, (r) => !isClosed(r))
          if (row.locked) return KEPT
          shell.post({ type: 'close', wid: row.wid as number })
          return ['Closed', '1 window']
        },
        true,
      ),
    forgetWindow: (id: number) =>
      run('window', WINDOW, async () => {
        const row = await windowNow(id, isClosed)
        if (row.locked) return KEPT
        await api.forgetWindow(id)
        return ['Forgot', '1 window']
      }),
    lockWindow: (id: number) =>
      run('window', WINDOW, async () => {
        const row = await windowNow(id, (r, s) => !s || s.locked === r.locked)
        await api.patchWindow(id, { locked: !row.locked })
        return [row.locked ? 'Unlocked' : 'Locked', '1 window']
      }),
    fileWindow: (id: number, toSlug: string) =>
      run('window', WINDOW, async () => {
        await windowNow(id)
        await api.patchWindow(id, { node_id: (await realWs(toSlug)).id })
        return ['Filed', '1 window']
      }),

    // ---- workspaces
    openAll: (slug: string) =>
      run(
        'workspace',
        WINDOW,
        async () => {
          const r = await api.openWorkspace((await realWs(slug)).id)
          afterOpen(r).forEach((m) => shell.post(m))
          return ['Opened', `workspace, ${plural(r.opened + r.reused, 'tab')}, ${plural(r.reopen.length, 'window')} back`]
        },
        true,
      ),
    closeAll: (slug: string, note: string) =>
      run(
        'workspace',
        WINDOW,
        async () => {
          const r = await api.closeWorkspace((await realWs(slug)).id, note)
          afterClose(r).forEach((m) => shell.post(m))
          return ['Closed', `workspace, saved ${plural(r.saved, 'tab')}`]
        },
        true,
      ),

    // ---- to dos
    /** Saves only what the line changed: what toLine leaves out (a late date, low importance, notes, a link) stays.
     * Returns why the line can't be read, or null and saves. */
    editTodo: (todo: Todo, line: string): string | null => {
      const { data } = env.get()
      const boxes = data.workspaces.flatMap((w) => (w.nodeId === undefined ? [] : [{ id: w.nodeId, name: w.name }]))
      const today = clockOf(data.now).iso
      const next = parseTask(line, boxes, today)
      if (!next.ok) return next.error
      const was = parseTask(toLine(todo), boxes, today)
      const before = editable(was.ok ? was.task : { title: todo.text, node_id: null, due: null, minutes: null, importance: 2, link: null })
      const change = Object.fromEntries(
        Object.entries(editable(next.task)).filter(([k, x]) => before[k as keyof TaskIn] !== x),
      ) as TaskIn
      if (Object.keys(change).length) void save(todo, change, ['Changed', '1 to do'])
      return null
    },
    todoToday: (id: string) =>
      run('to do', TODO, async () => {
        await api.updateTask(await taskNow(id), { due: clockOf(env.get().data.now).iso })
        return ['Moved', '1 to do to today']
      }),
    deleteTodo: (id: string) =>
      run('to do', TODO, async () => {
        await api.deleteTask(await taskNow(id))
        return ['Deleted', '1 to do']
      }),
  }
}

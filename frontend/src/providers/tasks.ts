// D1: to dos in the palette. Open ones show when typing at the root, and inside a box its own open ones (even
// with no query). Done ↵ marks one done; Today T goes to the Today page; Start timer S starts the footer timer
// on it (O10). Add to do is the fallback row after every group: the query, parsed by code (tasks/parse.ts),
// added to the box in view unless #box names another.

import type { Task } from '../api'
import { score } from '../search/fuzzy'
import { dueText, taskMeta } from '../tasks/labels'
import { parseTask, type Box, type Parsed, type TaskFields } from '../tasks/parse'
import type { Action, Item, Provider, Scope } from './types'

const MAX_ROWS = 20

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

type TasksDeps = {
  /** Open to dos, ranked by priority. */
  fetchTasks: () => Promise<Task[]>
  today: () => string
  markDone: (id: number) => Promise<unknown>
  /** After Done: say it, back to the root with an empty query, and let Today reload. */
  finished: (status: string) => void
  fail: (message: string) => void
  goToday: () => void
  /** O10: start the footer timer on this to do; absent in the switcher popup, which has no footer. */
  startTimer?: (task: { id: number; title: string }) => void
}

function inScope(t: Task, scope: Scope | null): boolean {
  if (scope === null) return true
  return scope.node === 'unsorted' ? t.node_id === null : t.node_id === scope.node
}

export function tasksProvider(deps: TasksDeps): Provider {
  let rows: Task[] = []

  const toItem = (t: Task): Item => ({
    key: `task:${t.id}`,
    kind: 'task',
    code: 'TO DO',
    title: t.title,
    sub: [taskMeta(t), t.due ? dueText(t.due) : ''].filter((s) => s !== '').join(' · '),
    tag: t.hot ? 'HOT' : undefined,
  })

  return {
    id: 'tasks',
    label: 'TO DO',

    async refresh() {
      rows = await deps.fetchTasks()
    },

    search(query, scope) {
      const mine = rows.filter((t) => t.status === 'open' && inScope(t, scope))
      if (query.trim() === '') return scope === null ? [] : mine.slice(0, MAX_ROWS).map(toItem)
      const hits: { s: number; t: Task }[] = []
      for (const t of mine) {
        const s = score(query, `${t.title} ${t.box ?? ''}`)
        if (s > 0) hits.push({ s, t })
      }
      hits.sort((a, b) => b.s - a.s || b.t.score - a.t.score)
      return hits.slice(0, MAX_ROWS).map((h) => toItem(h.t))
    },

    actions(item): Action[] {
      if (!item.key.startsWith('task:')) return []
      const id = Number(item.key.slice('task:'.length))
      const startTimer = deps.startTimer
      return [
        {
          id: 'done',
          label: 'Done',
          key: '↵',
          run: () =>
            deps.markDone(id).then(
              () => deps.finished('To do done'),
              (e: unknown) => deps.fail(errorText(e)),
            ),
        },
        { id: 'today', label: 'Today', key: 'T', run: () => deps.goToday() },
        ...(startTimer
          ? [{ id: 'timer', label: 'Start timer', key: 'S', run: () => startTimer({ id, title: item.title }) }]
          : []),
      ]
    },
  }
}

type AddDeps = {
  fetchBoxes: () => Promise<Box[]>
  today: () => string
  create: (t: TaskFields) => Promise<unknown>
  /** After adding: say it, back to the root, and let Today reload. */
  added: (status: string) => void
  fail: (message: string) => void
}

/** The parsed query, with the box in view when it names none. */
function withScope(parsed: Parsed, scope: Scope | null): Parsed {
  if (!parsed.ok || parsed.task.node_id !== null || scope === null || scope.node === 'unsorted') return parsed
  return { ok: true, task: { ...parsed.task, node_id: scope.node } }
}

export function addTaskProvider(deps: AddDeps): Provider {
  let boxes: Box[] = []
  // The row's parse, kept for its action (the palette asks for actions after searching).
  let shown: Parsed | null = null

  return {
    id: 'add',
    label: 'ADD',
    last: true,

    async refresh() {
      boxes = await deps.fetchBoxes()
    },

    search(query, scope) {
      if (query.trim() === '') return []
      const today = deps.today()
      shown = withScope(parseTask(query, boxes, today), scope)
      if (!shown.ok) return [{ key: 'add', kind: 'command', code: 'NEW', title: 'Add to do', sub: shown.error }]
      const t = shown.task
      const box = boxes.find((b) => b.id === t.node_id)?.name ?? null
      const importance = t.importance === 3 ? 'HIGH' : t.importance === 1 ? 'LOW' : ''
      const due = t.due ? dueText(t.due) : ''
      const sub = [taskMeta({ box, minutes: t.minutes }), due, importance].filter((s) => s !== '')
      return [{ key: 'add', kind: 'command', code: 'NEW', title: `Add to do: ${t.title}`, sub: sub.join(' · ') }]
    },

    actions(item): Action[] {
      if (item.key !== 'add' || shown === null) return []
      const parsed = shown
      if (!parsed.ok) return [{ id: 'add', label: 'Add', key: '↵', disabled: parsed.error, run: () => {} }]
      return [
        {
          id: 'add',
          label: 'Add',
          key: '↵',
          run: () =>
            deps.create(parsed.task).then(
              () => deps.added('Added to do'),
              (e: unknown) => deps.fail(errorText(e)),
            ),
        },
      ]
    },
  }
}

// The command line's words, kept pure: a line of text and what is on screen in, effects and one answer out.

import type { DemoView, Screen } from '../../demo'
import { THEMES } from './settings'

export type Effect =
  | { do: 'go'; screen: Screen }
  | { do: 'select'; index: number }
  | { do: 'flip'; ws: DemoView['workspaces'][number]['id']; index: number }
  | { do: 'park' }
  | { do: 'openAll' }
  | { do: 'toggleTodo'; id: string }
  | { do: 'startTodo'; id: string }
  | { do: 'focus' }
  | { do: 'practice'; on: boolean }
  | { do: 'note'; id: string }
  | { do: 'theme'; id: string }
  | { do: 'add'; text: string }
/** `say` is empty when the action writes its own line to the log. */
export type Result = { effects: Effect[]; say: string; error?: boolean }

export const HELP =
  'open, sleep or wake a workspace or window. done, start or add a to do. note opens a page. theme lists the color schemes. stop ends a timer.'

const PAGES: Screen[] = ['map', 'today', 'notes']
const fail = (say: string): Result => ({ effects: [], say, error: true })
const run = (effects: Effect[], say = ''): Result => ({ effects, say })

type Named<T> = { names: string[]; item: T }

/** Exact name first, then a name that starts with it, then one that contains it. */
export function find<T>(query: string, list: Named<T>[]): T[] {
  const q = query.toLowerCase()
  const by = (test: (n: string) => boolean) => list.filter((x) => x.names.some((n) => test(n.toLowerCase()))).map((x) => x.item)
  for (const test of [(n: string) => n === q, (n: string) => n.startsWith(q), (n: string) => n.includes(q)]) {
    const hit = by(test)
    if (hit.length) return hit
  }
  return []
}

type Place = { kind: 'ws'; index: number; name: string } | { kind: 'win'; ws: number; index: number; name: string }

function places(v: DemoView): Named<Place>[] {
  return [
    ...v.workspaces.map((w, index) => ({ names: [w.name], item: { kind: 'ws' as const, index, name: w.name } })),
    ...v.workspaces.flatMap((w, ws) =>
      w.windows.map((x) => ({ names: [x.title, `${x.app} ${x.title}`], item: { kind: 'win' as const, ws, index: x.index, name: x.title } })),
    ),
  ]
}

function one<T>(query: string, list: Named<T>[], label: (t: T) => string, what: string): T | Result {
  const hits = find(query, list)
  if (hits.length === 1) return hits[0]
  if (hits.length === 0) return fail(`No ${what} called "${query}".`)
  return fail(`${hits.length} match: ${hits.slice(0, 3).map(label).join(', ')}.`)
}
const isResult = (x: unknown): x is Result => typeof x === 'object' && x !== null && 'effects' in x

export function command(text: string, v: DemoView): Result {
  const [word = '', ...rest] = text.trim().split(/\s+/)
  const verb = word.toLowerCase()
  const arg = rest.join(' ')
  switch (verb) {
    case '':
      return run([])
    case 'help':
      return run([], HELP)
    case 'map':
    case 'today':
    case 'notes':
      return run([{ do: 'go', screen: verb }], `Opened ${verb}.`)
    case 'open': {
      if (!arg) return fail('Open what? A page, workspace, window or note.')
      const page = PAGES.find((p) => p === arg.toLowerCase())
      if (page) return run([{ do: 'go', screen: page }], `Opened ${page}.`)
      const hits = find(arg, places(v))
      if (hits.length === 0 && find(arg, notes(v)).length) return command(`note ${arg}`, v)
      const p = one(arg, places(v), (x) => x.name, 'workspace, window or note')
      if (isResult(p)) return p
      if (p.kind === 'ws') return run([{ do: 'select', index: p.index }, { do: 'go', screen: 'map' }], `${p.name} is selected.`)
      const win = v.workspaces[p.ws].windows[p.index]
      const go: Effect[] = [{ do: 'select', index: p.ws }, { do: 'go', screen: 'map' }]
      return win.mode === 'live'
        ? run(go, `${p.name} is already live.`)
        : run([...go, { do: 'flip', ws: v.workspaces[p.ws].id, index: p.index }])
    }
    case 'sleep':
    case 'wake': {
      if (!arg) return fail(`${verb === 'sleep' ? 'Sleep' : 'Wake'} what? A workspace or window.`)
      // "all" is the selected workspace, like the two buttons beside the command line.
      const p = one(arg.toLowerCase() === 'all' ? v.workspace.name : arg, places(v), (x) => x.name, 'workspace or window')
      if (isResult(p)) return p
      const want = verb === 'sleep' ? 'asleep' : 'live'
      if (p.kind === 'ws') {
        if (v.workspaces[p.index].windows.every((w) => w.mode === want)) return run([], `${p.name} is already ${want}.`)
        return run([{ do: 'select', index: p.index }, { do: verb === 'sleep' ? 'park' : 'openAll' }])
      }
      const ws = v.workspaces[p.ws]
      if (ws.windows[p.index].mode === want) return run([], `${p.name} is already ${want}.`)
      return run([{ do: 'select', index: p.ws }, { do: 'flip', ws: ws.id, index: p.index }])
    }
    case 'done': {
      if (!arg) return fail('Which to do is done?')
      const all = v.todos.map((x) => ({ names: [x.text], item: x }))
      const left = all.filter((x) => !x.item.done)
      const t = one(arg, find(arg, left).length ? left : all, (x) => x.text, 'to do')
      if (isResult(t)) return t
      return t.done ? run([], `${t.text} is already done.`) : run([{ do: 'toggleTodo', id: t.id }])
    }
    case 'add':
      return arg ? run([{ do: 'add', text: arg }]) : fail('Add what? A title, then a day and a length.')
    case 'start': {
      if (!arg) return v.focus.running ? run([], `Focus is already running, ${v.focus.left} left.`) : run([{ do: 'focus' }])
      if (arg.toLowerCase() === 'practice')
        return v.practice.running ? run([], 'The practice timer is already running.') : run([{ do: 'practice', on: true }])
      const open = v.todos.filter((x) => !x.done)
      const t = one(arg, open.map((x) => ({ names: [x.text], item: x })), (x) => x.text, 'open to do')
      return isResult(t) ? t : run([{ do: 'startTodo', id: t.id }])
    }
    case 'stop': {
      const practice = arg.toLowerCase() === 'practice' || (!arg && !v.focus.running && v.practice.running)
      if (practice) return v.practice.running ? run([{ do: 'practice', on: false }]) : run([], 'The practice timer is not running.')
      return v.focus.running ? run([{ do: 'focus' }]) : run([], 'No timer is running.')
    }
    case 'note': {
      if (!arg) return run([{ do: 'go', screen: 'notes' }], 'Opened notes.')
      const n = one(arg, notes(v), (x) => x.title, 'note')
      return isResult(n) ? n : run([{ do: 'note', id: n.id }, { do: 'go', screen: 'notes' }], `Opened ${n.title}.`)
    }
    case 'theme': {
      const list = `Themes: ${THEMES.map((x) => x.label).join(', ')}.`
      if (!arg) return run([], list)
      const named = THEMES.map((x) => ({ names: [x.label, x.id], item: x }))
      if (!find(arg, named).length) return fail(list)
      const t = one(arg, named, (x) => x.label, 'theme')
      return isResult(t) ? t : run([{ do: 'theme', id: t.id }], `${t.label} is on.`)
    }
    default:
      return fail(`No command "${word}". Type help.`)
  }
}

const notes = (v: DemoView) => v.notes.map((n) => ({ names: [n.title], item: n }))

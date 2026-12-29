// The command line's words, kept pure: a line of text and what is on screen in, effects and one answer out.

import { SCREENS, isScreen, type Screen } from '../../demo'
import { helpFor, paramsOf, type HelpRow } from '../../kit/help'
import type { Hub } from '../../kit/hub'
import { THEMES } from './settings'

export type Effect =
  | { do: 'go'; screen: Screen }
  | { do: 'select'; id: string }
  | { do: 'open'; key: string }
  | { do: 'flip'; key: string }
  | { do: 'park' }
  | { do: 'openAll' }
  | { do: 'toggleTodo'; id: string }
  | { do: 'startTodo'; id: string }
  | { do: 'focus'; to: 'start' | 'pause' | 'reset' }
  | { do: 'practice'; on: boolean }
  | { do: 'note'; id: string }
  | { do: 'theme'; id: string }
  | { do: 'add'; text: string }
  | { do: 'sync' }
  | { do: 'help'; of: string }
/** `say` is empty when the action writes its own line to the log. */
export type Result = { effects: Effect[]; say: string; error?: boolean }

/** What a command can name. */
export type Ctx = Pick<Hub, 'workspaces' | 'ws' | 'todos' | 'pages'> & { focus: { running: boolean; left: string }; practice: boolean }

/** What each part of a command can be. */
const PARTS: Record<string, string> = {
  '<page>': SCREENS.map((s) => s.id).join(', '),
  '<name>': 'a workspace, window or note, or the start of its name. "slack realtorch" is an app and its window',
  'hide <name>': 'a workspace or window, or the start of its name; "all" is the picked workspace',
  'show <name>': 'a workspace or window, or the start of its name; "all" is the picked workspace',
  '<to do>': 'any words of its title',
  '<title>': 'any words of the note\'s title',
  '<command>': 'one from this list, like add',
  '<color>': `one of ${THEMES.map((x) => x.label).join(', ')}`,
}
const row = (use: string, about: string, example?: string, more: [string, string][] = []): HelpRow => ({ use, about, example, params: [...paramsOf(use, PARTS), ...more] })
export const ROWS: HelpRow[] = [
  row('<page>', 'Opens that page.', 'calendar'),
  row('open <name>', 'Opens a workspace, goes to a window (a hidden one is shown, a closed one reopened) or opens a note.', 'open research'),
  row('hide <name>', 'Hides a window, or every open window of a workspace. "sleep" is the same.', 'hide all'),
  row('show <name>', 'Shows them again. "wake" is the same.', 'show research'),
  row('add <what to do>', 'Adds a to do.', 'add read paper #research fri 30m !', [
    ['<what to do>', 'a title, then in any order:'],
    ['#workspace', 'where it goes, without spaces: #research'],
    ['day', 'when it is due: fri, tmrw, today or 12.15'],
    ['length', 'how long it takes: 30m, 1.5h'],
    ['! or ~', 'priority, or low'],
  ]),
  row('done <to do>', 'Checks a to do off.', 'done umap'),
  row('start [to do]', 'Starts the 25 minute focus timer, on a to do when you name one.', 'start umap', [['[to do]', 'any words of its title; nothing for the timer alone']]),
  row('start practice', 'Starts the practice timer, which counts up.'),
  row('pause', 'Pauses the focus timer. "start" goes on.'),
  row('stop [practice]', 'Ends the timer that runs, or the practice timer and logs its minutes.', 'stop practice', [['[practice]', 'only needed when both run']]),
  row('note <title>', 'Opens a note.', 'note week'),
  row('sync', 'Syncs mail and calendar now, and opens Sync.'),
  row('theme <color>', 'Changes the color. Alone it lists them.', 'theme ice'),
  row('help [command]', 'Opens this list, or one command in it.', 'help add', [['[command]', 'one from this list']]),
]

const PAGES = SCREENS.map((s) => s.id)
const label = (id: Screen) => SCREENS.find((s) => s.id === id)?.label ?? id
const fail = (say: string): Result => ({ effects: [], say, error: true })
const run = (effects: Effect[], say = ''): Result => ({ effects, say })
const goTo = (screen: Screen) => run([{ do: 'go', screen }], `Opened ${label(screen)}.`)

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

type Place = { kind: 'ws'; id: string; name: string } | { kind: 'win'; ws: string; key: string; status: string; name: string }

/** A window can carry its workspace's name (RealTorch in Slack): the bare name is the workspace, "slack realtorch" the window. */
function place(query: string, c: Ctx, what: string): Place | Result {
  const ws = c.workspaces.find((w) => w.name.toLowerCase() === query.toLowerCase())
  return ws ? { kind: 'ws', id: ws.id, name: ws.name } : one(query, places(c), (x) => x.name, what)
}

function places(c: Ctx): Named<Place>[] {
  return [
    ...c.workspaces.map((w) => ({ names: [w.name], item: { kind: 'ws' as const, id: w.id, name: w.name } })),
    ...c.workspaces.flatMap((w) =>
      w.windows.map((x) => ({ names: [x.title, `${x.app} ${x.title}`], item: { kind: 'win' as const, ws: w.id, key: x.key, status: x.status, name: x.title } })),
    ),
  ]
}

function one<T>(query: string, list: Named<T>[], name: (t: T) => string, what: string): T | Result {
  const hits = find(query, list)
  if (hits.length === 1) return hits[0]
  if (hits.length === 0) return fail(`No ${what} called "${query}".`)
  return fail(`${hits.length} match: ${hits.slice(0, 3).map(name).join(', ')}.`)
}
const isResult = (x: unknown): x is Result => typeof x === 'object' && x !== null && 'effects' in x

export function command(text: string, c: Ctx): Result {
  const [word = '', ...rest] = text.trim().split(/\s+/)
  // The app says hide and show; sleep and wake are the older words for them.
  const verb = { hide: 'sleep', show: 'wake' }[word.toLowerCase()] ?? word.toLowerCase()
  const arg = rest.join(' ')
  // "prep" is a page and a workspace: alone it is the page, after open too.
  if (!arg && isScreen(verb)) return goTo(verb)
  switch (verb) {
    case '':
      return run([])
    case 'help':
      return run([{ do: 'help', of: arg }], arg && !helpFor(ROWS, arg).length ? `No command like "${arg}". This is all of them.` : 'Help is open.')
    case 'mail':
      return goTo('inbox')
    case 'open': {
      if (!arg) return fail('Open what? A page, workspace, window or note.')
      const page = PAGES.find((p) => p === arg.toLowerCase())
      if (page) return goTo(page)
      if (find(arg, places(c)).length === 0 && find(arg, notes(c)).length) return command(`note ${arg}`, c)
      const p = place(arg, c, 'workspace, window or note')
      if (isResult(p)) return p
      if (p.kind === 'ws') return run([{ do: 'select', id: p.id }, { do: 'go', screen: 'workspaces' }], `${p.name} is open.`)
      return run([{ do: 'select', id: p.ws }, { do: 'open', key: p.key }])
    }
    case 'sleep':
    case 'wake': {
      if (!arg) return fail(`${verb === 'sleep' ? 'Hide' : 'Show'} what? A workspace or window.`)
      // "all" is the selected workspace, like the two buttons beside the command line.
      const p = place(arg.toLowerCase() === 'all' ? (c.ws?.name ?? arg) : arg, c, 'workspace or window')
      if (isResult(p)) return p
      const [want, state] = verb === 'sleep' ? ['asleep', 'hidden'] : ['open', 'open']
      if (p.kind === 'ws') {
        const wins = c.workspaces.find((w) => w.id === p.id)?.windows.filter((w) => w.status !== 'closed') ?? []
        if (wins.every((w) => w.status === want)) return run([], `${p.name} is already ${state}.`)
        return run([{ do: 'select', id: p.id }, { do: verb === 'sleep' ? 'park' : 'openAll' }])
      }
      if (p.status === want) return run([], `${p.name} is already ${state}.`)
      if (p.status === 'closed' && want === 'asleep') return run([], `${p.name} is closed.`)
      return run([{ do: 'select', id: p.ws }, { do: 'flip', key: p.key }])
    }
    case 'done': {
      if (!arg) return fail('Which to do is done?')
      const all = c.todos.map((x) => ({ names: [x.text], item: x }))
      const left = all.filter((x) => !x.item.done)
      const t = one(arg, find(arg, left).length ? left : all, (x) => x.text, 'to do')
      if (isResult(t)) return t
      return t.done ? run([], `${t.text} is already done.`) : run([{ do: 'toggleTodo', id: t.id }])
    }
    case 'add':
      return arg ? run([{ do: 'add', text: arg }]) : fail('Add what? A title, then a day and a length.')
    case 'start': {
      if (!arg) return c.focus.running ? run([], `Focus is already running, ${c.focus.left} left.`) : run([{ do: 'focus', to: 'start' }], 'Focus is running.')
      if (arg.toLowerCase() === 'practice') return c.practice ? run([], 'The practice timer is already running.') : run([{ do: 'practice', on: true }])
      const open = c.todos.filter((x) => !x.done)
      const t = one(arg, open.map((x) => ({ names: [x.text], item: x })), (x) => x.text, 'open to do')
      return isResult(t) ? t : run([{ do: 'startTodo', id: t.id }])
    }
    case 'pause':
      return c.focus.running ? run([{ do: 'focus', to: 'pause' }], `Paused, ${c.focus.left} left.`) : run([], 'No focus timer is running.')
    case 'stop': {
      const practice = arg.toLowerCase() === 'practice' || (!arg && !c.focus.running && c.practice)
      if (practice) return c.practice ? run([{ do: 'practice', on: false }]) : run([], 'The practice timer is not running.')
      return c.focus.running ? run([{ do: 'focus', to: 'reset' }], 'Focus is stopped.') : run([], 'No timer is running.')
    }
    case 'sync':
      return run([{ do: 'sync' }])
    case 'note': {
      if (!arg) return goTo('notes')
      const n = one(arg, notes(c), (x) => x.title, 'note')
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

const notes = (c: Ctx) => c.pages.map((n) => ({ names: [n.title], item: n }))

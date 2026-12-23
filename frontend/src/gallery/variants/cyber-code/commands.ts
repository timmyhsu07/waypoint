// Cyber code: the command line. A line is read without side effects, then the command it names runs through the
// kit. Workspaces go by their tags (res, aca, int, rtx, pre) or names; to dos, windows, tabs, mail, events and links
// by the numbers beside them; problems, jobs and accounts by their names with dashes.

import { DAY_CMDS } from './cmd-day'
import { PAGE_CMDS } from './cmd-pages'
import { PLACE_CMDS } from './cmd-places'
import type { Ctx } from './ctx'
import { slug } from './helpers'
import { PANELS } from './settings'
import { THEME_IDS } from './themes'
import { bad, read, type Command, type Reply } from './line'

const HELP: Command = { names: ['help', '?'], use: 'help', help: 'this list', run: (_, x) => ({ say: 'Every command', out: helpLines(x.d.live) }) }

export const COMMANDS: Command[] = [HELP, ...DAY_CMDS, ...PLACE_CMDS, ...PAGE_CMDS]
const BY_NAME = new Map(COMMANDS.flatMap((c) => c.names.map((n) => [n, c] as const)))
export const known = (head: string) => BY_NAME.has(head)

export function execute(input: string, x: Ctx): Reply {
  const l = read(input)
  const c = BY_NAME.get(l.head)
  if (!c) return bad(`no command "${l.head}". help lists them`)
  return x.d.live && c.live === null ? bad(`${l.head} is not here: see Page tools`) : c.run(l, x)
}

export const helpLines = (live = false) =>
  COMMANDS.flatMap((c) => {
    const at = live && c.live !== undefined ? c.live : c
    return at?.help ? [`${at.use.padEnd(46)}${at.help}`] : []
  })

/** Lines the live app can't back, left out of completion there. */
const NOT_LIVE = /^(connect|sweep|waypoint|original|clean|images|page check|side history|lc (open|note|done) .*|tab \S+ \d+)$/

/** Every whole line Tab can complete to, for what is on the pages now. */
export function wordsFor(x: Ctx): string[] {
  const { hub, d } = x
  const v = hub.v
  const tags = hub.workspaces.map((w) => x.tag(w.id))
  const problems = [...new Set([...v.reviews.map((r) => r.problem), ...v.attempts.map((a) => a.problem)])].map(slug)
  const all = [
    'map', 'today', 'workspaces', 'notes', 'inbox', 'calendar', 'prep', 'models', 'help', 'todos', 'log', 'clear', 'search', 'focus', 'focus reset', 'practice', 'play', 'pause', 'next', 'prev', 'spotify', 'edit', 'preview', 'original', 'clean', 'images', 'flag', 'gmail',
    'sync', 'connect', 'gcal', 'sweep', 'waypoint', 'check', 'key', 'cap +10', 'cap -10', 'wordmark', 'scanlines', 'glow', 'zoom +', 'zoom -', 'zoom 100', 'canvas +', 'canvas -', 'canvas fit', 'reset look',
    ...THEME_IDS.map((t) => `theme ${t}`),
    ...PANELS.map((p) => `panel ${p.id}`), 'panel all', 'panel none',
    ...['ws', 'wake', 'sleep', 'close', 'save', 'last', 'box'].flatMap((c) => tags.map((t) => `${c} ${t}`)),
    ...hub.workspaces.flatMap((w) => ['win', 'sleep', 'close', 'lock', 'forget'].flatMap((c) => w.windows.map((_, i) => `${c} ${x.tag(w.id)} ${i + 1}`))),
    ...hub.workspaces.flatMap((w) => w.tabs.map((_, i) => `tab ${x.tag(w.id)} ${i + 1}`)),
    ...['done', 'timer', 'edit', 'rm'].flatMap((c) => x.todos.map((t) => `${c} ${t.n}`)),
    ...hub.pages.map((p) => `note ${p.title.toLowerCase()}`),
    ...['links', 'outline', 'both', 'recent', 'history', 'stats'].map((t) => `side ${t}`),
    ...['new', 'week', 'save', 'check', 'reload', 'keep', 'rm'].map((t) => `page ${t}`),
    'mail all', 'mail priority', ...hub.mail.map((_, i) => `mail ${i + 1}`),
    ...['week', 'month', 'prev', 'next', 'now'].map((t) => `cal ${t}`), ...hub.events.map((_, i) => `event ${i + 1}`), 'event done', 'event off',
    ...['open', 'review', 'note', 'done', 'tag'].flatMap((c) => problems.map((p) => `lc ${c} ${p}`)), 'lc add', 'lc sync', 'lc write on', 'lc write off', ...v.patterns.map((p) => `lc pattern ${slug(p.name)}`),
    ...v.jobs.flatMap((j) => ['next', 'backup', 'reset'].map((a) => `model ${slug(j.job)} ${a}`)),
    ...v.accounts.map((a) => `test ${slug(a.name)}`), ...[...v.accounts.map((a) => a.name), ...v.jobs.map((j) => j.job)].map((n) => `show ${slug(n)}`),
    'tokens 7', 'tokens 14', 'tokens 30', ...d.view.suggestions.flatMap((s) => [`suggest ${s.index + 1} add`, `suggest ${s.index + 1} skip`]),
  ]
  return d.live ? all.filter((w) => !NOT_LIVE.test(w)) : all
}

/** What the line could become: the first whole command that starts with it. */
export function complete(text: string, all: string[]): string | null {
  if (!text.trim()) return null
  const t = text.toLowerCase()
  return all.find((c) => c.startsWith(t) && c !== t) ?? null
}

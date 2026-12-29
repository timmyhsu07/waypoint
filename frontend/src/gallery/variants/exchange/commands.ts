// Terminal: the command line. A line is read without side effects, then the command it names runs through the
// kit. Workspaces go by their tags (res, aca, int, rtx, pre) or names; to dos, windows, tabs, mail, events and links
// by the numbers beside them; problems, jobs and accounts by their names with dashes.

import { helpFor, helpText, paramsOf, type HelpRow } from '../../kit/help'
import { DAY_CMDS } from './cmd-day'
import { PAGE_CMDS } from './cmd-pages'
import { PLACE_CMDS } from './cmd-places'
import type { Ctx } from './ctx'
import { slug } from './helpers'
import { PANELS } from './settings'
import { THEME_IDS } from './themes'
import { bad, read, type Command, type Reply } from './line'

const HELP: Command = {
  names: ['help', '?'], use: 'help, help <command>', help: 'every command with its parts, or one of them',
  run: (l, x) => {
    if (!l.args.length) return { say: 'Every command, and what each part can be', out: helpLines(x.d.live) }
    const rows = helpFor(helpRows(x.d.live), l.args[0])
    return rows.length ? { say: `Help for ${l.args[0]}`, out: rows.flatMap((r) => helpText(r, 46, true)) } : bad(`no command "${l.args[0]}". help lists them`)
  },
}

/** What each part of a command can be. */
const PARTS: Record<string, string> = {
  '<n>': 'the number beside it on its page, from 1',
  'done <n>': 'the to do\'s number, as todos lists them',
  'rm <n>': 'the to do\'s number, as todos lists them',
  'due <n>': 'the to do\'s number, as todos lists them',
  'edit <n>': 'the to do\'s number, as todos lists them',
  'timer <n>': 'the to do\'s number, as todos lists them',
  'mail <n>': 'the thread\'s place in the inbox, from 1',
  'flag <n>': 'the thread\'s place in the inbox; the open one without it',
  'event <n>': 'the event\'s place in this week, from 1',
  'model <n>': 'the model\'s place in the job\'s list',
  'tokens <n>': 'days ago, 0 for today',
  'suggest <n>': 'the internship\'s number under suggested',
  'link <n>': 'the link\'s number beside the note',
  '<command>': 'a command from this list, like win or cal',
  '<tag>': 'a workspace: res, aca, int, rtx, pre, or its name',
  '<name>': 'a name, in as many words as you like',
  'theme <name>': `one of ${THEME_IDS.join(', ')}`,
  'panel <name>': `one of ${PANELS.map((p) => p.id).join(', ')}`,
  '<date>': 'a day (2026-12-21) for its week, or a month (2027-01)',
  '<new line>': 'the whole to do again: title, #workspace, a day, a length, ! or ~',
  '<where you left off>': 'one line for the next time you open it',
  '<problem>': 'its name with dashes: coin-change',
  '<job>': 'its name with dashes, as Models shows it',
  '<account>': 'claude-pro, anthropic-api, ollama, chatgpt or gemini',
  '<account or job>': 'either one, with dashes for spaces',
  '<title>': 'its title, a word of it, or its number',
  '<tab>': 'links, outline, both, recent, history or stats',
  '<link>': 'the whole address',
  '<address>': 'the whole address, https included',
}
/** What the choices of a command do. */
const CHOICES: Record<string, [string, string][]> = {
  add: [['a title, then in any order', '#workspace, a day (fri, tmrw, 12.15), a length (30m, 1.5h), ! priority or ~ low']],
  cal: [['week|month', 'which page'], ['prev|next|now', 'one back, one on, or back to today']],
  lc: [['open|review|note', 'on LeetCode; log a review; its Obsidian note'], ['done|tag', 'finished; its patterns'], ['review: ok|no|hint 1-4', 'how it went, and how hard it was']],
  prob: [['a question, then in any order', '#topic (its name or its start), right, wrong or hint, 1-4 how sure, minutes (9m)']],
  model: [['next|backup|reset', 'the next model; add a backup; the first setting'], ['up|rm', 'move a model up, or take it out']],
  tab: [['close|sleep|live', 'what Close does: closed, unloaded in place, or kept'], ['copy|forget', 'copy its address; drop it from the list']],
  page: [['new|week|save|check', 'a new page; a week\'s page; save now; look for outside changes'], ['reload|keep|rm', 'take the file\'s text; keep yours; delete (needs --yes)']],
  tokens: [['7|14|30', 'how many days show']],
  zoom: [['+|-', 'one step'], ['50 to 200', 'a percentage']],
  focus: [['reset|hide', 'back to 25:00; put the timer away']],
  cap: [['+10|-10', 'thousands of tokens, 10 at a time']],
  delete: [['--yes', 'needed, so nothing is deleted by a slip']],
  key: [['rm --yes', 'takes the key out of the Keychain']],
}

export const COMMANDS: Command[] = [HELP, ...DAY_CMDS, ...PLACE_CMDS, ...PAGE_CMDS]
const BY_NAME = new Map(COMMANDS.flatMap((c) => c.names.map((n) => [n, c] as const)))
export const known = (head: string) => BY_NAME.has(head)

export function execute(input: string, x: Ctx): Reply {
  const l = read(input)
  const c = BY_NAME.get(l.head)
  if (!c) return bad(`no command "${l.head}". help lists them`)
  return x.d.live && c.live === null ? bad(`${l.head} is not here: see Page tools`) : c.run(l, x)
}

export const helpRows = (live = false): HelpRow[] =>
  COMMANDS.flatMap((c) => {
    const at = live && c.live !== undefined ? c.live : c
    return at?.help ? [{ use: at.use, about: at.help, params: [...paramsOf(at.use, PARTS), ...(CHOICES[c.names[0]] ?? [])] }] : []
  })
export const helpLines = (live = false) => helpRows(live).flatMap((r) => helpText(r, 46))

/** Lines the live app can't back, left out of completion there. */
const NOT_LIVE = /^(waypoint|page check|side history)$/

/** Every whole line Tab can complete to, for what is on the pages now. */
export function wordsFor(x: Ctx): string[] {
  const { hub, d } = x
  const v = hub.v
  const tags = hub.workspaces.map((w) => x.tag(w.id))
  const problems = [...new Set([...v.reviews.map((r) => r.problem), ...v.attempts.map((a) => a.problem)])].map(slug)
  const all = [
    'map', 'today', 'workspaces', 'notes', 'inbox', 'calendar', 'prep', 'models', 'help', 'todos', 'log', 'clear', 'search', 'focus', 'focus reset', 'practice', 'play', 'pause', 'next', 'prev', 'spotify', 'edit', 'preview', 'original', 'clean', 'images', 'flag', 'gmail',
    'sync', 'connect', 'gcal', 'sweep', 'waypoint', 'check', 'key', 'cap +10', 'cap -10', 'wordmark', 'zoom +', 'zoom -', 'zoom 100', 'reset look',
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
    ...['open', 'review', 'note', 'done', 'tag'].flatMap((c) => problems.map((p) => `lc ${c} ${p}`)), 'lc add', 'lc sync', 'lc write on', 'lc write off', ...v.questions.map((_, i) => `prob rm ${i + 1}`), ...v.patterns.map((p) => `lc pattern ${slug(p.name)}`),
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

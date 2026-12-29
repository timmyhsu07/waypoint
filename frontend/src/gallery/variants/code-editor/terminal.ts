// Code editor direction: the terminal's commands, parsed without side effects (terminal.test.ts). Every action
// on the screens has a command; `help` lists them all, and the palette's ">" mode offers the same list.

import { SCREENS, type Screen } from '../../demo'
import type { DemoData, TabMode } from '../../sample'
import { paramsOf, type HelpRow } from '../../kit/help'
import { THEME_IDS, themeFor } from './themes'

export type WsAction = 'open' | 'close' | 'save' | 'last' | 'file' | 'park'
export type MailAction = 'flag' | 'original' | 'sync' | 'gmail' | 'all' | 'priority'

export type Command =
  | { kind: 'empty' }
  | { kind: 'help'; of?: string }
  | { kind: 'clear' }
  | { kind: 'focus' }
  | { kind: 'go'; screen: Screen }
  | { kind: 'ws'; index: number }
  | { kind: 'wsAction'; action: WsAction; note?: string }
  | { kind: 'tabs' }
  | { kind: 'tab'; n: number; mode: TabMode }
  | { kind: 'win'; n: number | null }
  | { kind: 'add'; text: string }
  | { kind: 'todos' }
  | { kind: 'done'; ref: string }
  | { kind: 'timer'; ref: string | null }
  | { kind: 'mail'; action: MailAction }
  | { kind: 'mailOpen'; n: number }
  | { kind: 'prep'; action: 'start' | 'stop' | 'sync' }
  | { kind: 'lc'; text: string }
  | { kind: 'review'; ref: string }
  | { kind: 'test'; account: string; /** One short model call, not only the sign-in. */ call?: true }
  | { kind: 'story' }
  | { kind: 'suggest'; verdict: 'added' | 'skipped'; n: number }
  | { kind: 'cap'; by: number }
  | { kind: 'theme'; id: string }
  | { kind: 'show'; what: 'status' | 'log' | 'tokens' | 'problems' }
  | { kind: 'error'; message: string }

const FILES: Record<string, Screen> = {
  'map.wp': 'map', 'today.md': 'today', 'inbox.mbox': 'inbox', 'week.ics': 'calendar', week: 'calendar',
  'prep.test.py': 'prep', 'models.toml': 'models', 'notes/': 'notes', cal: 'calendar',
}

/** Every command, as `help` prints it and the palette's ">" mode lists it (`run` is what Enter runs). */
export const COMMANDS: { cmd: string; about: string; run?: string }[] = [
  { cmd: 'today', about: 'open a page: map, today, workspaces, inbox, calendar, prep, notes, models' },
  { cmd: 'ws <name>', about: 'open a workspace: research, academic, internships, realtorch, prep', run: 'ws research' },
  { cmd: 'ws open', about: 'open all of the open workspace: its windows, tabs, chatgpt and claude' },
  { cmd: 'ws close "<note>"', about: 'close it with a one-line note: saves tabs, parks them by mode', run: 'ws close' },
  { cmd: 'ws save', about: 'save the chrome window used last as its tabs' },
  { cmd: 'ws last', about: 'add the window used just before waypoint' },
  { cmd: 'ws file', about: 'file the front window here' },
  { cmd: 'ws park', about: 'sleep every window of the open workspace' },
  { cmd: 'tabs', about: 'list its saved tabs and what close does with each' },
  { cmd: 'tab <n> close|sleep|live', about: 'set what close does with tab n', run: 'tab 1 sleep' },
  { cmd: 'win <n>', about: 'flip window n live or hidden (win alone lists them)', run: 'win' },
  { cmd: 'todos', about: 'list the to dos, numbered as in today.md' },
  { cmd: 'add <to do>', about: 'add a to do: add read paper #research fri 30m !', run: 'add ' },
  { cmd: 'done <n>', about: 'mark to do n done, or open again', run: 'done 1' },
  { cmd: 'timer <n>', about: 'start the focus timer on to do n (or a word of its title)', run: 'timer 1' },
  { cmd: 'focus', about: 'start or stop the 25 min focus timer' },
  { cmd: 'mail <n>', about: 'open thread n of the inbox list', run: 'mail 1' },
  { cmd: 'mail all | mail priority', about: 'the inbox tabs: all, or needs reply / priority', run: 'mail priority' },
  { cmd: 'mail flag', about: 'flag the open thread priority (waypoint only, never a gmail label)' },
  { cmd: 'mail original', about: 'show the open email as sent, or the cleaned view again' },
  { cmd: 'mail sync', about: 'sync mail and calendar now' },
  { cmd: 'mail gmail', about: 'open the thread in gmail (the classwork tab group)' },
  { cmd: 'prep start | prep stop', about: 'the practice timer: counts up, logs the minutes on stop', run: 'prep start' },
  { cmd: 'prep sync', about: 'read the neetcode notes in obsidian and take their done state' },
  { cmd: 'lc <link or slug>', about: 'add a problem: lc two-sum, or a leetcode or neetcode link', run: 'lc ' },
  { cmd: 'review <n>', about: 'review problem n of prep.test.py (or a word of its name)', run: 'review 1' },
  { cmd: 'test <account>', about: 'ask an account for its sign-in: claude, api, ollama, chatgpt, gemini', run: 'test chatgpt' },
  { cmd: 'test <account> call', about: 'one short model call; it uses tokens' },
  { cmd: 'cap +10 | cap -10', about: 'raise or lower the daily token cap by 10K', run: 'cap +10' },
  { cmd: 'story check', about: "read zero2sudo's story for internships (on a click only)" },
  { cmd: 'add <n> | skip <n>', about: 'add suggested internship n to the sheet, or skip it', run: 'add 1' },
  { cmd: 'status | log | tokens', about: "print the map's panels here", run: 'status' },
  { cmd: 'problems', about: 'open the problems panel' },
  { cmd: 'theme <name>', about: 'switch the color theme', run: 'theme merge' },
  { cmd: 'clear', about: 'clear this terminal' },
  { cmd: 'help <command>', about: 'every command with its parts, or one command and an example', run: 'help' },
]

/** What each part of a command can be. */
const PARTS: Record<string, string> = {
  '<n>': 'the number beside it on its page, from 1',
  'done <n>': 'its number in todos or today.md, or a word of its title',
  'timer <n>': 'its number in todos or today.md, or a word of its title',
  'review <n>': 'its number in prep.test.py, or a word of its name',
  'win <n>': 'its number in the list win prints',
  'tab <n>': 'its number in the list tabs prints',
  'add <n>': 'its number under suggested internships',
  '<command>': 'a command from this list, like ws or mail',
  '<name>': 'a workspace, or the start of its name',
  'theme <name>': `one of ${THEME_IDS.join(', ')}`,
  '"<note>"': 'one line on where you left off, in quotes or not',
  '<note>': 'one line on where you left off, in quotes or not',
  '<to do>': 'a title, then in any order: #workspace, a day (fri, tmrw, 12.15), a length (30m, 1.5h), ! for priority or ~ for low',
  '<link or slug>': 'a leetcode or neetcode link, or the name in one: two-sum',
  '<account>': 'claude, api, ollama, chatgpt or gemini',
}
const CHOICES: Record<string, [string, string][]> = {
  tab: [['close|sleep|live', 'closed for good, unloaded in place, or kept open']],
  cap: [['+10|-10', 'thousands of tokens, 10 at a time']],
  today: [['page', 'its name, or its file: today.md, week.ics, prep.test.py']],
}
export const ROWS: HelpRow[] = COMMANDS.map((c) => ({
  use: c.cmd, about: c.about, example: c.run?.trim(),
  params: [...paramsOf(c.cmd, PARTS), ...(CHOICES[c.cmd.split(' ')[0]] ?? [])],
}))
export const HELP: string[] = COMMANDS.map((c) => `${c.cmd.padEnd(28)}${c.about}`)

function screenFor(word: string): Screen | null {
  const w = word.toLowerCase()
  const hit = SCREENS.find((x) => x.id === w || x.label.toLowerCase() === w)
  return hit ? hit.id : (FILES[w] ?? null)
}

function wsFor(word: string, data: DemoData): number {
  const w = word.toLowerCase().replace(/\.ws$|\/$/, '')
  if (!w) return -1
  return data.workspaces.findIndex((x) => x.id === w || x.name.toLowerCase().startsWith(w))
}

const unquote = (x: string) => x.trim().replace(/^["'“](.*)["'”]$/, '$1').trim()
const num = (x: string) => (/^\d+$/.test(x) ? Number(x) : null)

const ACCOUNT_WORDS: [RegExp, string][] = [
  [/^(claude|pro|claude pro|claude-pro)$/, 'Claude Pro'],
  [/^(api|anthropic|anthropic api|key)$/, 'Anthropic API'],
  [/^(ollama|local)$/, 'Ollama'],
  [/^(chatgpt|gpt|codex|openai)$/, 'ChatGPT'],
  [/^(gemini|google)$/, 'Gemini'],
]

export function accountFor(word: string, data: DemoData): string | null {
  const w = word.toLowerCase().trim()
  const hit = ACCOUNT_WORDS.find(([re]) => re.test(w))
  return hit ? hit[1] : (data.accounts.find((a) => a.name.toLowerCase() === w)?.name ?? null)
}

const TAB_MODES: Record<string, TabMode> = { close: 'close', sleep: 'sleep', live: 'live', keep: 'live', 'keep live': 'live' }
const WS_ACTIONS: Record<string, WsAction> = { open: 'open', 'open-all': 'open', close: 'close', save: 'save', last: 'last', add: 'last', file: 'file', park: 'park' }
const MAIL_ACTIONS: Record<string, MailAction> = {
  flag: 'flag', priority: 'priority', original: 'original', raw: 'original', sync: 'sync', gmail: 'gmail', all: 'all',
}

export function parseCommand(input: string, data: DemoData): Command {
  const raw = input.trim()
  if (!raw) return { kind: 'empty' }
  const head = raw.split(/\s+/)[0]
  const cmd = head.toLowerCase()
  const arg = raw.slice(head.length).trim()
  const a1 = arg.split(/\s+/)[0]?.toLowerCase() ?? ''
  const rest = arg.slice(a1.length).trim()
  switch (cmd) {
    case 'help': case '?': return arg ? { kind: 'help', of: arg } : { kind: 'help' }
    case 'clear': case 'cls': return { kind: 'clear' }
    case 'focus': return { kind: 'focus' }
    case 'todos': return { kind: 'todos' }
    case 'tabs': return { kind: 'tabs' }
    case 'status': case 'log': case 'tokens': case 'problems': return { kind: 'show', what: cmd }
    case 'story': return !arg || a1 === 'check' ? { kind: 'story' } : { kind: 'error', message: 'try: story check' }
    case 'add':
    case 'skip': {
      const n = num(arg)
      if (n !== null) {
        if (n < 1 || n > data.suggested.length) return { kind: 'error', message: `no suggested internship ${n}. there are ${data.suggested.length}: ws internships` }
        return { kind: 'suggest', verdict: cmd === 'add' ? 'added' : 'skipped', n }
      }
      if (cmd === 'skip') return { kind: 'error', message: 'skip needs a number, like: skip 2' }
      return arg ? { kind: 'add', text: arg } : { kind: 'error', message: 'add needs a to do, like: add read paper #research fri 30m' }
    }
    case 'done': return arg ? { kind: 'done', ref: arg } : { kind: 'error', message: 'done needs a to do number, like: done 2 (todos lists them)' }
    case 'timer': return { kind: 'timer', ref: arg || null }
    case 'win': {
      if (!arg) return { kind: 'win', n: null }
      const n = num(arg)
      return n === null ? { kind: 'error', message: 'win needs a number, like: win 2' } : { kind: 'win', n }
    }
    case 'tab': {
      const n = num(a1)
      const mode = TAB_MODES[rest.toLowerCase()]
      if (n === null) return { kind: 'error', message: 'tab needs a number and a mode, like: tab 2 sleep' }
      if (!mode) return { kind: 'error', message: `tab ${n} needs a mode: close, sleep or live` }
      return { kind: 'tab', n, mode }
    }
    case 'mail': {
      if (!arg) return { kind: 'go', screen: 'inbox' }
      const n = num(a1)
      if (n !== null) return { kind: 'mailOpen', n }
      if (a1 === 'send') return { kind: 'error', message: 'waypoint never sends or drafts mail' }
      const action = MAIL_ACTIONS[a1]
      return action ? { kind: 'mail', action } : { kind: 'error', message: `mail ${a1}? try: flag, original, sync, gmail, all, priority` }
    }
    case 'prep': {
      if (!arg) return { kind: 'go', screen: 'prep' }
      if (a1 === 'start' || a1 === 'stop' || a1 === 'sync') return { kind: 'prep', action: a1 }
      return { kind: 'error', message: 'try: prep start, prep stop, prep sync' }
    }
    case 'lc': return arg ? { kind: 'lc', text: arg } : { kind: 'error', message: 'lc needs a problem, like: lc two-sum' }
    case 'review': return arg ? { kind: 'review', ref: arg } : { kind: 'go', screen: 'prep' }
    case 'test': {
      const call = /\s+call$/i.test(arg)
      const name = accountFor(arg.replace(/\s+call$/i, ''), data)
      return name ? { kind: 'test', account: name, ...(call && { call }) } : { kind: 'error', message: 'test what? claude, api, ollama, chatgpt or gemini' }
    }
    case 'cap': {
      const m = /^([+-−])\s*(\d+)\s*k?$/i.exec(arg)
      if (m) return { kind: 'cap', by: (m[1] === '+' ? 1 : -1) * Number(m[2]) }
      if (a1 === 'up') return { kind: 'cap', by: 10 }
      if (a1 === 'down') return { kind: 'cap', by: -10 }
      return { kind: 'error', message: 'try: cap +10 or cap -10' }
    }
    case 'theme': {
      const id = themeFor(arg)
      return id ? { kind: 'theme', id } : { kind: 'error', message: `themes: ${THEME_IDS.join(', ')}` }
    }
    case 'sync': return { kind: 'error', message: 'sync what? mail sync or prep sync' }
    case 'ws':
    case 'cd':
    case 'open': {
      if (!arg) return cmd === 'ws' ? { kind: 'go', screen: 'workspaces' } : { kind: 'error', message: `${cmd} needs a name. type help` }
      if (cmd === 'ws' && WS_ACTIONS[a1]) {
        const action = WS_ACTIONS[a1]
        return action === 'close' ? { kind: 'wsAction', action, note: unquote(rest) } : { kind: 'wsAction', action }
      }
      const i = wsFor(arg, data)
      if (i >= 0) return { kind: 'ws', index: i }
      const sc = screenFor(arg)
      if (sc && cmd !== 'ws') return { kind: 'go', screen: sc }
      return { kind: 'error', message: `no workspace "${arg}". try: research, academic, internships, realtorch, prep` }
    }
  }
  const sc = screenFor(raw)
  if (sc) return { kind: 'go', screen: sc }
  return { kind: 'error', message: `command not found: ${head}. type help` }
}

/** "3" is the third in the list; a word finds the first whose title has it. */
export function pick<T>(ref: string, list: T[], title: (x: T) => string): T | null {
  const n = num(ref.trim())
  if (n !== null) return list[n - 1] ?? null
  const w = ref.trim().toLowerCase()
  return list.find((x) => title(x).toLowerCase().includes(w)) ?? null
}

// Cyber code: the command line, parsed without side effects (code.test.ts). Workspaces go by the short names on
// their vertical tags (res, aca, int, rtx, pre) or by name; to dos, windows and notes by their line numbers.

import { SCREENS, type Screen } from '../../demo'
import { THEME_IDS, type ThemeId } from './themes'

export type Command =
  | { kind: 'empty' }
  | { kind: 'help' | 'clear' | 'log' | 'todos' | 'search' | 'focus' | 'play' | 'next' | 'prev' }
  | { kind: 'go'; screen: Screen }
  | { kind: 'ws'; index: number }
  | { kind: 'wake' | 'sleep'; index: number | null }
  | { kind: 'win'; index: number | null; n: number }
  | { kind: 'done' | 'timer'; n: number }
  | { kind: 'add'; text: string }
  | { kind: 'note'; ref: string }
  | { kind: 'mode'; mode: 'edit' | 'preview' }
  | { kind: 'cap'; up: boolean }
  | { kind: 'theme'; id: ThemeId }
  | { kind: 'error'; message: string }

export type Ws = { id: string; name: string; short: string }
export const IN_DRAFT: Screen[] = ['map', 'today', 'notes']

export const HELP: [string, string][] = [
  ['map, today, notes', 'open a page'],
  ['ws <tag>', 'select a workspace: res, aca, int, rtx, pre'],
  ['wake <tag>, sleep <tag>', 'open or sleep all of its windows'],
  ['win <tag> <n>', 'wake or sleep window n'],
  ['add <to do>', 'add read paper #research fri 30m !'],
  ['done <n>', 'mark to do n done, or open again'],
  ['timer <n>', 'start the focus timer on to do n'],
  ['focus', 'start or stop the 25 min focus timer'],
  ['todos', 'list the to dos with their numbers'],
  ['note <n>', 'open note n, or a word of its title'],
  ['edit, preview', 'how the note shows'],
  ['play, next, prev', 'the music'],
  ['cap +10, cap -10', 'raise or lower the daily token cap by 10K'],
  ['theme <name>', 'orbital, glow or mono'],
  ['log, search, clear', 'recent actions, the switcher, empty this list'],
]

export function parseCommand(input: string, wss: Ws[]): Command {
  const raw = input.trim()
  if (!raw) return { kind: 'empty' }
  const [head, ...args] = raw.split(/\s+/)
  const cmd = head.toLowerCase()
  const arg = raw.slice(head.length).trim()
  const err = (message: string): Command => ({ kind: 'error', message })
  const wsAt = (w: string | undefined) => (w ? wss.findIndex((x) => [x.short.toLowerCase(), x.id].includes(w.toLowerCase()) || x.name.toLowerCase().startsWith(w.toLowerCase())) : -1)
  const int = (w: string | undefined) => (w && /^\d+$/.test(w) ? Number(w) : null)
  const tags = wss.map((w) => w.short.toLowerCase()).join(', ')
  switch (cmd) {
    case 'help': case '?': return { kind: 'help' }
    case 'clear': case 'log': case 'todos': case 'search': case 'focus': case 'play': case 'next': case 'prev': return { kind: cmd }
    case 'pause': return { kind: 'play' }
    case 'edit': case 'preview': return { kind: 'mode', mode: cmd }
    case 'add': return arg ? { kind: 'add', text: arg } : err('add needs a title, like: add read paper #research fri 30m')
    case 'done': case 'timer': {
      const n = int(args[0])
      return n === null ? err(`${cmd} needs a number, like: ${cmd} 2`) : { kind: cmd, n }
    }
    case 'ws': {
      const i = wsAt(args[0])
      return i < 0 ? err(`workspaces: ${tags}`) : { kind: 'ws', index: i }
    }
    case 'wake': case 'sleep': {
      if (!args[0]) return { kind: cmd, index: null }
      const i = wsAt(args[0])
      return i < 0 ? err(`workspaces: ${tags}`) : { kind: cmd, index: i }
    }
    case 'win': {
      const only = int(args[0])
      if (only !== null) return { kind: 'win', index: null, n: only }
      const i = wsAt(args[0])
      const n = int(args[1])
      return i < 0 || n === null ? err('win needs a workspace and a number, like: win res 2') : { kind: 'win', index: i, n }
    }
    case 'note': return arg ? { kind: 'note', ref: arg } : { kind: 'go', screen: 'notes' }
    case 'cap': return /^[+-]\s*10k?$/i.test(arg) ? { kind: 'cap', up: arg.startsWith('+') } : err('try: cap +10 or cap -10')
    case 'theme': {
      const id = THEME_IDS.find((t) => t === args[0]?.toLowerCase())
      return id ? { kind: 'theme', id } : err(`themes: ${THEME_IDS.join(', ')}`)
    }
  }
  const screen = SCREENS.find((s) => s.id === cmd)
  if (screen) return IN_DRAFT.includes(screen.id) ? { kind: 'go', screen: screen.id } : err(`${screen.label} is not in this draft`)
  return err(`no command "${head}". help lists them`)
}

/** What the line could become: the first whole command that starts with it. */
export function complete(text: string, all: string[]): string | null {
  if (!text.trim()) return null
  const t = text.toLowerCase()
  return all.find((c) => c.startsWith(t) && c !== t) ?? null
}

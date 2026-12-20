// Code editor direction: the terminal's commands, parsed without side effects (terminal.test.ts).
// help, today, inbox (any page by name or file), ws <name>, focus, clear, add <to do>.

import { SCREENS, type Screen } from '../../demo'
import { WORKSPACES } from '../../sample'

export type Command =
  | { kind: 'empty' }
  | { kind: 'help' }
  | { kind: 'clear' }
  | { kind: 'focus' }
  | { kind: 'go'; screen: Screen }
  | { kind: 'ws'; index: number }
  | { kind: 'add'; text: string }
  | { kind: 'error'; message: string }

const FILES: Record<string, Screen> = {
  'map.wp': 'map', 'today.md': 'today', 'inbox.mbox': 'inbox', 'week.ics': 'calendar', 'week': 'calendar',
  'prep.test.py': 'prep', 'models.toml': 'models', 'notes/': 'notes', 'mail': 'inbox', 'cal': 'calendar',
}

export const HELP = [
  'help             this list',
  'today, inbox     open a page (also map, workspaces, notes, calendar, prep, models)',
  'ws <name>        open a workspace: research, academic, internships, realtorch, prep',
  'focus            start or stop the 25 min focus timer',
  'add <to do>      add a to do: add read paper #research fri 30m !',
  'clear            clear this terminal',
]

function screenFor(word: string): Screen | null {
  const w = word.toLowerCase()
  const hit = SCREENS.find((x) => x.id === w || x.label.toLowerCase() === w)
  return hit ? hit.id : (FILES[w] ?? null)
}

function wsFor(word: string): number {
  const w = word.toLowerCase().replace(/\.ws$|\/$/, '')
  if (!w) return -1
  return WORKSPACES.findIndex((x) => x.id === w || x.name.toLowerCase().startsWith(w))
}

export function parseCommand(input: string): Command {
  const raw = input.trim()
  if (!raw) return { kind: 'empty' }
  const head = raw.split(/\s+/)[0]
  const cmd = head.toLowerCase()
  const arg = raw.slice(head.length).trim()
  if (cmd === 'help' || cmd === '?') return { kind: 'help' }
  if (cmd === 'clear' || cmd === 'cls') return { kind: 'clear' }
  if (cmd === 'focus') return { kind: 'focus' }
  if (cmd === 'add') return arg ? { kind: 'add', text: arg } : { kind: 'error', message: 'add needs a to do, like: add read paper #research fri 30m' }
  if (cmd === 'ws' || cmd === 'cd' || cmd === 'open') {
    if (!arg) return cmd === 'ws' ? { kind: 'go', screen: 'workspaces' } : { kind: 'error', message: `${cmd} needs a name. type help` }
    const i = wsFor(arg)
    if (i >= 0) return { kind: 'ws', index: i }
    const sc = screenFor(arg)
    if (sc && cmd !== 'ws') return { kind: 'go', screen: sc }
    return { kind: 'error', message: `no workspace "${arg}". try: research, academic, internships, realtorch, prep` }
  }
  const sc = screenFor(raw)
  if (sc) return { kind: 'go', screen: sc }
  return { kind: 'error', message: `command not found: ${head}. type help` }
}

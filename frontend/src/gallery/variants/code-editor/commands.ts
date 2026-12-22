// Code editor direction: what each terminal command does. It calls the shared demo actions and returns the
// lines the terminal prints; the action's own log line follows in the transcript, so output stays short.

import { parseTask } from '../../../tasks/parse'
import { problemTitle, type Screen } from '../../demo'
import { NOW, STATUS, TOKENS_14D, TOKENS_TODAY_K, WORKSPACES } from '../../sample'
import type { Demo } from '../../useDemo'
import { fileName, type Problem } from './doc'
import { bar, lc, pad, spark, trunc } from './lib'
import { THEME_IDS, type ThemeId } from './themes'
import { HELP, pick, type Command } from './terminal'

export type Out = { t: string; c: string }
export type Env = {
  d: Demo
  go: (s: Screen) => void
  openWs: (i: number) => void
  theme: ThemeId
  setTheme: (id: ThemeId) => void
  showProblems: () => void
  problems: Problem[]
  clear: () => void
}

export const BOXES = WORKSPACES.map((w, i) => ({ id: i + 1, name: w.name }))
const WEEKDAY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

/** What the add field will make of a line, as an inlay hint: → "read paper" · research · fri · 90m · high. */
export function parseHint(text: string): { ok: boolean; t: string } {
  if (!text.trim()) return { ok: true, t: '' }
  const p = parseTask(text, BOXES, NOW.iso)
  if (!p.ok) return { ok: false, t: lc(p.error) }
  const t = p.task
  const parts = [`"${t.title}"`]
  if (t.node_id) parts.push(lc(WORKSPACES[t.node_id - 1].name))
  if (t.due) parts.push(t.due === NOW.iso ? 'today' : WEEKDAY[new Date(`${t.due}T12:00:00`).getDay()])
  if (t.minutes) parts.push(t.minutes >= 60 && t.minutes % 30 === 0 ? `${t.minutes / 60}h` : `${t.minutes}m`)
  if (t.importance !== 2) parts.push(t.importance === 3 ? 'high' : 'low')
  return { ok: true, t: `→ ${parts.join(' · ')}` }
}

const SCREEN_FOR_SUGGEST = 2

export function execute(c: Command, env: Env): Out[] {
  const { d } = env
  const v = d.view
  const ws = v.workspace
  const line = (t: string, cl = 'dim'): Out => ({ t: `  ${t}`, c: cl })
  const err = (t: string): Out[] => [line(t, 'hot')]
  switch (c.kind) {
    case 'empty': return []
    case 'help': return [line('commands (tab bar files open too: today.md, week.ics, prep.test.py)', 'com'), ...HELP.map((t) => line(t))]
    case 'clear':
      env.clear()
      return []
    case 'focus':
      d.toggleFocus()
      return []
    case 'go':
      env.go(c.screen)
      return [line(`opened ${fileName(c.screen, { ...d.state, screen: c.screen })}`, 'str')]
    case 'ws':
      env.openWs(c.index)
      return [line(`opened ${WORKSPACES[c.index].id}.ws`, 'str')]
    case 'wsAction': {
      env.go('workspaces')
      switch (c.action) {
        case 'open': d.openAll(); break
        case 'save': d.saveTabs(); break
        case 'last': d.addLastWindow(); break
        case 'file': d.fileHere(); break
        case 'park': d.park(); break
        case 'close':
          d.closeWorkspace(c.note ?? '')
          return c.note ? [line(`note: "${c.note}"`, 'str')] : [line('no note kept. ws close "where you stopped" keeps one', 'com')]
      }
      return []
    }
    case 'tabs':
      return [
        line(`${ws.id}.ws: saved tabs, and what close does with each`, 'com'),
        ...v.tabs.map((t, i) => line(`${String(i + 1).padStart(2)}  ${pad(`[${t.mode === 'live' ? 'keep live' : t.mode}]`, 12)}${pad(trunc(lc(t.title), 32), 34)}${t.site}`, 'txt')),
        line('tab <n> close|sleep|live sets one', 'com'),
      ]
    case 'tab': {
      const t = v.tabs[c.n - 1]
      if (!t) return err(`${ws.id}.ws has ${v.tabs.length} tabs. type tabs`)
      env.go('workspaces')
      d.setTabMode(ws.id, t.index, c.mode)
      return []
    }
    case 'win': {
      if (c.n === null) {
        return [line(`${ws.id}.ws windows`, 'com'), ...ws.windows.map((w, i) => line(`${String(i + 1).padStart(2)}  ${w.mode === 'live' ? '● live  ' : '○ asleep'}  ${pad(lc(w.app), 10)}${lc(w.title)}`, 'txt'))]
      }
      const w = ws.windows[c.n - 1]
      if (!w) return err(`${ws.id}.ws has ${ws.windows.length} windows. type win`)
      env.go('workspaces')
      d.flipWindow(ws.id, w.index)
      return []
    }
    case 'add': {
      const p = parseTask(c.text, BOXES, NOW.iso)
      if (!p.ok) return err(lc(p.error))
      d.addTodo(c.text)
      return []
    }
    case 'todos':
      return v.todos.map((t, i) => line(`${String(i + 1).padStart(2)}  ${t.done ? '[x]' : '[ ]'} ${pad(trunc(lc(t.text), 30), 31)}${pad('#' + t.ws, 13)}${pad(lc(t.when), 9)}${t.urgent ? '!' : ''}`, t.done ? 'dim' : 'txt'))
    case 'done': {
      const t = pick(c.ref, v.todos, (x) => x.text)
      if (!t) return err(`no to do "${c.ref}". type todos`)
      d.toggleTodo(t.id)
      return []
    }
    case 'timer': {
      const open = v.todos.filter((t) => !t.done)
      if (c.ref === null) return [line('timer <n> starts focus on a to do:', 'com'), ...v.todos.map((t, i) => line(`${String(i + 1).padStart(2)}  ${lc(t.text)}${t.done ? '  (done)' : ''}`, t.done ? 'dim' : 'txt'))]
      const t = pick(c.ref, v.todos, (x) => x.text)
      if (!t) return err(`no to do "${c.ref}". type todos`)
      if (t.done) return err(`${lc(t.text)} is done. ${open.length} are open`)
      d.startTodo(t.id)
      return []
    }
    case 'mail': {
      env.go('inbox')
      switch (c.action) {
        case 'flag': d.togglePriority(v.mail.id); break
        case 'original':
          d.toggleOriginal()
          return [line(v.mail.original ? `${v.mail.id}.eml: cleaned view` : `${v.mail.id}.eml: as sent`, 'str')]
        case 'sync': d.syncMail(); break
        case 'gmail': d.openInGmail(); break
        case 'save':
          if (!v.mail.draft.trim()) return err('write a reply first: the draft is empty')
          d.saveDraft()
          return [line('saved to gmail as a draft. waypoint never sends mail', 'str')]
        case 'all':
        case 'priority':
          d.setMailFilter(c.action)
          return [line(c.action === 'all' ? `all: ${v.mailCounts.all} threads` : `needs reply / priority: ${v.mailCounts.priority} threads`, 'str')]
      }
      return []
    }
    case 'mailOpen': {
      const m = v.mails[c.n - 1]
      if (!m) return err(`the list has ${v.mails.length} threads`)
      env.go('inbox')
      d.selectMail(m.id)
      return [line(`opened ${m.id}.eml: ${lc(m.subject)}`, 'str')]
    }
    case 'prep':
      if (c.action === 'sync') {
        env.go('prep')
        d.prepSync()
        return []
      }
      if ((c.action === 'start') === v.prep.running) return err(v.prep.running ? `the practice timer is running: ${v.prep.run}` : 'the practice timer is not running. prep start')
      d.togglePrepTimer()
      return []
    case 'lc': {
      const title = problemTitle(c.text)
      if (!title) return err('paste a leetcode or neetcode link, or a slug like two-sum')
      if (v.reviews.some((r) => r.problem === title)) return err(`${lc(title)} is already in the log`)
      env.go('prep')
      d.addProblem(c.text)
      return []
    }
    case 'review': {
      const r = pick(c.ref, v.reviews, (x) => x.problem)
      if (!r) return err(`no review "${c.ref}" in prep.test.py`)
      if (r.reviewed) return err(`${lc(r.problem)} is already reviewed`)
      env.go('prep')
      d.review(r.problem)
      return []
    }
    case 'test':
      d.testAccount(c.account)
      return [line(`testing ${lc(c.account)}, one short call`, 'com')]
    case 'cap': {
      env.go('models')
      const times = Math.max(1, Math.round(Math.abs(c.by) / 10))
      for (let i = 0; i < times; i++) (c.by > 0 ? d.capUp : d.capDown)()
      return []
    }
    case 'story':
      env.openWs(SCREEN_FOR_SUGGEST)
      d.checkStory()
      return []
    case 'suggest': {
      const x = v.suggestions[c.n - 1]
      if (x.state) return err(`${lc(x.company)} is already ${x.state === 'added' ? 'in the sheet' : 'skipped'}`)
      env.openWs(SCREEN_FOR_SUGGEST)
      if (c.verdict === 'added') d.addSuggestion(x.index)
      else d.skipSuggestion(x.index)
      return []
    }
    case 'theme':
      if (c.id === null) {
        // Four to a row, so all of them fit the terminal's five lines.
        const cells = THEME_IDS.map((id) => `${id === env.theme ? '●' : '○'} ${pad(id, 12)}`)
        return [line('themes. theme <name> switches', 'com'), ...[0, 4, 8].map((i) => line(cells.slice(i, i + 4).join('').trimEnd(), 'txt'))]
      }
      env.setTheme(c.id)
      return [line(`theme ${c.id}`, 'str')]
    case 'show':
      if (c.what === 'problems') {
        env.showProblems()
        return []
      }
      if (c.what === 'status') return STATUS.map((x) => line(`${x.ok ? '✓' : '✗'} ${pad(lc(x.name), 18)}${lc(x.detail)}`, x.ok ? 'txt' : 'hot'))
      if (c.what === 'log') return d.state.log.map((e) => line(`${lc(e.time).padStart(8)}  ${pad(lc(e.verb), 9)}${lc(e.what)}`, 'txt'))
      return [
        line(`${spark(TOKENS_14D)}  14 days, 1 to 14 december`, 'num'),
        line(`today ${Math.round(TOKENS_TODAY_K * 1000)} of ${d.state.capK * 1000}  ${bar(TOKENS_TODAY_K / d.state.capK, 20)}`, 'txt'),
      ]
    case 'error': return err(c.message)
  }
}

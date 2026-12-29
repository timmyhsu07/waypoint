// Code editor direction: what each terminal command does. It calls the shared demo actions and returns the
// lines the terminal prints; the action's own log line follows in the transcript, so output stays short.

import { parseTask } from '../../../tasks/parse'
import { problemTitle, type Screen } from '../../demo'
import type { DemoData } from '../../sample'
import type { Demo } from '../../useDemo'
import { fileName, type Problem } from './doc'
import { bar, lc, nowOf, pad, spark, trunc } from './lib'
import { helpFor, helpText, type HelpRow } from '../../kit/help'
import { ROWS, pick, type Command } from './terminal'
import { openSync } from '../../kit/sync'

export type Out = { t: string; c: string }
export type Env = {
  d: Demo
  go: (s: Screen) => void
  openWs: (i: number) => void
  setTheme: (id: string) => void
  showProblems: () => void
  problems: Problem[]
  clear: () => void
}

export const boxesOf = (data: DemoData) => data.workspaces.map((w, i) => ({ id: i + 1, name: w.name }))
const WEEKDAY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

/** What the add field will make of a line, as an inlay hint: → "read paper" · research · fri · 90m · high. */
export function parseHint(text: string, data: DemoData): { ok: boolean; t: string } {
  if (!text.trim()) return { ok: true, t: '' }
  const today = nowOf(data).iso
  const p = parseTask(text, boxesOf(data), today)
  if (!p.ok) return { ok: false, t: lc(p.error) }
  const t = p.task
  const parts = [`"${t.title}"`]
  if (t.node_id) parts.push(lc(data.workspaces[t.node_id - 1]?.name ?? 'a box'))
  if (t.due) parts.push(t.due === today ? 'today' : WEEKDAY[new Date(`${t.due}T12:00:00`).getDay()])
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
    case 'help': {
      const rows = c.of ? helpFor(ROWS, c.of) : ROWS
      if (!rows.length) return err(`no command called ${c.of}. help lists them all`)
      const text = (r: HelpRow) => helpText(r, 30, !!c.of).map((t, i) => line(t, i ? 'dim' : 'str'))
      return [line(c.of ? `help for ${c.of}` : 'every command: what it does, then what each part can be', 'com'), ...rows.flatMap(text), ...(c.of ? [] : [line('help <command> shows one with an example', 'com')])]
    }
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
      return [line(`opened ${d.state.data.workspaces[c.index]?.id ?? 'a box'}.ws`, 'str')]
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
        return [line(`${ws.id}.ws windows`, 'com'), ...ws.windows.map((w, i) => line(`${String(i + 1).padStart(2)}  ${w.mode === 'live' ? '● live  ' : '○ hidden'}  ${pad(lc(w.app), 10)}${lc(w.title)}`, 'txt'))]
      }
      const w = ws.windows[c.n - 1]
      if (!w) return err(`${ws.id}.ws has ${ws.windows.length} windows. type win`)
      env.go('workspaces')
      d.flipWindow(ws.id, w.index)
      return []
    }
    case 'add': {
      const p = parseTask(c.text, boxesOf(d.state.data), nowOf(d.state.data).iso)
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
          if (d.live) return err('open in gmail to see the original')
          d.toggleOriginal()
          return [line(v.mail.original ? `${v.mail.id}.eml: cleaned view` : `${v.mail.id}.eml: as sent`, 'str')]
        case 'sync': openSync(); d.syncMail(); break
        case 'gmail': d.openInGmail(); break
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
        openSync()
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
      if (d.live) return [line('choose a review result in Prep', 'com')]
      d.review(r.problem)
      return []
    }
    case 'test':
      if (c.call) d.callAccount(c.account)
      else d.testAccount(c.account)
      return [line(c.call ? `calling ${lc(c.account)} once, it uses tokens` : `asking ${lc(c.account)} for its sign-in, no tokens`, 'com')]
    case 'cap': {
      env.go('models')
      const times = Math.max(1, Math.round(Math.abs(c.by) / 10))
      for (let i = 0; i < times; i++) (c.by > 0 ? d.capUp : d.capDown)()
      return []
    }
    case 'story':
      openSync()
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
      env.setTheme(c.id)
      return [line(`theme ${c.id}`, 'str')]
    case 'show':
      if (c.what === 'problems') {
        env.showProblems()
        return []
      }
      if (c.what === 'status') return d.state.data.status.map((x) => line(`${x.ok ? '✓' : '✗'} ${pad(lc(x.name), 18)}${lc(x.detail)}`, x.ok ? 'txt' : 'hot'))
      if (c.what === 'log') return d.state.log.map((e) => line(`${lc(e.time).padStart(8)}  ${pad(lc(e.verb), 9)}${lc(e.what)}`, 'txt'))
      return [
        line(`${spark(d.state.data.tokens14d)}  14 days`, 'num'),
        line(`today ${Math.round(d.state.data.tokensTodayK * 1000)} of ${d.state.capK * 1000}  ${bar(d.state.data.tokensTodayK / Math.max(1, d.state.capK), 20)}`, 'txt'),
      ]
    case 'error': return err(c.message)
  }
}

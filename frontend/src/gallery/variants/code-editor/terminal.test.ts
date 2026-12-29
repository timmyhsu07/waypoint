import { describe, expect, it } from 'vitest'
import { SAMPLE_DATA } from '../../sample'
import { helpFor, helpText } from '../../kit/help'
import { COMMANDS, HELP, ROWS, accountFor as accountForIn, parseCommand, pick } from './terminal'

const parse = (x: string) => parseCommand(x, SAMPLE_DATA)
const accountFor = (x: string) => accountForIn(x, SAMPLE_DATA)

describe('terminal', () => {
  it('parses pages, workspaces and the basics', () => {
    expect(parse('help')).toEqual({ kind: 'help' })
    expect(parse(' today ')).toEqual({ kind: 'go', screen: 'today' })
    expect(parse('inbox.mbox')).toEqual({ kind: 'go', screen: 'inbox' })
    expect(parse('ws research')).toEqual({ kind: 'ws', index: 0 })
    expect(parse('ws rt')).toMatchObject({ kind: 'error' })
    expect(parse('ws real')).toEqual({ kind: 'ws', index: 3 })
    expect(parse('cd prep/')).toEqual({ kind: 'ws', index: 4 })
    expect(parse('ws')).toEqual({ kind: 'go', screen: 'workspaces' })
    expect(parse('focus')).toEqual({ kind: 'focus' })
    expect(parse('clear')).toEqual({ kind: 'clear' })
    expect(parse('rm -rf')).toMatchObject({ kind: 'error', message: 'command not found: rm. type help' })
    expect(parse('')).toEqual({ kind: 'empty' })
  })

  it('parses the workspace actions, tabs and windows', () => {
    expect(parse('ws close "stopped at UMAP sweep"')).toEqual({ kind: 'wsAction', action: 'close', note: 'stopped at UMAP sweep' })
    expect(parse('ws close')).toEqual({ kind: 'wsAction', action: 'close', note: '' })
    expect(parse('ws open')).toEqual({ kind: 'wsAction', action: 'open' })
    expect(parse('ws save')).toEqual({ kind: 'wsAction', action: 'save' })
    expect(parse('ws last')).toEqual({ kind: 'wsAction', action: 'last' })
    expect(parse('ws file')).toEqual({ kind: 'wsAction', action: 'file' })
    expect(parse('tabs')).toEqual({ kind: 'tabs' })
    expect(parse('tab 2 sleep')).toEqual({ kind: 'tab', n: 2, mode: 'sleep' })
    expect(parse('tab 1 keep live')).toEqual({ kind: 'tab', n: 1, mode: 'live' })
    expect(parse('tab 2')).toMatchObject({ kind: 'error', message: 'tab 2 needs a mode: close, sleep or live' })
    expect(parse('win')).toEqual({ kind: 'win', n: null })
    expect(parse('win 4')).toEqual({ kind: 'win', n: 4 })
  })

  it('parses to dos, timers and suggestions apart', () => {
    expect(parse('add Read paper #research fri 30m')).toEqual({ kind: 'add', text: 'Read paper #research fri 30m' })
    expect(parse('add 1')).toEqual({ kind: 'suggest', verdict: 'added', n: 1 })
    expect(parse('skip 3')).toEqual({ kind: 'suggest', verdict: 'skipped', n: 3 })
    expect(parse('add 9')).toMatchObject({ kind: 'error' })
    expect(parse('add')).toMatchObject({ kind: 'error' })
    expect(parse('timer 3')).toEqual({ kind: 'timer', ref: '3' })
    expect(parse('timer')).toEqual({ kind: 'timer', ref: null })
    expect(parse('done jane')).toEqual({ kind: 'done', ref: 'jane' })
    expect(parse('todos')).toEqual({ kind: 'todos' })
    expect(parse('story check')).toEqual({ kind: 'story' })
  })

  it('parses mail, prep and models', () => {
    expect(parse('mail')).toEqual({ kind: 'go', screen: 'inbox' })
    expect(parse('mail flag')).toEqual({ kind: 'mail', action: 'flag' })
    expect(parse('mail original')).toEqual({ kind: 'mail', action: 'original' })
    expect(parse('mail sync')).toEqual({ kind: 'mail', action: 'sync' })
    expect(parse('mail priority')).toEqual({ kind: 'mail', action: 'priority' })
    expect(parse('mail 2')).toEqual({ kind: 'mailOpen', n: 2 })
    expect(parse('mail send')).toMatchObject({ kind: 'error', message: expect.stringContaining('never sends') })
    expect(parse('prep start')).toEqual({ kind: 'prep', action: 'start' })
    expect(parse('prep stop')).toEqual({ kind: 'prep', action: 'stop' })
    expect(parse('prep sync')).toEqual({ kind: 'prep', action: 'sync' })
    expect(parse('lc two-sum')).toEqual({ kind: 'lc', text: 'two-sum' })
    expect(parse('review 2')).toEqual({ kind: 'review', ref: '2' })
    expect(parse('test chatgpt')).toEqual({ kind: 'test', account: 'ChatGPT' })
    expect(parse('test api')).toEqual({ kind: 'test', account: 'Anthropic API' })
    expect(parse('test chatgpt call')).toEqual({ kind: 'test', account: 'ChatGPT', call: true })
    expect(parse('test bard')).toMatchObject({ kind: 'error' })
    expect(parse('cap +10')).toEqual({ kind: 'cap', by: 10 })
    expect(parse('cap -20k')).toEqual({ kind: 'cap', by: -20 })
    expect(parse('theme merge')).toEqual({ kind: 'theme', id: 'merge' })
    expect(parse('theme Mono Red')).toEqual({ kind: 'theme', id: 'mono-red' })
    expect(parse('theme sepia')).toMatchObject({ kind: 'error' })
    expect(parse('status')).toEqual({ kind: 'show', what: 'status' })
    expect(parse('problems')).toEqual({ kind: 'show', what: 'problems' })
  })

  it('help lists every command, and each runnable example parses', () => {
    expect(HELP.length).toBe(COMMANDS.length)
    for (const c of COMMANDS) {
      const t = (c.run ?? c.cmd).trim()
      if (t.includes('<') || t === 'add' || t === 'lc') continue
      expect(parse(t).kind, t).not.toBe('error')
    }
    for (const w of ['ws close', 'tab', 'mail flag', 'mail original', 'mail sync', 'prep start', 'prep stop', 'lc', 'prep sync', 'test', 'story check', 'add <n>', 'skip <n>', 'timer']) {
      expect(HELP.some((h) => h.includes(w)), w).toBe(true)
    }
  })

  it('explains every part of every command, and one command by its name', () => {
    expect(parse('help tab')).toEqual({ kind: 'help', of: 'tab' })
    for (const r of ROWS) for (const part of r.use.match(/<[^>]+>/g) ?? []) expect(r.params.some(([p]) => p === part), `${r.use} ${part}`).toBe(true)
    const tab = helpFor(ROWS, 'tab')
    expect(tab.map((r) => r.use)).toEqual(['tab <n> close|sleep|live'])
    expect(helpText(tab[0], 30, true).join('\n')).toMatch(/close\|sleep\|live[\s\S]*example +tab 1 sleep/)
    expect(helpFor(ROWS, 'nonsense')).toEqual([])
  })

  it('picks by number or by a word, and names accounts', () => {
    const list = ['Jane Street OA', 'Merge Intervals review']
    expect(pick('2', list, (x) => x)).toBe('Merge Intervals review')
    expect(pick('merge', list, (x) => x)).toBe('Merge Intervals review')
    expect(pick('9', list, (x) => x)).toBeNull()
    expect(accountFor('Claude')).toBe('Claude Pro')
    expect(accountFor('gemini')).toBe('Gemini')
  })
})

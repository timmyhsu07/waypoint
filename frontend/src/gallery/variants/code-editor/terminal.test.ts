import { describe, expect, it } from 'vitest'
import { COMMANDS, HELP, accountFor, parseCommand, pick } from './terminal'

describe('terminal', () => {
  it('parses pages, workspaces and the basics', () => {
    expect(parseCommand('help')).toEqual({ kind: 'help' })
    expect(parseCommand(' today ')).toEqual({ kind: 'go', screen: 'today' })
    expect(parseCommand('inbox.mbox')).toEqual({ kind: 'go', screen: 'inbox' })
    expect(parseCommand('ws research')).toEqual({ kind: 'ws', index: 0 })
    expect(parseCommand('ws rt')).toMatchObject({ kind: 'error' })
    expect(parseCommand('ws real')).toEqual({ kind: 'ws', index: 3 })
    expect(parseCommand('cd prep/')).toEqual({ kind: 'ws', index: 4 })
    expect(parseCommand('ws')).toEqual({ kind: 'go', screen: 'workspaces' })
    expect(parseCommand('focus')).toEqual({ kind: 'focus' })
    expect(parseCommand('clear')).toEqual({ kind: 'clear' })
    expect(parseCommand('rm -rf')).toMatchObject({ kind: 'error', message: 'command not found: rm. type help' })
    expect(parseCommand('')).toEqual({ kind: 'empty' })
  })

  it('parses the workspace actions, tabs and windows', () => {
    expect(parseCommand('ws close "stopped at UMAP sweep"')).toEqual({ kind: 'wsAction', action: 'close', note: 'stopped at UMAP sweep' })
    expect(parseCommand('ws close')).toEqual({ kind: 'wsAction', action: 'close', note: '' })
    expect(parseCommand('ws open')).toEqual({ kind: 'wsAction', action: 'open' })
    expect(parseCommand('ws save')).toEqual({ kind: 'wsAction', action: 'save' })
    expect(parseCommand('ws last')).toEqual({ kind: 'wsAction', action: 'last' })
    expect(parseCommand('ws file')).toEqual({ kind: 'wsAction', action: 'file' })
    expect(parseCommand('tabs')).toEqual({ kind: 'tabs' })
    expect(parseCommand('tab 2 sleep')).toEqual({ kind: 'tab', n: 2, mode: 'sleep' })
    expect(parseCommand('tab 1 keep live')).toEqual({ kind: 'tab', n: 1, mode: 'live' })
    expect(parseCommand('tab 2')).toMatchObject({ kind: 'error', message: 'tab 2 needs a mode: close, sleep or live' })
    expect(parseCommand('win')).toEqual({ kind: 'win', n: null })
    expect(parseCommand('win 4')).toEqual({ kind: 'win', n: 4 })
  })

  it('parses to dos, timers and suggestions apart', () => {
    expect(parseCommand('add Read paper #research fri 30m')).toEqual({ kind: 'add', text: 'Read paper #research fri 30m' })
    expect(parseCommand('add 1')).toEqual({ kind: 'suggest', verdict: 'added', n: 1 })
    expect(parseCommand('skip 3')).toEqual({ kind: 'suggest', verdict: 'skipped', n: 3 })
    expect(parseCommand('add 9')).toMatchObject({ kind: 'error' })
    expect(parseCommand('add')).toMatchObject({ kind: 'error' })
    expect(parseCommand('timer 3')).toEqual({ kind: 'timer', ref: '3' })
    expect(parseCommand('timer')).toEqual({ kind: 'timer', ref: null })
    expect(parseCommand('done jane')).toEqual({ kind: 'done', ref: 'jane' })
    expect(parseCommand('todos')).toEqual({ kind: 'todos' })
    expect(parseCommand('story check')).toEqual({ kind: 'story' })
  })

  it('parses mail, prep and models', () => {
    expect(parseCommand('mail')).toEqual({ kind: 'go', screen: 'inbox' })
    expect(parseCommand('mail flag')).toEqual({ kind: 'mail', action: 'flag' })
    expect(parseCommand('mail original')).toEqual({ kind: 'mail', action: 'original' })
    expect(parseCommand('mail sync')).toEqual({ kind: 'mail', action: 'sync' })
    expect(parseCommand('mail priority')).toEqual({ kind: 'mail', action: 'priority' })
    expect(parseCommand('mail 2')).toEqual({ kind: 'mailOpen', n: 2 })
    expect(parseCommand('mail send')).toMatchObject({ kind: 'error', message: expect.stringContaining('never sends') })
    expect(parseCommand('prep start')).toEqual({ kind: 'prep', action: 'start' })
    expect(parseCommand('prep stop')).toEqual({ kind: 'prep', action: 'stop' })
    expect(parseCommand('prep sync')).toEqual({ kind: 'prep', action: 'sync' })
    expect(parseCommand('lc two-sum')).toEqual({ kind: 'lc', text: 'two-sum' })
    expect(parseCommand('review 2')).toEqual({ kind: 'review', ref: '2' })
    expect(parseCommand('test chatgpt')).toEqual({ kind: 'test', account: 'ChatGPT' })
    expect(parseCommand('test api')).toEqual({ kind: 'test', account: 'Anthropic API' })
    expect(parseCommand('test bard')).toMatchObject({ kind: 'error' })
    expect(parseCommand('cap +10')).toEqual({ kind: 'cap', by: 10 })
    expect(parseCommand('cap -20k')).toEqual({ kind: 'cap', by: -20 })
    expect(parseCommand('theme mono')).toEqual({ kind: 'theme', id: 'mono' })
    expect(parseCommand('theme Mono Red')).toEqual({ kind: 'theme', id: 'mono-red' })
    expect(parseCommand('theme')).toEqual({ kind: 'theme', id: null })
    expect(parseCommand('theme sepia')).toMatchObject({ kind: 'error' })
    expect(parseCommand('status')).toEqual({ kind: 'show', what: 'status' })
    expect(parseCommand('problems')).toEqual({ kind: 'show', what: 'problems' })
  })

  it('help lists every command, and each runnable example parses', () => {
    expect(HELP.length).toBe(COMMANDS.length)
    for (const c of COMMANDS) {
      const t = (c.run ?? c.cmd).trim()
      if (t.includes('<') || t === 'add' || t === 'lc') continue
      expect(parseCommand(t).kind, t).not.toBe('error')
    }
    for (const w of ['ws close', 'tab', 'mail flag', 'mail original', 'mail sync', 'prep start', 'prep stop', 'lc', 'prep sync', 'test', 'story check', 'add <n>', 'skip <n>', 'timer']) {
      expect(HELP.some((h) => h.includes(w)), w).toBe(true)
    }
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

import { describe, expect, it } from 'vitest'
import { complete, parseCommand } from './commands'
import { clock12, evWhen, flipCheck, liveMem, nextFor, noteFacts, span, splitLinks, sunRows, toMarkdown } from './helpers'
import { TEXT_ROLES, THEMES, contrast } from './themes'

const WS = [
  { id: 'research', name: 'Research', short: 'RES' },
  { id: 'internships', name: 'Internships', short: 'INT' },
]

describe('cyber-code commands', () => {
  it('reads workspaces by tag or name', () => {
    expect(parseCommand('wake int', WS)).toEqual({ kind: 'wake', index: 1 })
    expect(parseCommand('WS research', WS)).toEqual({ kind: 'ws', index: 0 })
    expect(parseCommand('win res 2', WS)).toEqual({ kind: 'win', index: 0, n: 2 })
    expect(parseCommand('win 2', WS)).toEqual({ kind: 'win', index: null, n: 2 })
    expect(parseCommand('sleep', WS)).toEqual({ kind: 'sleep', index: null })
  })
  it('says what is wrong instead of guessing', () => {
    for (const bad of ['done', 'timer x', 'win res', 'theme pink', 'cap 40', 'add', 'nope', 'inbox', 'ws zzz']) expect(parseCommand(bad, WS).kind).toBe('error')
  })
  it('completes from the front only', () => {
    expect(complete('wa', ['sleep res', 'wake res'])).toBe('wake res')
    expect(complete('wake res', ['wake res'])).toBeNull()
    expect(complete('', ['wake res'])).toBeNull()
  })
})

describe('cyber-code helpers', () => {
  it('times, spans and memory', () => {
    expect([clock12(17.5), clock12(9), clock12(12.25), clock12(23.999)]).toEqual(['5:30 PM', '9:00 AM', '12:15 PM', '12:00 AM'])
    expect([span(100), span(30), span(120)]).toEqual(['1h 40m', '30m', '2h'])
    expect(liveMem([{ memGb: 0.62, mode: 'live' }, { memGb: 0.4, mode: 'asleep' }, { memGb: 0.18, mode: 'live' }])).toBe(0.8)
  })
  it('finds the next event of a workspace', () => {
    const ev = [
      { day: 0, start: 9, end: 10, title: 'a', ws: 'x' },
      { day: 2, start: 10, end: 11, title: 'c', ws: 'x' },
      { day: 1, start: 14, end: 15, title: 'b', ws: 'x' },
    ]
    const n = nextFor(ev, 'x', 12)!
    expect([n.title, evWhen(n)]).toEqual(['b', 'Tue 2:00 PM'])
    expect(nextFor(ev, 'y', 12)).toBeUndefined()
  })
  it('draws a symmetric sun', () => {
    const r = sunRows(14, 24)
    expect(r).toEqual([...r].reverse())
    expect(Math.max(...r)).toBe(24)
  })
  it('writes, flips and reads markdown', () => {
    const md = toMarkdown('W', [{ kind: 'p', text: 'See [[A]]' }, { kind: 'h', text: 'Goals' }, { kind: 'check', text: 'One', done: false }])
    expect(md).toBe('# W\n\nSee [[A]]\n\n## Goals\n- [ ] One')
    expect(noteFacts(flipCheck(md, 5))).toEqual({ outline: [{ text: 'Goals', line: 4 }], links: ['A'], words: 4, open: 0, done: 1 })
    expect(splitLinks('See [[A]]')).toEqual([{ text: 'See ', link: false }, { text: 'A', link: true }])
  })
})

describe('cyber-code themes', () => {
  for (const [id, t] of Object.entries(THEMES)) {
    it(`${id}: every text role reaches 4.5:1`, () => {
      for (const r of TEXT_ROLES) for (const on of [t.bg, t.panel, t.hover]) expect(contrast(t[r], on), `${r} on ${on}`).toBeGreaterThanOrEqual(4.5)
    })
  }
})

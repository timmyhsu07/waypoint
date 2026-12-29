import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, THEMES } from '../variants/code-editor/themes'
import { addTemplate, INKS_DEFAULT, itemsOf, lineBits, nextPart, painter, PARTS, partsOf, readInks, TEMPLATE } from './inks'

const inks = { ...readInks(INKS_DEFAULT), words: [['seed 2', 'hot'], ['past papers', 'go']] as [string, 'hot' | 'go'][] }
const shown = (l: string) => lineBits(l, inks)

describe('the colors of a page', () => {
  it('colors a part each, and never changes a character', () => {
    expect(shown('Algorithms -> DP review, past papers -> December 15').map((b) => [b.text, b.ink])).toEqual([
      ['Algorithms ', 'key'], ['->', 'dim'], [' DP review, ', 'hi'], ['past papers', 'go'], [' ', 'hi'], ['->', 'dim'], [' December 15', 'am'],
    ])
    for (const l of ['', '# A', 'plain', '- [x] done #prep', '// SEED 2 drifts #research later #prep', 'a [[Link]] b', '->', ' -> -> x', '#researcher (a.b)'])
      expect(shown(l).map((b) => b.text).join('')).toBe(l)
  })
  it('finds my words in any case, and a workspace by its tag', () => {
    expect(shown('// Seed 2 drifts #research').map((b) => b.ink)).toEqual(['dim', 'hot', 'dim', 'research'])
    expect(shown('#researcher')).toEqual([{ text: '#researcher' }])
  })
  it('keeps what it can read of the saved colors', () => {
    expect(readInks('nope')).toEqual(readInks(INKS_DEFAULT))
    expect(readInks('{"parts":["hot","nope"],"heading":"go","words":[["a","am"],["","am"],["b","nope"],3]}')).toMatchObject({ parts: ['hot', 'hi', 'am', 'internships', 'go', 'academic'], heading: 'go', words: [['a', 'am']] })
  })
})

it('puts the template on its own line and goes from part to part', () => {
  expect(partsOf(TEMPLATE)).toEqual(['Class/Topic', 'specific name of assignment', 'Month Date'])
  const a = addTemplate('one\n\n', TEMPLATE, null)
  expect(a.text).toBe(`one\n${TEMPLATE}`)
  expect(a.text.slice(a.from, a.to)).toBe('[Class/Topic]')
  expect(addTemplate('', 'x -> y', null)).toMatchObject({ text: 'x -> y', from: 0, to: 6 })
  // Where the caret is: an empty line is used, a written one stays above it.
  expect(addTemplate('one\n\ntwo', 'x -> y', 4).text).toBe('one\nx -> y\ntwo')
  expect(addTemplate('one\ntwo', 'x -> y', 1).text).toBe('one\nx -> y\ntwo')
  for (const [t, c] of [['one\n\ntwo', 4], ['one\ntwo', 1], ['a\n\n\n', null], ['', 0]] as const) {
    const x = addTemplate(t, TEMPLATE, c)
    expect(x.text).toBe(t.slice(0, x.at) + x.put + t.slice(x.end))
    expect(x.text.slice(x.from, x.to)).toBe('[Class/Topic]')
  }
  expect(itemsOf(`${a.text}\nplain\nA -> b`)).toBe(2)
  const next = nextPart(a.text, a.to, false)!
  expect(a.text.slice(next.from, next.to)).toBe('[specific name of assignment]')
  const back = nextPart(a.text, next.from, true)!
  expect(a.text.slice(back.from, back.to)).toBe('[Class/Topic]')
  expect(nextPart('a [b] c', 0, false)).toBeNull()
})

describe('the three parts in the terminals', () => {
  const css = readFileSync('src/gallery/variants/phosphor-terminal/theme.css', 'utf8')
  const wire = [...css.matchAll(/\.pt-root\[data-theme='([\w-]+)'\] \{([^}]*)\}/g)].map((m): [string, string[]] => [m[1], [/--bg: (#\w+)/, /--panel: (#\w+)/].map((r) => r.exec(m[2])![1])])
  const code = Object.values(THEMES).map((t): [string, string[]] => [t.id, [t.bg, t.hover]])
  it.each([...code, ...wire])('%s: each readable on its page, and no two alike', (id, on) => {
    expect(PARTS).toHaveProperty(id)
    for (const c of PARTS[id]) for (const bg of on) expect(contrast(c, bg), `${c} on ${bg}`).toBeGreaterThanOrEqual(4.5)
    expect(new Set(PARTS[id]).size).toBe(3)
    expect(painter(id, { go: '#fff' })('hi')).toBe(PARTS[id][1])
  })
})

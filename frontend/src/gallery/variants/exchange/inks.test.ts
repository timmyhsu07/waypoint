import { describe, expect, it } from 'vitest'
import { addTemplate, INKS_DEFAULT, lineBits, nextPart, partsOf, readInks, TEMPLATE } from './inks'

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
  const a = addTemplate('one\n\n', TEMPLATE)
  expect(a.text).toBe(`one\n${TEMPLATE}`)
  expect(a.text.slice(a.from, a.to)).toBe('[Class/Topic]')
  expect(addTemplate('', 'x -> y')).toEqual({ text: 'x -> y', from: 0, to: 6 })
  const next = nextPart(a.text, a.to, false)!
  expect(a.text.slice(next.from, next.to)).toBe('[specific name of assignment]')
  const back = nextPart(a.text, next.from, true)!
  expect(a.text.slice(back.from, back.to)).toBe('[Class/Topic]')
  expect(nextPart('a [b] c', 0, false)).toBeNull()
})

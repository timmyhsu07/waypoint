import { describe, expect, it } from 'vitest'
import { addTemplate, daysText, daysTo, duesOf, INKS_DEFAULT, lineBits, nextPart, partsOf, readInks, TEMPLATE } from './inks'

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

describe('what is due', () => {
  it('reads a month by its name or its start, over the turn of the year', () => {
    const on = (t: string, today = '2026-12-14') => daysTo(t, today)
    expect([on('December 15'), on('Dec 15'), on('Dec. 15th'), on('Sept 1'), on('January 5'), on('December 1')]).toEqual([1, 1, 1, 261, 22, -13])
    expect([on('Feb 30'), on('Smarch 3'), on('December'), on('De 5'), on('12.15')]).toEqual([null, null, null, null, null])
    expect(on('February 29', '2027-12-30')).toBe(61)
    expect([-1, -3, 0, 1, 9].map(daysText)).toEqual(['1 day late', '3 days late', 'today', 'tomorrow', 'in 9 days'])
  })
  it('lists the lines with a date, soonest first, and not one that is only the template or done', () => {
    const text = ['Winter -> demo -> January 14', `${TEMPLATE}`, 'Physics -> [task] -> January 3', 'Algorithms -> DP, papers -> December 15 -> Room 12', '- [x] Old -> thing -> December 15', 'no date -> here'].join('\n')
    expect(duesOf(text, '2026-12-14')).toEqual([
      { line: 3, what: 'DP, papers, Room 12', from: 'Algorithms', when: 'December 15', days: 1 },
      { line: 0, what: 'demo', from: 'Winter', when: 'January 14', days: 31 },
    ])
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

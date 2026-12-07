import { expect, test } from 'vitest'
import { blocks, spans } from './markdown'

test('blocks reads headings, to dos, lists, code and paragraphs', () => {
  const text = [
    '# Week 49',
    '## Plan',
    '#### Deep',
    '- [ ] Pset 9',
    '- [x] Jane Street OA',
    '* a bullet',
    '1. first',
    '2) second',
    '> quoted',
    '---',
    'one line',
    'and the next',
    '',
    '```',
    '# not a heading',
    '  kept',
    '```',
    'after',
  ].join('\n')
  expect(blocks(text)).toEqual([
    { type: 'h', level: 1, text: 'Week 49' },
    { type: 'h', level: 2, text: 'Plan' },
    { type: 'h', level: 3, text: 'Deep' },
    { type: 'todo', done: false, text: 'Pset 9' },
    { type: 'todo', done: true, text: 'Jane Street OA' },
    { type: 'bullet', text: 'a bullet' },
    { type: 'numbered', n: 1, text: 'first' },
    { type: 'numbered', n: 2, text: 'second' },
    { type: 'quote', text: 'quoted' },
    { type: 'rule' },
    { type: 'para', text: 'one line and the next' },
    { type: 'code', text: '# not a heading\n  kept' },
    { type: 'para', text: 'after' },
  ])
  expect(blocks('')).toEqual([])
  expect(blocks('```\nnever closed')).toEqual([{ type: 'code', text: 'never closed' }])
})

test('spans reads bold, italic, code, links and wiki links', () => {
  expect(spans('a **b** *c* _d_ `e` [f](https://x.y/z) [[g page]] end')).toEqual([
    { type: 'text', text: 'a ' },
    { type: 'bold', text: 'b' },
    { type: 'text', text: ' ' },
    { type: 'italic', text: 'c' },
    { type: 'text', text: ' ' },
    { type: 'italic', text: 'd' },
    { type: 'text', text: ' ' },
    { type: 'code', text: 'e' },
    { type: 'text', text: ' ' },
    { type: 'link', text: 'f', href: 'https://x.y/z' },
    { type: 'text', text: ' ' },
    { type: 'wiki', name: 'g page' },
    { type: 'text', text: ' end' },
  ])
  expect(spans('snake_case_name stays')).toEqual([{ type: 'text', text: 'snake_case_name stays' }])
  expect(spans('`**not bold**`')).toEqual([{ type: 'code', text: '**not bold**' }])
  expect(spans('')).toEqual([])
})

test('spans never links javascript: urls', () => {
  expect(spans('[x](javascript:alert(1))')).toEqual([{ type: 'text', text: '[x](javascript:alert(1))' }])
  expect(spans('[x](data:text/html,hi)').some((s) => s.type === 'link')).toBe(false)
  expect(spans('[x](HTTP://ok.com)')).toEqual([{ type: 'link', text: 'x', href: 'HTTP://ok.com' }])
})

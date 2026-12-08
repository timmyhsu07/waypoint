import { expect, test } from 'vitest'
import { linkError, noteLink, todoLines, wikiTarget } from './links'

const page = (path: string) => ({ path, bytes: 1, mtime_ms: 0 })

test('todoLines keeps unchecked lines only', () => {
  const text = [
    '# Week',
    '- [ ] Pset 9 ',
    '- [x] Done one',
    '* [ ] Star bullet',
    'plain',
    '- [ ]',
    '  - [ ] indented',
  ].join('\n')
  expect(todoLines(text)).toEqual(['Pset 9', 'Star bullet', 'indented'])
})

test('wikiTarget matches a stem or a path', () => {
  const pages = [page('inbox.md'), page('research/glimpse.md'), page('week/2026-w49.md')]
  expect(wikiTarget('glimpse', pages)).toBe('research/glimpse.md')
  expect(wikiTarget('Research/GLIMPSE', pages)).toBe('research/glimpse.md')
  expect(wikiTarget('week/2026-w49', pages)).toBe('week/2026-w49.md')
  expect(wikiTarget(' inbox ', pages)).toBe('inbox.md')
  expect(wikiTarget('nope', pages)).toBeNull()
})

test('noteLink prefixes note:', () => {
  expect(noteLink('week/2026-w49.md')).toBe('note:week/2026-w49.md')
  expect(noteLink('Big Ideas.md')).toBe('note:Big%20Ideas.md')
})

test("todoLines skips Waypoint's own list on a box page (I4)", () => {
  const text = [
    '- [ ] mine',
    '<!-- waypoint:todos -->',
    '- [ ] Pset 8 -> Due Fri 12.11',
    '<!-- /waypoint:todos -->',
  ].join('\n')
  expect(todoLines(text)).toEqual(['mine'])
})

test('a link needs a title and an http(s) address', () => {
  expect(linkError('Docs', 'https://example.com/a')).toBeNull()
  expect(linkError(' ', 'https://example.com')).toBe('Give it a title')
  expect(linkError('x', 'javascript:alert(1)')).toMatch(/http/)
  expect(linkError('x', 'example.com')).toMatch(/http/)
})

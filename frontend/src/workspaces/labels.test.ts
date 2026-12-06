import { expect, test } from 'vitest'
import { groups, host, nextPark, parkLabel } from './labels'

test('nextPark cycles close, sleep, live', () => {
  expect(nextPark('close')).toBe('sleep')
  expect(nextPark('sleep')).toBe('live')
  expect(nextPark('live')).toBe('close')
  expect(['close', 'sleep', 'live'].map((m) => parkLabel(m as 'close'))).toEqual(['CLOSE', 'SLEEP', 'LIVE'])
})

test('host shows where a page is', () => {
  expect(host('https://docs.python.org/3/library/asyncio.html')).toBe('docs.python.org')
  expect(host('http://localhost:8080/notebooks/a.ipynb')).toBe('localhost:8080')
  expect(host('https://www.example.com/')).toBe('example.com')
  expect(host('not a url')).toBe('')
})

test('groups counts tabs by group in order, with ungrouped tabs last', () => {
  const items = [
    { tab_group: null },
    { tab_group: 'Papers' },
    { tab_group: 'Docs' },
    { tab_group: 'Papers' },
    { tab_group: null },
  ]
  expect(groups(items)).toEqual([
    { name: 'Papers', n: 2 },
    { name: 'Docs', n: 1 },
    { name: 'No group', n: 2 },
  ])
  expect(groups([])).toEqual([])
})

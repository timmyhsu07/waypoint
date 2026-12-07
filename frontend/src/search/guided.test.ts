import { expect, test } from 'vitest'
import { emptyText, GUIDE_TABS, providersFor, queryFor, tabsFor } from './guided'

test('the guide lists the tabs to search, each saying what it searches', () => {
  expect(GUIDE_TABS.map((t) => t.label)).toEqual([
    'Workspaces',
    'Windows',
    'Chrome tabs',
    'To dos',
    'Inbox',
    'Calendar',
    'Notes',
    'Prep',
    'Commands',
  ])
  for (const t of GUIDE_TABS) expect(t.what.length).toBeGreaterThan(5)
})

test('tabsFor: all of them for nothing typed; typing filters them, best first', () => {
  expect(tabsFor('')).toEqual(GUIDE_TABS)
  expect(tabsFor('inb').map((t) => t.id)).toEqual(['inbox'])
  expect(tabsFor('cal').map((t) => t.id)).toEqual(['calendar'])
  expect(tabsFor('no').map((t) => t.id)[0]).toBe('notes')
  expect(tabsFor('zzz')).toEqual([])
})

test('providersFor: a tab searches only its own providers; no tab searches all', () => {
  const tab = (id: string) => GUIDE_TABS.find((t) => t.id === id)!
  expect(providersFor(tab('todos'))).toEqual(['tasks', 'add'])
  expect(providersFor(tab('inbox'))).toEqual(['mail'])
  expect(providersFor(tab('calendar'))).toEqual(['calendar'])
  expect(providersFor(null)).toBeNull()
})

test('queryFor: the Prep tab asks the prep provider with its lc prefix', () => {
  const prep = GUIDE_TABS.find((t) => t.id === 'prep')!
  expect(queryFor(prep, '')).toBe('lc')
  expect(queryFor(prep, 'two-sum')).toBe('lc two-sum')
  expect(queryFor(GUIDE_TABS[0], 'res')).toBe('res')
  expect(queryFor(null, 'res')).toBe('res')
})

test('emptyText: what an empty tab says, before and after typing', () => {
  const inbox = GUIDE_TABS.find((t) => t.id === 'inbox')!
  expect(emptyText(null, '')).toBeUndefined()
  expect(emptyText(inbox, '')).toBe('Type to search mail threads, by sender and subject')
  expect(emptyText(inbox, '  ')).toBe('Type to search mail threads, by sender and subject')
  expect(emptyText(inbox, ' lab ')).toBe('Nothing in Inbox matches "lab"')
})

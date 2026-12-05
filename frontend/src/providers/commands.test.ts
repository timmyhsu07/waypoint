import { expect, test } from 'vitest'
import type { View } from '../nav'
import type { PageId } from '../pages'
import type { ShellMessage } from '../shell'
import type { ThemeId } from '../themes'
import { commandsProvider } from './commands'

function make() {
  const sent: ShellMessage[] = []
  const opened: View[] = []
  const themes: ThemeId[] = []
  const pages: PageId[] = []
  const p = commandsProvider({
    post: (m) => sent.push(m),
    open: (v) => opened.push(v),
    pickTheme: (id) => themes.push(id),
    goPage: (id) => pages.push(id),
  })
  return { p, sent, opened, themes, pages }
}

test('commands say box and use the COMMAND code', () => {
  const { p } = make()
  expect(p.search('', null).map((i) => [i.code, i.title])).toEqual([
    ['COMMAND', 'New box'],
    ['COMMAND', 'Sweep all Spaces'],
  ])
})

test('theme commands appear only when typing', () => {
  const { p } = make()
  expect(p.search('', null).map((i) => i.title)).toEqual(['New box', 'Sweep all Spaces'])
  expect(p.search('ice', null).map((i) => i.title)).toContain('Theme: Ice')
  expect(p.search('theme', null).map((i) => i.title)).toEqual(['Theme: Orbital', 'Theme: Ice', 'Theme: Scarlet', 'Theme: Tokyo'])
  expect(p.search('theme', { node: 1 })).toEqual([])
})

test('a theme command asks the page to apply it', async () => {
  const { p, themes } = make()
  const [ice] = p.search('theme ice', null)
  const [apply] = p.actions(ice)
  expect([apply.id, apply.label, apply.key]).toEqual(['theme', 'Apply', '↵'])
  await apply.run()
  expect(themes).toEqual(['ice'])
})

test('Inbox and Calendar go to their page, when typed', async () => {
  const { p, pages } = make()
  expect(p.search('', null).map((i) => i.title)).not.toContain('Inbox')
  const [inbox] = p.search('inbox', null)
  expect([inbox.code, inbox.title]).toEqual(['COMMAND', 'Inbox'])
  const [open] = p.actions(inbox)
  expect([open.id, open.label, open.key]).toEqual(['page', 'Open', '↵'])
  await open.run()
  const [cal] = p.search('calendar', null)
  await p.actions(cal)[0].run()
  expect(pages).toEqual(['inbox', 'calendar'])
  expect(p.search('inbox', { node: 1 })).toEqual([])
})

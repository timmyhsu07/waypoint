import { expect, test } from 'vitest'
import type { View } from '../nav'
import type { ShellMessage } from '../shell'
import type { ThemeId } from '../themes'
import { commandsProvider } from './commands'

function make() {
  const sent: ShellMessage[] = []
  const opened: View[] = []
  const themes: ThemeId[] = []
  const p = commandsProvider({ post: (m) => sent.push(m), open: (v) => opened.push(v), pickTheme: (id) => themes.push(id) })
  return { p, sent, opened, themes }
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

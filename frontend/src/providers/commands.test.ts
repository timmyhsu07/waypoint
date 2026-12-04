import { expect, test } from 'vitest'
import type { View } from '../nav'
import type { ShellMessage } from '../shell'
import { commandsProvider } from './commands'

function make() {
  const sent: ShellMessage[] = []
  const opened: View[] = []
  const p = commandsProvider({ post: (m) => sent.push(m), open: (v) => opened.push(v) })
  return { p, sent, opened }
}

test('commands say box and use the COMMAND code', () => {
  const { p } = make()
  expect(p.search('', null).map((i) => [i.code, i.title])).toEqual([
    ['COMMAND', 'New box'],
    ['COMMAND', 'Sweep all Spaces'],
  ])
})

import { expect, test } from 'vitest'
import { CHROME } from './actions'
import { handOff } from './handoff'
import type { ShellMessage } from './shell'
import type { UiEvent } from './ui'

function deps() {
  const posted: ShellMessage[] = []
  const emitted: UiEvent[] = []
  return { posted, emitted, d: { post: (m: ShellMessage) => posted.push(m), emit: (e: UiEvent) => emitted.push(e) } }
}

test('a hand-off records itself, then activates Chrome', async () => {
  const { posted, emitted, d } = deps()
  await handOff(async () => {}, 'Gmail is open on this thread', d)
  expect(emitted).toEqual([{ type: 'handoff', status: 'Gmail is open on this thread' }])
  expect(posted).toEqual([{ type: 'activate', bundle_id: CHROME }])
})

test('a refused hand-off neither activates Chrome nor records itself', async () => {
  const { posted, emitted, d } = deps()
  await expect(
    handOff(async () => Promise.reject(new Error('Chrome extension not connected')), 'Google Calendar is open', d),
  ).rejects.toThrow('Chrome extension not connected')
  expect([posted, emitted]).toEqual([[], []])
})

// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'
import type { SpotifyState } from '../api'
import { Song, songKey } from './Song'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

test('the buttons skip, go back and pause; closed, it offers to open Spotify', () => {
  const press = vi.fn()
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  const show = (st: object) => act(() => root.render(<Song song={{ st: st as SpotifyState, press }} />))
  show({ installed: true, state: 'playing', title: 'A song', artist: 'Someone', position_s: 30, duration_s: 60, at_ms: Date.now() })
  for (const l of ['Next song', 'Previous song', 'Pause']) act(() => host.querySelector<HTMLElement>(`[aria-label="${l}"]`)!.click())
  expect(press.mock.calls.flat()).toEqual(['next', 'prev', 'toggle'])
  show({ installed: true, state: 'closed', at_ms: 0 })
  expect(host.textContent).toContain('Spotify is closed')
  act(() => host.querySelector('button')!.click())
  expect(press).toHaveBeenLastCalledWith('open')
  act(() => root.unmount())
})

test('Cmd with [, P and ] is the song’s; with another key held it is not', () => {
  const k = (key: string, more = {}) => songKey({ key, metaKey: true, ctrlKey: false, altKey: false, ...more })
  expect([k('['), k('p'), k(']'), k('o'), k('p', { altKey: true }), k('p', { metaKey: false })]).toEqual(['prev', 'toggle', 'next', null, null, null])
})

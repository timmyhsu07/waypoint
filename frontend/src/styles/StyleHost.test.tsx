// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import type { Screen } from '../gallery/demo'
import { StyleHost } from './StyleHost'

const live = vi.hoisted(() => ({ state: { screen: 'today' }, go: vi.fn() }))
vi.mock('../live/useLive', () => ({ useLive: () => live }))
vi.mock('../api', () => ({ getSettings: async () => ({}), putSetting: vi.fn() }))
vi.mock('../gallery/variants/code-editor/index', () => ({ default: () => null }))

it('routes shell page changes into the mounted design and reports only in-design navigation', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  const root = createRoot(document.createElement('div'))
  const onPage = vi.fn()
  const render = (page: Screen) => act(async () => {
    root.render(<StyleHost style="code_editor" theme="mono" page={page} onPage={onPage} onStyle={vi.fn()} onTheme={vi.fn()} save={vi.fn()} />)
  })
  await render('today')
  await render('inbox')
  expect(live.go).toHaveBeenCalledWith('inbox')
  expect(onPage).not.toHaveBeenCalled()
  live.state.screen = 'inbox'
  await render('inbox')
  live.state.screen = 'notes'
  await render('inbox')
  expect(onPage).toHaveBeenCalledWith('notes')
  await render('notes')
  expect(live.go).toHaveBeenCalledOnce()
  await act(async () => root.unmount())
})

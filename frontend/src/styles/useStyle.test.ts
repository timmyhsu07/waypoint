// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'
import { useStyle } from './useStyle'

const settings = vi.hoisted(() => ({ value: {} as Record<string, string> }))
vi.mock('../api', () => ({
  getSettings: () => Promise.resolve(settings.value),
  putSetting: () => Promise.resolve(),
}))

test('reload picks up a style changed since the load', async () => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  let h: ReturnType<typeof useStyle> | null = null
  const Probe = () => {
    h = useStyle()
    return null
  }
  const root = createRoot(document.createElement('div'))
  await act(async () => root.render(createElement(Probe)))
  // Nothing saved yet: a fresh install opens in Code terminal.
  expect(h!.style).toBe('code_editor')
  settings.value = { style: 'contour', look_contour_labels: 'full' }
  await act(async () => h!.reload())
  expect(h!.style).toBe('contour')
  expect(h!.customRows.look_contour_labels).toBe('full')
  await act(async () => h!.setStyle('code_editor', 'daylight'))
  expect(h!.style).toBe('code_editor')
  expect(h!.theme).toBe('daylight')
  await act(async () => h!.setStyle('terminal'))
  await act(async () => h!.setStyle('code_editor'))
  expect(h!.theme).toBe('daylight')
  await act(async () => root.unmount())
})

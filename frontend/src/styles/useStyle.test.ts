// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'
import { DEFAULT_LOOK } from '../control'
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
    h = useStyle(DEFAULT_LOOK, () => {})
    return null
  }
  const root = createRoot(document.createElement('div'))
  await act(async () => root.render(createElement(Probe)))
  expect(h!.style).toBe('terminal')
  settings.value = { style: 'contour', look_contour_labels: 'full' }
  await act(async () => h!.reload())
  expect(h!.style).toBe('contour')
  expect(h!.customRows.look_contour_labels).toBe('full')
  await act(async () => root.unmount())
})

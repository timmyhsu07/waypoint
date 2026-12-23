// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { STYLES, themeIds } from '../../../styles/styles'
import { useDemo } from '../../useDemo'
import Contour from './index'
import { places, placesFor, summits } from './layout'

it('keeps fixed peaks and each new peak separated, at its own height', () => {
  for (const narrow of [false, true]) {
    const fixed = places(narrow)
    let previous = fixed
    for (let n = 1; n <= 6; n++) {
      const ids = [...fixed.map((p) => p.id), ...Array.from({length: n}, (_, i) => `extra-${i}`)]
      const at = placesFor(ids, narrow)
      expect(at.slice(0, -1)).toEqual(previous)
      const peak = at[at.length - 1]
      for (const p of previous) expect(Math.hypot(peak.x - p.x, peak.y - p.y)).toBeGreaterThan(.15)
      const heights = summits(ids.map((id) => ({ id, liveGb: n, totalGb: n })), narrow)
      expect(heights[at.length - 1]).toMatchObject({ x: peak.x, y: peak.y, h: n })
      previous = at
    }
  }
})

async function mount(label: string, theme: string, screen: 'prep' | 'models' = 'prep') {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  const pick = vi.fn()
  const onTheme = vi.fn()
  const saveKey = vi.fn()
  const removeKey = vi.fn()
  const useData = () => ({ ...useDemo(screen), live: true, saveKey, removeKey })
  await act(async () => root.render(<Contour initialScreen={screen} embed useData={useData} style={{ id: 'contour', label, pick }} theme={theme} onTheme={onTheme} />))
  const click = (name: string) => act(async () => host.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`)!.click())
  const done = async () => {
    await act(async () => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
  return { host, click, pick, onTheme, saveKey, removeKey, done }
}

it.each(['Customize', 'Control'])('selects another style and theme directly from %s', async (panel) => {
  const ui = await mount('Contour', 'orbital')
  await ui.click(panel)
  expect(ui.host.querySelectorAll('.style-picker')).toHaveLength(1)
  expect(ui.host.querySelector('[role="group"][aria-label="Theme"]')).toBeNull()
  expect(ui.host.querySelectorAll('.style-picker [aria-label^="Theme:"]')).toHaveLength(STYLES.flatMap((x) => themeIds(x.id)).length)
  await ui.click('Style: Mono')
  expect(ui.pick).toHaveBeenCalledWith('terminal')
  await ui.click('Theme: Mono (Code)')
  expect(ui.pick).toHaveBeenCalledWith('code_editor', 'mono')
  await ui.click('Theme: Abstract (Contour)')
  expect(ui.pick).toHaveBeenCalledWith('contour', 'abstract')
  await ui.done()
})

it('only hands the key to the save action and clears the field', async () => {
  const ui = await mount('Contour', 'abstract', 'models')
  const field = ui.host.querySelector<HTMLInputElement>('input[type="password"]')!
  field.value = 'test-only'
  await act(async () => field.form!.requestSubmit())
  expect(ui.saveKey).toHaveBeenCalledWith('test-only')
  expect(field.value).toBe('')
  expect(ui.host.innerHTML).not.toContain('test-only')
  await ui.done()
})

// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { PICKS } from '../../styles/styles'
import { ControlOptions } from './ControlOptions'
import { PLACES, SWATCH, flip, type ControlModel } from './model'

const model = (over: Partial<ControlModel> = {}): ControlModel => ({
  style: 'cyber_code', theme: 'orbital', pick: vi.fn(), panels: [flip('stats', 'Stats', true, vi.fn()), flip('log', 'Log', false, vi.fn())], allPanels: vi.fn(),
  screen: [flip('glow', 'Glow', true, vi.fn())], choices: [], zoom: 100, setZoom: vi.fn(), isDefault: true, reset: vi.fn(), ...over,
})
async function draw(m: ControlModel, option: 1 | 2 | 3) {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.body.appendChild(document.createElement('div'))
  await act(async () => createRoot(host).render(createElement(ControlOptions, { m, skin: 'cyco', option, setOption: vi.fn(), panelProps: {}, close: vi.fn() })))
  const click = (el: Element | null | undefined) => act(async () => (el as HTMLElement).click())
  return { host, click, named: (t: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === t) }
}
afterEach(() => document.body.replaceChildren())

it('knows the colors of every theme and the places of every panel', () => {
  for (const s of PICKS) {
    expect(Object.keys(SWATCH[s.id] ?? {}).sort()).toEqual(s.themes.map((t) => t.id).sort())
    expect(Object.keys(PLACES[s.id] ?? {})).toEqual(expect.arrayContaining(['stats', 'tokens', 'playing', 'status', 'log', 'timer', 'wordmark']))
  }
})

it.each([1, 2, 3] as const)('panel %i offers only the colors of the design in use', async (option) => {
  const m = model()
  const { host, click, named } = await draw(m, option)
  expect([...host.querySelectorAll('.cx-color')].map((b) => b.textContent)).toEqual(['Orbital', 'Glow', 'Mono', 'Steel'])
  await click(named('Glow'))
  expect(m.pick).toHaveBeenCalledWith('cyber_code', 'glow')
  await click(named('Wireframe terminal'))
  expect(m.pick).toHaveBeenLastCalledWith('wireframe')
})

it('a click on a part of the picture turns that panel the other way', async () => {
  const set = vi.fn()
  const { host, click } = await draw(model({ panels: [flip('status', 'Status', true, set)] }), 2)
  const part = host.querySelector('.cx-part')
  expect(part?.getAttribute('aria-checked')).toBe('true')
  await click(part)
  expect(set).toHaveBeenCalledWith(false)
})

// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { PICKS } from '../../styles/styles'
import type { Nav } from '../nav/model'
import { Dock } from './Dock'
import { PLACES, SWATCH, flip, type ControlModel } from './model'

const model = (over: Partial<ControlModel> = {}): ControlModel => ({
  style: 'cyber_code', theme: 'orbital', pick: vi.fn(), panels: [flip('stats', 'Stats', true, vi.fn()), flip('log', 'Log', false, vi.fn())], allPanels: vi.fn(),
  screen: [flip('glow', 'Glow', true, vi.fn())], choices: [], zoom: 100, setZoom: vi.fn(), moved: false, putBack: vi.fn(), isDefault: true, reset: vi.fn(), ...over,
})
async function draw(m: ControlModel, nav: Partial<Nav> = {}) {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.body.appendChild(document.createElement('div'))
  await act(async () => createRoot(host).render(createElement(Dock, { m, skin: 'cyco', nav: { dock: { panelProps: {}, close: vi.fn(), setOpen: vi.fn() }, openSettings: vi.fn(), ...nav } as unknown as Nav })))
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

it('offers the designs, and only the colors of the one in use', async () => {
  const m = model()
  const { host, click, named } = await draw(m)
  expect([...host.querySelectorAll('.cx-color')].map((b) => b.textContent)).toEqual(['Orbital', 'Glow', 'Mono', 'Steel', 'Sumi', 'Wangan', 'Ghostwire'])
  await click(named('Glow'))
  expect(m.pick).toHaveBeenCalledWith('cyber_code', 'glow')
  await click(named('Cyber + code'))
  expect(m.pick).toHaveBeenCalledTimes(1)
  await click(named('Wireframe terminal'))
  expect(m.pick).toHaveBeenLastCalledWith('wireframe')
})

it('turns a panel the other way, sets the size, and leads to every other setting', async () => {
  const set = vi.fn()
  const openSettings = vi.fn()
  const m = model({ panels: [flip('status', 'Status', true, set)], isDefault: false })
  const { host, click, named } = await draw(m, { openSettings })
  await click(host.querySelector('[role="switch"]'))
  expect(set).toHaveBeenCalledWith(false)
  await click(host.querySelector('[aria-label="110%"]'))
  expect(m.setZoom).toHaveBeenCalledWith(110)
  await click(named('All settings'))
  expect(openSettings).toHaveBeenCalled()
  await click(named('Reset'))
  expect(m.reset).toHaveBeenCalled()
})

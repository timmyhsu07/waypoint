// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { PICKS } from '../../styles/styles'
import type { Nav } from '../nav/model'
import { Dock } from './Dock'
import { pictureOf } from './Picker'
import { PLACES, SWATCH, flip, type ControlModel } from './model'

const model = (over: Partial<ControlModel> = {}): ControlModel => ({
  style: 'exchange', theme: 'amber', pick: vi.fn(), panels: [flip('stats', 'Stats', true, vi.fn()), flip('log', 'Log', false, vi.fn())], allPanels: vi.fn(),
  screen: [flip('motion', 'Motion', true, vi.fn())], choices: [], moved: false, putBack: vi.fn(), isDefault: true, reset: vi.fn(), ...over,
})
async function draw(m: ControlModel, nav: Partial<Nav> = {}) {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.body.appendChild(document.createElement('div'))
  await act(async () => createRoot(host).render(createElement(Dock, { m, skin: 'grid', nav: { dock: { panelProps: {}, close: vi.fn(), setOpen: vi.fn() }, openSettings: vi.fn(), ...nav } as unknown as Nav })))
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
  const drop = (what: string) => host.querySelector(`[aria-label^="${what}: "]`)
  const options = () => [...host.querySelectorAll<HTMLElement>('[role="option"]')]
  const option = (t: string) => options().find((o) => o.textContent?.startsWith(t))
  expect(options()).toEqual([])
  await click(drop('Color'))
  expect(options().map((b) => b.querySelector('span')?.textContent)).toEqual(['Amber', 'Crimson', 'Midnight', 'Steel', 'Olive', 'Paper', 'Bone', 'White', 'Phosphor', 'Mainframe', 'Plasma', 'Cobalt', 'Vault', 'Ledger'])
  await click(option('Steel'))
  expect(m.pick).toHaveBeenCalledWith('exchange', 'steel')
  await click(drop('Design'))
  await click(option('Terminal'))
  expect(m.pick).toHaveBeenCalledTimes(1)
  await click(drop('Design'))
  await click(option('Night City'))
  expect(m.pick).toHaveBeenLastCalledWith('wireframe')
  expect(named('Close')).toBeTruthy()
})

it('shows a picture of the line pointed at, without picking it', async () => {
  const m = model()
  const { host, click } = await draw(m)
  await click(host.querySelector('[aria-label^="Color: "]'))
  const picture = () => host.querySelector('.cx-look img')?.getAttribute('src')
  expect(picture()).toContain('exchange-amber')
  const list = host.querySelector('[role="listbox"]') as HTMLElement
  const key = (k: string) => act(async () => list.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })))
  await key('ArrowDown')
  expect(picture()).toContain('exchange-crimson')
  await key('End')
  expect(picture()).toContain('exchange-ledger')
  expect(m.pick).not.toHaveBeenCalled()
  await key('Enter')
  expect(m.pick).toHaveBeenCalledWith('exchange', 'ledger')
  expect(host.querySelector('.cx-look')).toBeNull()
})

it('has a picture for every design and color', () => {
  for (const s of PICKS) for (const t of s.themes) expect(pictureOf(s.id, t.id), `${s.id} ${t.id}`).toBeTruthy()
})

it('turns a panel the other way, and leads to every other setting', async () => {
  const set = vi.fn()
  const openSettings = vi.fn()
  const m = model({ panels: [flip('status', 'Status', true, set)], isDefault: false })
  const { host, click, named } = await draw(m, { openSettings })
  await click(host.querySelector('[role="switch"]'))
  expect(set).toHaveBeenCalledWith(false)
  await click(named('All settings'))
  expect(openSettings).toHaveBeenCalled()
  await click(named('Reset look'))
  expect(m.reset).toHaveBeenCalled()
})

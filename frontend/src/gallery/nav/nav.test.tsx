// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { SCREENS } from '../demo'
import { GROUPS, nextIn, type Nav } from './model'
import { Groups, OneMenu, Rail } from './Nav'

const nav = (over: Partial<Nav> = {}): Nav => ({
  option: 1, settings: false, screen: 'today', go: vi.fn(), counts: { inbox: 5 }, startOpen: false, openSettings: vi.fn(), search: vi.fn(), look: 0, openLook: vi.fn(), ...over,
})
async function draw(el: Parameters<ReturnType<typeof createRoot>['render']>[0]) {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.body.appendChild(document.createElement('div'))
  await act(async () => createRoot(host).render(el))
  return host
}
const click = (el?: Element | null) => act(async () => (el as HTMLElement).click())
afterEach(() => document.body.replaceChildren())

it('keeps every page: seven in groups, Models inside Settings', () => {
  const grouped = GROUPS.flatMap((g) => g.pages.map((p) => p.id))
  expect([...grouped, 'models'].sort()).toEqual(SCREENS.map((s) => s.id).sort())
})

it("a group's key goes to it, and again to its other page", () => {
  expect(nextIn(2, 'today')).toBe('workspaces')
  expect(nextIn(2, 'workspaces')).toBe('notes')
  expect(nextIn(2, 'notes')).toBe('workspaces')
  expect(nextIn(4, 'prep')).toBe('prep')
  expect(nextIn(9, 'prep')).toBeNull()
})

it.each([['groups', Groups], ['rail', Rail]] as const)('%s: every page is one click, and Settings is lit on Models', async (_, C) => {
  const n = nav()
  const host = await draw(createElement(C, { nav: n, skin: 'cyco' }))
  await click([...host.querySelectorAll('.nv-item')].find((b) => b.textContent?.startsWith('Calendar')))
  expect(n.go).toHaveBeenCalledWith('calendar')
  expect(host.querySelector('[aria-current="page"]')?.textContent).toMatch(/^Today/)
  const on = await draw(createElement(C, { nav: nav({ screen: 'models' }), skin: 'cyco' }))
  expect(on.querySelector('[aria-current="page"]')?.textContent).toMatch(/^Settings/)
})

it('one menu: names the page you are on, and what waits elsewhere stays in view', async () => {
  const n = nav()
  const host = await draw(createElement(OneMenu, { nav: n, skin: 'cyco' }))
  expect(host.querySelector('.nv-here')?.textContent).toMatch(/^Today/)
  expect(host.querySelector('.nv-panel')).toBeNull()
  await click(host.querySelector('.nv-wait'))
  expect(n.go).toHaveBeenCalledWith('inbox')
})

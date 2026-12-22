// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'
import ControlMenu from './ControlMenu'
import { DEFAULT_LOOK } from './control'

test('Control [+] opens with Style, and a click switches it', async () => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const onStyle = vi.fn()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(
      createElement(ControlMenu, { look: DEFAULT_LOOK, onLook: () => {}, onReset: () => {}, styleLabel: 'Terminal', onStyle }),
    )
  })
  await act(async () => {
    host.querySelector<HTMLButtonElement>('.ctlbtn')!.click()
  })
  const first = host.querySelector('.ctl .srow .k')
  expect(first?.textContent).toBe('Style')
  const opt = [...host.querySelectorAll<HTMLButtonElement>('.ctl .opt')].find((b) => b.textContent === '[Terminal]')!
  await act(async () => opt.click())
  expect(onStyle).toHaveBeenCalledTimes(1)
  expect(host.querySelector('.ctl')).toBeNull()
  await act(async () => root.unmount())
})

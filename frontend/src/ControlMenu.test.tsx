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
      createElement(ControlMenu, { look: DEFAULT_LOOK, onLook: () => {}, onReset: () => {}, styleChoice: {id: 'code_editor', label: 'Code', pick: onStyle}, styleTheme: 'orbital' }),
    )
  })
  await act(async () => {
    host.querySelector<HTMLButtonElement>('.ctlbtn')!.click()
  })
  const opt = host.querySelector<HTMLButtonElement>('[aria-label="Theme: Night map (Wireframe terminal)"]')!
  await act(async () => opt.click())
  expect(onStyle).toHaveBeenCalledWith('wireframe', 'night')
  expect(host.querySelector('.ctl')).toBeNull()
  await act(async () => root.unmount())
})

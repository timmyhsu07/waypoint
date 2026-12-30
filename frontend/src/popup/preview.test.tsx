// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, test } from 'vitest'
import { resetPrefs, setPopupColor, setPopupLook } from '../prefs'
import { PopupColor } from './ColorSelect'
import { PopupPreview } from './PopupPreview'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
afterEach(() => act(() => resetPrefs()))

test('the preview follows the design and its color, and what is picked for the popup', () => {
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  const says = () => host.querySelector('.cx-popup')!.getAttribute('aria-label')
  act(() => root.render(<><PopupPreview style="exchange" theme="cobalt" /><PopupColor /></>))
  expect(says()).toBe('The popup: Boxes, Cobalt')
  act(() => root.render(<><PopupPreview style="wireframe" theme="night" /><PopupColor /></>))
  expect(says()).toBe('The popup: Columns, Night map')
  act(() => { setPopupColor('code_editor.merge'); setPopupLook('list') })
  expect(says()).toBe('The popup: List, Merge')
  expect(host.querySelectorAll('option')).toHaveLength(26)
  act(() => root.unmount())
})

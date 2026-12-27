// @vitest-environment jsdom
// The Ctrl-Option-Space popup wears the look and color of the design that is on.

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { contrast } from '../gallery/variants/cyber-mono/themes'
import { hasPopupLook, PopupMark, popupVars, PopupSkin } from './PopupSkin'
import { PICKS, STYLES } from './styles'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLElement
let root: Root
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

test('every design the control panel offers has a popup look; the others keep the plain one', () => {
  expect(STYLES.filter((s) => hasPopupLook(s.id)).map((s) => s.id)).toEqual(PICKS.map((s) => s.id))
  act(() => root.render(<PopupSkin style="terminal" theme="mono"><p>rows</p></PopupSkin>))
  expect(host.innerHTML).toBe('<p>rows</p>')
})

test('the look and the color are on the popup, and text can be read in every color', () => {
  for (const s of PICKS)
    for (const t of s.themes) {
      act(() => root.render(<PopupSkin style={s.id} theme={t.id}><PopupMark style={s.id} /></PopupSkin>))
      const el = host.firstElementChild as HTMLElement
      expect([el.dataset.look, el.dataset.theme]).toEqual([s.id, t.id])
      expect(el.querySelector('svg')).not.toBeNull()
      const v = popupVars(s.id, t.id)
      if (s.id === 'wireframe') continue // its colors are CSS (theme.css)
      for (const [fg, bg] of [['fg', 'ground'], ['bright', 'ground'], ['dim', 'ground'], ['key', 'ground'], ['inv-fg', 'inv-bg']])
        expect(contrast(v[fg], v[bg]), `${s.id} ${t.id} ${fg}`).toBeGreaterThan(4.4)
    }
})

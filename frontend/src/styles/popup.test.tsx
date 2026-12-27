// @vitest-environment jsdom
// The Ctrl-Option-Space popup: one look, in the color that is on, with a zoom of its own.

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { contrast } from '../gallery/variants/cyber-mono/themes'
import { popupColors, PopupMark, popupVars, PopupSkin } from './PopupSkin'
import { STYLES } from './styles'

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

test('one look in every design, in the color that is on, and its text can be read', () => {
  for (const s of STYLES)
    for (const t of s.themes) {
      act(() => root.render(<PopupSkin style={s.id} theme={t.id}><PopupMark /></PopupSkin>))
      const el = host.firstElementChild as HTMLElement
      const [from, color] = popupColors(s.id, t.id)
      expect(el.classList.contains('pop')).toBe(true)
      expect(el.dataset.theme).toBe(color)
      expect(el.querySelector('svg')).not.toBeNull()
      const v = popupVars(from, color)
      for (const k of ['ground', 'side', 'fg', 'bright', 'inv-bg', 'inv-fg', 'on', 'bar', 'root', 'root-fg', 'mark-w', 'mark-ring']) expect(v[k], `${s.id} ${t.id} ${k}`).toBeTruthy()
      if (from === 'wireframe') continue // its colors are CSS (theme.css)
      for (const [fg, bg] of [['fg', 'ground'], ['bright', 'ground'], ['dim', 'ground'], ['key', 'ground'], ['inv-fg', 'inv-bg'], ['root-fg', 'root']])
        expect(contrast(v[fg], v[bg]), `${s.id} ${t.id} ${fg}`).toBeGreaterThan(4.4)
    }
})

test('it zooms by itself', () => {
  act(() => root.render(<PopupSkin style="code_editor" theme="orbital" zoom={80}><p>rows</p></PopupSkin>))
  expect((host.firstElementChild as HTMLElement).style.zoom).toBe('0.8')
})

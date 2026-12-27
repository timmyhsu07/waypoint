// Cyber mono: what its look settings are, for the dock and the Settings page.

import type { VariantProps } from '../../types'
import { flip as item, type ControlModel } from '../../control/model'
import { PANELS, type Custom } from './settings'
import { themeOf } from './themes'

const GLOW = [
  { id: 'full', label: 'Full' },
  { id: 'soft', label: 'Soft' },
  { id: 'off', label: 'Off' },
]

export function controlModel(c: Custom, style?: VariantProps['style']): ControlModel {
  const v = c.values
  const zoom = (z: number) => c.set('zoom', Math.max(70, Math.min(130, z)))
  return {
    style: 'cyber', theme: themeOf(v.theme).id, pick: style?.pick ?? ((_, t) => t && c.set('theme', t)),
    panels: PANELS.map((p) => item(p.id, p.label, v[p.id], (on) => c.set(p.id, on))),
    allPanels: (on: boolean) => PANELS.forEach((p) => c.set(p.id, on)),
    screen: [
      item('wordmark', 'Full wordmark', v.wordmark === 'full', (on) => c.set('wordmark', on ? 'full' : 'w')),
      item('timer', 'Focus timer', v.timer, (on) => c.set('timer', on)),
      item('motion', 'Motion', v.motion, (on) => c.set('motion', on)),
      item('scanlines', 'Scan lines', v.scanlines, (on) => c.set('scanlines', on)),
    ],
    choices: [{ id: 'glow', label: 'Glow', hint: 'Light on bright text', value: v.glow, of: GLOW, pick: (g: string) => c.set('glow', g) }],
    zoom: v.zoom, setZoom: zoom, isDefault: c.isDefault,
    moved: v.places !== '' || v.cards !== '', putBack: () => (c.set('places', ''), c.set('cards', '')),
    reset: c.reset,
  }
}

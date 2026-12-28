// Wireframe terminal: what its look settings are, for the dock and the Settings page.

import type { VariantProps } from '../../types'
import { flip as item, type ControlModel } from '../../control/model'
import { FOLDERS, NAMES, PANELS, SAYS, readPlaces, type Custom } from './settings'

export function controlModel(c: Custom, theme: string, style?: VariantProps['style']): ControlModel {
  const v = c.values
  return {
    style: 'wireframe', theme, pick: style?.pick ?? ((_, t) => t && c.set('theme', t)),
    panels: PANELS.map((p) => item(p.id, p.label, v[p.id], (on) => c.set(p.id, on))),
    allPanels: (on: boolean) => PANELS.forEach((p) => c.set(p.id, on)),
    screen: [
      item('wordmark', 'Full wordmark', v.wordmark === 'full', (on) => c.set('wordmark', on ? 'full' : 'w')),
      item('timer', 'Focus timer', v.timer, (on) => c.set('timer', on)),
      item('todos_on_map', 'To dos on map', v.todos_on_map, (on) => c.set('todos_on_map', on)),
      item('detail', 'Neon city', v.detail, (on) => c.set('detail', on)),
      item('towers', 'New buildings', v.towers, (on) => c.set('towers', on)),
      item('cars', 'Cars', v.cars, (on) => c.set('cars', on)),
      item('motion', 'Motion', v.motion, (on) => c.set('motion', on)),
      item('glow', 'Glow', v.glow, (on) => c.set('glow', on)),
      item('scanlines', 'Scanlines', v.scanlines, (on) => c.set('scanlines', on)),
      item('texture', 'Dot texture', v.texture, (on) => c.set('texture', on)),
    ],
    choices: [
      { id: 'letters', label: 'Name letters', hint: 'The letters of Waypoint’s name, on trial', value: v.letters, of: [...NAMES], pick: (id) => c.set('letters', id) },
      { id: 'folders', label: 'Map folders', hint: 'How they look, on trial', value: v.folders, of: FOLDERS, pick: (id) => c.set('folders', id) },
      { id: 'says', label: 'Line under them', hint: 'What it says, and does when clicked', value: v.says, of: SAYS, pick: (id) => c.set('says', id) },
    ], isDefault: c.isDefault,
    moved: [v.places, v.board].some((x) => Object.keys(readPlaces(x)).length > 0), putBack: () => (c.set('places', '{}'), c.set('board', '{}')),
    reset: c.reset,
  }
}

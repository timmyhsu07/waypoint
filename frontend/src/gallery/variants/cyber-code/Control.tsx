// Cyber code: what its look settings are, for the dock and the Settings page. Each one runs its command.

import type { VariantProps } from '../../types'
import { flip as item, type ControlModel } from '../../control/model'
import type { Ctx } from './ctx'
import { PANELS, readPlaces } from './settings'
import type { ThemeId } from './themes'

export function controlModel(ctx: Ctx, theme: ThemeId, style?: VariantProps['style']): ControlModel {
  const { values: v, isDefault } = ctx.c
  return {
    style: 'cyber_code', theme, pick: style?.pick ?? ((_, t) => t && ctx.run(`theme ${t}`)),
    panels: PANELS.map((p) => item(p.id, p.label, v[p.id], () => ctx.run(`panel ${p.id}`))),
    allPanels: (on: boolean) => ctx.run(on ? 'panel all' : 'panel none'),
    screen: [
      item('wordmark', 'Full wordmark', v.wordmark === 'full', () => ctx.run('wordmark')),
      item('timer', 'Focus timer', v.timer, (on) => ctx.run(on ? 'focus show' : 'focus hide')),
      item('scanlines', 'Scanlines', v.scanlines, () => ctx.run('scanlines')),
      item('glow', 'Glow', v.bloom === 'full', () => ctx.run('glow')),
      item('motion', 'Moving sun', v.motion, (on) => ctx.c.set('motion', on)),
    ],
    choices: [], zoom: v.zoom, setZoom: (z: number) => ctx.run(`zoom ${z}`), isDefault,
    moved: [v.places, v.board].some((x) => Object.keys(readPlaces(x)).length > 0), putBack: () => (ctx.c.set('places', '{}'), ctx.c.set('board', '{}')),
    reset: () => ctx.run('reset look'),
  }
}

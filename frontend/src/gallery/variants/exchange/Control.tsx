// Terminal: what its look settings are, for the dock and the Settings page. Each one runs its command.

import type { VariantProps } from '../../types'
import { flip as item, type ControlModel } from '../../control/model'
import type { Ctx } from './ctx'
import { DEFAULTS, KEPT, PANELS } from './settings'
import type { ThemeId } from './themes'

export function controlModel(ctx: Ctx, theme: ThemeId, style?: VariantProps['style']): ControlModel {
  const { values: v } = ctx.c
  const isDefault = ctx.c.isDefault || Object.entries(DEFAULTS).every(([k, was]) => (KEPT as readonly string[]).includes(k) || v[k as keyof typeof DEFAULTS] === was)
  return {
    style: 'exchange', theme, pick: style?.pick ?? ((_, t) => t && ctx.run(`theme ${t}`)),
    panels: PANELS.map((p) => item(p.id, p.label, v[p.id], () => ctx.run(`panel ${p.id}`))),
    allPanels: (on: boolean) => ctx.run(on ? 'panel all' : 'panel none'),
    screen: [
      item('wordmark', 'Full wordmark', v.wordmark === 'full', () => ctx.run('wordmark')),
      item('timer', 'Focus timer', v.timer, (on) => ctx.run(on ? 'focus show' : 'focus hide')),
      item('motion', 'Motion', v.motion, (on) => ctx.c.set('motion', on)),
    ],
    choices: [], isDefault,
    moved: false, putBack: () => {},
    reset: () => ctx.run('reset look'),
  }
}

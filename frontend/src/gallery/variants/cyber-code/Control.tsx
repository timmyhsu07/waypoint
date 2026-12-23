// Cyber code: the Control panel. Each row is a setting as a line of code; each choice runs its command.

import { StylePicker } from '../../../styles/StylePicker'
import { PageTools } from '../../../styles/pageTools'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { usePopover } from '../../usePopover'
import type { Ctx } from './ctx'
import { PANELS, ID } from './settings'
import { THEMES, THEME_IDS, type ThemeId } from './themes'

function Pick({ ctx, cmd, text, on, disabled, label }: { ctx: Ctx; cmd: string; text: string; on?: boolean; disabled?: boolean; label?: string }) {
  return (
    <button type="button" className="cc-chip" aria-pressed={on} aria-label={label} disabled={disabled} title={cmd} onClick={() => ctx.run(cmd)}>
      {text}
    </button>
  )
}

export function Control({ ctx, theme, style }: { ctx: Ctx; theme: ThemeId; style?: VariantProps['style'] }) {
  const pop = usePopover()
  const { values: v, isDefault } = ctx.c
  const next = VARIANTS[(VARIANTS.findIndex((x) => x.meta.id === ID) + 1) % VARIANTS.length].meta
  const all = PANELS.every((p) => v[p.id])
  return (
    <div className="cc-control">
      <button {...pop.triggerProps} className="cc-pill">
        Control [+]
      </button>
      {pop.open && (
        <div {...pop.panelProps} aria-label="Control" className="cc-pop">
          {style && <StylePicker style={style} theme={theme} />}
          <PageTools className="cc-chip cc-tools" />
          {!style && !ctx.d.live && (
            <div>
              <span className="k">style</span>
              <a href={href({ v: next.id })}>Next: {next.name}</a>
            </div>
          )}
          {!style && (
          <div>
            <span className="k">theme</span>
            <span className="picks">
              {THEME_IDS.map((id) => (
                <button key={id} type="button" className="cc-chip" aria-pressed={id === theme} title={`theme ${id}`} onClick={() => ctx.run(`theme ${id}`)}>
                  <i aria-hidden style={{ background: `linear-gradient(90deg, ${THEMES[id].bg} 34%, ${THEMES[id].focal} 34% 67%, ${THEMES[id].osd} 67%)` }} />
                  {THEMES[id].label}
                </button>
              ))}
            </span>
          </div>
          )}
          <div>
            <span className="k">map panels</span>
            <span className="picks">
              {PANELS.map((p) => (
                <Pick key={p.id} ctx={ctx} cmd={`panel ${p.id}`} text={p.label} on={v[p.id]} />
              ))}
              <Pick ctx={ctx} cmd={all ? 'panel none' : 'panel all'} text={all ? 'Hide all' : 'Show all'} />
            </span>
          </div>
          <div>
            <span className="k">show</span>
            <span className="picks">
              <Pick ctx={ctx} cmd="wordmark" text="Full wordmark" on={v.wordmark === 'full'} />
              <Pick ctx={ctx} cmd={v.timer ? 'focus hide' : 'focus show'} text="Focus timer" on={v.timer} />
              <Pick ctx={ctx} cmd="scanlines" text="Scanlines" on={v.scanlines} />
              <Pick ctx={ctx} cmd="glow" text="Glow" on={v.bloom === 'full'} />
            </span>
          </div>
          <div>
            <span className="k">zoom</span>
            <span className="picks">
              <Pick ctx={ctx} cmd="zoom -" text="−" label="Smaller" disabled={v.zoom <= 70} />
              <span className="z">{v.zoom}%</span>
              <Pick ctx={ctx} cmd="zoom +" text="+" label="Larger" disabled={v.zoom >= 130} />
              <Pick ctx={ctx} cmd="zoom 100" text="100%" label="Zoom back to 100%" disabled={v.zoom === 100} />
            </span>
          </div>
          <div>
            <span />
            <Pick ctx={ctx} cmd="reset look" text="Reset everything" disabled={isDefault} />
          </div>
        </div>
      )}
    </div>
  )
}

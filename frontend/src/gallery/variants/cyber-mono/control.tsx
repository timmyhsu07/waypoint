// Cyber mono: Control, one popover: theme, scan lines and glow, the Map's panels, the header, the whole app's zoom.

import { useEffect } from 'react'
import { StylePicker } from '../../../styles/StylePicker'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { ControlOptions, TryRow } from '../../control/ControlOptions'
import { flip as item, useControlOption, type ControlModel } from '../../control/model'
import { usePopover } from '../../usePopover'
import { Seg, Switch } from './parts'
import { ID, PANELS, type Custom } from './settings'
import { THEMES, themeOf } from './themes'

const GLOW = [
  { id: 'full', label: 'Full' },
  { id: 'soft', label: 'Soft' },
  { id: 'off', label: 'Off' },
]

/** What this design's settings are, for the panels and the Settings page. */
export function controlModel(c: Custom, style: NonNullable<VariantProps['style']>): ControlModel {
  const v = c.values
  const zoom = (z: number) => c.set('zoom', Math.max(70, Math.min(130, z)))
  return {
    style: style.id, theme: themeOf(v.theme).id, pick: style.pick,
    panels: PANELS.map((p) => item(p.id, p.label, v[p.id], (on) => c.set(p.id, on))),
    allPanels: (on: boolean) => PANELS.forEach((p) => c.set(p.id, on)),
    screen: [
      item('wordmark', 'Full wordmark', v.wordmark === 'full', (on) => c.set('wordmark', on ? 'full' : 'w')),
      item('timer', 'Focus timer', v.timer, (on) => c.set('timer', on)),
      item('scanlines', 'Scan lines', v.scanlines, (on) => c.set('scanlines', on)),
    ],
    choices: [{ id: 'glow', label: 'Glow', hint: 'Light on bright text', value: v.glow, of: GLOW, pick: (g: string) => c.set('glow', g) }],
    zoom: v.zoom, setZoom: zoom, isDefault: c.isDefault, reset: c.reset,
  }
}

export function Control({ c, style, live, look }: { c: Custom; style?: VariantProps['style']; live: boolean; look?: number }) {
  const pop = usePopover()
  const v = c.values
  const next = VARIANTS[(VARIANTS.findIndex((x) => x.meta.id === ID) + 1) % VARIANTS.length].meta
  const all = PANELS.every((p) => v[p.id])
  const zoom = (z: number) => c.set('zoom', Math.max(70, Math.min(130, z)))
  const still = v.places === '' && v.cards === ''
  const [option, setOption, openNow] = useControlOption(live)
  const { setOpen } = pop
  useEffect(() => {
    if (openNow) setOpen(true)
  }, [openNow, setOpen])
  useEffect(() => {
    if (look) setOpen(true)
  }, [look, setOpen])
  const model = style && controlModel(c, style)
  return (
    <div className="cm-control">
      {look === undefined && (
        <button {...pop.triggerProps} className="cm-btn">
          Control
        </button>
      )}
      {pop.open && option !== 0 && model && <ControlOptions m={model} skin="mono" option={option} setOption={setOption} panelProps={pop.panelProps} close={pop.close} />}
      {pop.open && (option === 0 || !model) && (
        <div {...pop.panelProps} aria-label="Control" className="cm-pop">
          {style ? (
            <StylePicker style={style} theme={themeOf(v.theme).id} />
          ) : (
            <div className="cm-themes" role="radiogroup" aria-label="Theme">
              {THEMES.map((t) => (
                <button key={t.id} type="button" role="radio" aria-checked={t.id === v.theme} onClick={() => c.set('theme', t.id)}>
                  <span className="cm-swatch" aria-hidden style={{ background: t.t.bg }}>
                    <i style={{ background: t.t.ink }} />
                    <i style={{ background: t.t.grey }} />
                    <i style={{ background: t.t.title }} />
                    <i style={{ background: t.t.urgent }} />
                  </span>
                  {t.label}
                </button>
              ))}
            </div>
          )}
          <div className="cm-pop-row">
            <span className="cm-k">Glow</span>
            <Seg label="Glow" options={GLOW} value={v.glow} onPick={(g) => c.set('glow', g)} />
          </div>
          <div className="cm-pop-row">
            <span className="cm-k">Shown</span>
            <span className="cm-chips">
              <Switch label="Scan lines" on={v.scanlines} onClick={() => c.set('scanlines', !v.scanlines)} />
              <Switch label="Full wordmark" on={v.wordmark === 'full'} onClick={() => c.set('wordmark', v.wordmark === 'full' ? 'w' : 'full')} />
              <Switch label="Focus timer" on={v.timer} onClick={() => c.set('timer', !v.timer)} />
            </span>
          </div>
          <div className="cm-pop-row">
            <span className="cm-k">Map panels</span>
            <span className="cm-chips">
              {PANELS.map((p) => (
                <Switch key={p.id} label={p.label} on={v[p.id]} onClick={() => c.set(p.id, !v[p.id])} />
              ))}
              <button type="button" className="cm-btn cm-btn-low" onClick={() => PANELS.forEach((p) => c.set(p.id, !all))}>
                {all ? 'Hide all' : 'Show all'}
              </button>
            </span>
          </div>
          <div className="cm-pop-row">
            <span className="cm-k">Zoom</span>
            <span className="cm-row">
              <span className="cm-seg">
                <button type="button" aria-label="Smaller" disabled={v.zoom <= 70} onClick={() => zoom(v.zoom - 10)}>
                  −
                </button>
                <span className="cm-px">{v.zoom}%</span>
                <button type="button" aria-label="Larger" disabled={v.zoom >= 130} onClick={() => zoom(v.zoom + 10)}>
                  +
                </button>
              </span>
              <button type="button" className="cm-btn cm-btn-low" disabled={v.zoom === 100} onClick={() => zoom(100)}>
                100%
              </button>
            </span>
          </div>
          <div className="cm-pop-row">
            <span className="cm-k">Moved boxes</span>
            <button type="button" className="cm-btn cm-btn-low" disabled={still} onClick={() => (c.set('places', ''), c.set('cards', ''))}>
              {still ? 'In place' : 'Put back'}
            </button>
          </div>
          <div className="cm-pop-row cm-pop-end">
            {live ? (
              <span />
            ) : (
              <a className="cm-a" href={href({ v: next.id })}>
                Next style: {next.name}
              </a>
            )}
            <button type="button" className="cm-btn cm-btn-low" disabled={c.isDefault} onClick={c.reset}>
              Reset everything
            </button>
          </div>
          {!live && model && <TryRow option={option} setOption={setOption} />}
        </div>
      )}
    </div>
  )
}

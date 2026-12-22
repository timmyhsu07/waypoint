// Topo drift: the Control panel, one compact popover: style, theme, the land's own options, the Map's panels,
// the wordmark, the timer and the zoom of the whole app.

import { VARIANTS } from '../../registry'
import { href } from '../../route'
import { usePopover } from '../../usePopover'
import { PALETTES, THEME_IDS, type ThemeId } from './palette'
import { ID, PANELS, type Custom } from './settings'

function next() {
  const i = VARIANTS.findIndex((v) => v.meta.id === ID)
  return VARIANTS[(i + 1) % VARIANTS.length].meta
}

export function Control({ c, theme }: { c: Custom; theme: ThemeId }) {
  const pop = usePopover()
  const v = c.values
  const n = next()
  const toggle = (key: 'drift' | 'relief' | 'half' | 'timer' | 'windows', label: string) => (
    <button key={key} type="button" className="td-chip" aria-pressed={v[key]} onClick={() => c.set(key, !v[key])}>
      {label}
    </button>
  )
  const all = PANELS.every((p) => v[p.id])
  const zoom = (z: number) => c.set('zoom', Math.max(70, Math.min(130, z)))
  return (
    <div className="td-custom">
      <button {...pop.triggerProps} className="td-btn td-btn-quiet">
        Control
      </button>
      {pop.open && (
        <div {...pop.panelProps} aria-label="Control" className="td-pop">
          <div className="td-pop-row">
            <span>Style</span>
            <a className="td-link" href={href({ v: n.id })}>
              Next: {n.name}
            </a>
          </div>
          <div className="td-pop-row">
            <span>Theme</span>
            <div className="td-swatches">
              {THEME_IDS.map((id) => (
                <button key={id} type="button" className="td-swatch" aria-pressed={id === theme} onClick={() => c.set('theme', id)}>
                  <i style={{ background: `linear-gradient(135deg, ${PALETTES[id].land.ramp[0]} 50%, ${PALETTES[id].land.index[1]} 50%)` }} aria-hidden="true" />
                  {PALETTES[id].name}
                </button>
              ))}
            </div>
          </div>
          <div className="td-pop-row">
            <span>Land</span>
            <div className="td-chips">
              {toggle('drift', 'Drift')}
              {toggle('relief', 'Relief glow')}
              {toggle('half', 'Half lines')}
            </div>
          </div>
          <div className="td-pop-row">
            <span>Map panels</span>
            <div className="td-chips">
              {PANELS.map((p) => (
                <button key={p.id} type="button" className="td-chip" aria-pressed={v[p.id]} onClick={() => c.set(p.id, !v[p.id])}>
                  {p.label}
                </button>
              ))}
              <button type="button" className="td-chip" onClick={() => PANELS.forEach((p) => c.set(p.id, !all))}>
                {all ? 'Hide all' : 'Show all'}
              </button>
            </div>
          </div>
          <div className="td-pop-row">
            <span>Map cards</span>
            <div className="td-chips">{toggle('windows', 'List windows')}</div>
          </div>
          <div className="td-pop-row">
            <span>Bars</span>
            <div className="td-chips">
              <button type="button" className="td-chip" aria-pressed={v.wordmark === 'full'} onClick={() => c.set('wordmark', v.wordmark === 'full' ? 'w' : 'full')}>
                Full wordmark
              </button>
              {toggle('timer', 'Focus timer')}
            </div>
          </div>
          <div className="td-pop-row">
            <span>Zoom</span>
            <div className="td-chips">
              <button type="button" className="td-chip" onClick={() => zoom(v.zoom - 10)} disabled={v.zoom <= 70} aria-label="Smaller">
                −
              </button>
              <span className="td-num td-zoomval">{v.zoom}%</span>
              <button type="button" className="td-chip" onClick={() => zoom(v.zoom + 10)} disabled={v.zoom >= 130} aria-label="Larger">
                +
              </button>
              <button type="button" className="td-chip" onClick={() => zoom(100)} disabled={v.zoom === 100}>
                100%
              </button>
            </div>
          </div>
          <div className="td-pop-row td-pop-end">
            <button type="button" className="td-btn td-btn-quiet" onClick={c.reset} disabled={c.isDefault}>
              Reset everything
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

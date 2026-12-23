// The Control panel: the eight schemes as small buildings, the Map's panels, the screen's own effects, the
// wordmark, the timer and the zoom of the whole app. Laid out to fit a 900 px window without scrolling.

import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { StylePicker } from '../../../styles/StylePicker'
import { PageTools } from '../../../styles/pageTools'
import { usePopover } from '../../usePopover'
import { Icon } from './parts'
import { ID, PANELS, THEMES, type Custom } from './settings'

/** A scheme in small: a building asleep, one live, one selected, and the pointer at now. */
function Swatch({ id }: { id: string }) {
  return (
    <span className="pt-swatch" data-theme={id} aria-hidden>
      <svg viewBox="0 0 84 40">
        <g className="pt-sw-a">
          <path className="pt-sw-off" d="M10 34V18H26V34Z" />
        </g>
        <g className="pt-sw-b">
          <path className="pt-sw-live" d="M32 34V12H48V34Z" />
          <path className="pt-sw-lit" d="M35 16H45M35 20H45M35 24H45M35 28H45" />
        </g>
        <g className="pt-sw-c">
          <path className="pt-sw-on" d="M54 34V6H74V34Z" />
          <path className="pt-sw-lit" d="M57 10H71M57 14H71M57 18H71M57 22H71M57 26H71M57 30H71" />
        </g>
        <path className="pt-sw-now" d="M4 36H80V38H4Z" />
      </svg>
    </span>
  )
}

export function Control({ c, theme, style, live }: { c: Custom; theme: string; style?: VariantProps['style']; live?: boolean }) {
  const pop = usePopover()
  const v = c.values
  const next = VARIANTS[(VARIANTS.findIndex((x) => x.meta.id === ID) + 1) % VARIANTS.length].meta
  const all = PANELS.every((p) => v[p.id])
  const zoom = (z: number) => c.set('zoom', Math.max(70, Math.min(130, z)))
  const flip = (key: 'glow' | 'scanlines' | 'texture' | 'todos_on_map' | 'timer', label: string) => (
    <button type="button" className="pt-chip" aria-pressed={v[key]} onClick={() => c.set(key, !v[key])}>
      {label}
    </button>
  )
  return (
    <div className="pt-control">
      <button {...pop.triggerProps} className="pt-nav-btn" aria-label="Control" title="Control">
        <Icon name="tune" />
        <span>Control</span>
      </button>
      {pop.open && (
        <div {...pop.panelProps} aria-label="Control" className="pt-pop">
          {style ? (
            <StylePicker style={style} theme={theme} />
          ) : (
            <>
              <h3>Theme</h3>
              <div className="pt-schemes" role="group" aria-label="Theme">
                {THEMES.map((t) => (
                  <button key={t.id} type="button" className="pt-scheme" aria-pressed={theme === t.id} onClick={() => c.set('theme', t.id)}>
                    <Swatch id={t.id} />
                    {t.label}
                  </button>
                ))}
              </div>
            </>
          )}
          <PageTools className="pt-btn" />
          <h3>Map panels</h3>
          <div className="pt-chips">
            {PANELS.map((p) => (
              <button key={p.id} type="button" className="pt-chip" aria-pressed={v[p.id]} onClick={() => c.set(p.id, !v[p.id])}>
                {p.label}
              </button>
            ))}
            <button type="button" className="pt-tb" onClick={() => PANELS.forEach((p) => c.set(p.id, !all))}>
              {all ? 'Hide all' : 'Show all'}
            </button>
          </div>
          <h3>Screen</h3>
          <div className="pt-chips">
            {flip('glow', 'Glow')}
            {flip('scanlines', 'Scanlines')}
            {flip('texture', 'Dot texture')}
            {flip('todos_on_map', 'To dos on the map')}
            {flip('timer', 'Focus timer')}
            <button type="button" className="pt-chip" aria-pressed={v.wordmark === 'full'} onClick={() => c.set('wordmark', v.wordmark === 'full' ? 'w' : 'full')}>
              Full wordmark
            </button>
          </div>
          <div className="pt-pop-row">
            <h3>Zoom</h3>
            <span className="pt-zoom">
              <button type="button" onClick={() => zoom(v.zoom - 10)} disabled={v.zoom <= 70} aria-label="Smaller">
                −
              </button>
              <span className="pt-mono">{v.zoom}%</span>
              <button type="button" onClick={() => zoom(v.zoom + 10)} disabled={v.zoom >= 130} aria-label="Larger">
                +
              </button>
              <button type="button" onClick={() => zoom(100)} disabled={v.zoom === 100}>
                100%
              </button>
            </span>
          </div>
          <div className="pt-pop-row pt-pop-end">
            {!live && (
              <a className="pt-btn" href={href({ v: next.id })}>
                Next style: {next.name}
              </a>
            )}
            <button type="button" className="pt-btn" disabled={c.isDefault} onClick={c.reset}>
              Reset everything
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

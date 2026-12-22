// Abstract, white on black: the Control panel (theme, wordmark, timer, scanlines, glow, whole-app zoom, and
// which Map panels show). A "+" in the top corner opens it; Esc or a click outside closes it.

import { useEffect, useRef } from 'react'
import type { VariantProps } from '../../types'
import { StylePicker } from '../../../styles/StylePicker'
import { THEMES } from '../../../themes'
import type { PanelKey } from '../../demo'
import type { Demo } from '../../useDemo'
import { Seg } from './parts'

export const PANEL_NAMES: [PanelKey, string][] = [
  ['stats', 'Stats'],
  ['tokens', 'Tokens'],
  ['playing', 'Now playing'],
  ['status', 'Status'],
  ['log', 'Log'],
]

function Switch({ on, label, onToggle }: { on: boolean; label: string; onToggle: () => void }) {
  return (
    <button type="button" className="ad-switch" role="switch" aria-checked={on} onClick={onToggle}>
      <span>{label}</span>
      <span className="ad-switch-state" aria-hidden="true">
        {on ? 'On' : 'Off'}
      </span>
    </button>
  )
}

export function Control({ d, style }: { d: Demo } & Pick<VariantProps, 'style'>) {
  const open = d.state.controlOpen
  const { look, panels } = d.state
  const wrap = useRef<HTMLDivElement | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        d.setControlOpen(false)
        trigger.current?.focus()
      }
    }
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) d.setControlOpen(false)
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [open, d])

  const allOn = PANEL_NAMES.every(([k]) => panels[k])
  return (
    <div className="ad-pop-wrap" ref={wrap}>
      <button
        ref={trigger}
        type="button"
        className="ad-icon-btn ad-control-btn"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Control"
        title="Control panel · Style and theme"
        onClick={() => d.setControlOpen(!open)}
      >
        <span aria-hidden="true">+</span>
      </button>
      {open ? (
        <div className="ad-pop ad-control" role="dialog" aria-label="Control">
          <div className="ad-pop-title">Control</div>
          {style && <StylePicker style={style} theme="white_on_black" />}

          <div className="ad-seg">
            <span className="ad-meta">Map panels</span>
            <div className="ad-switches">
              {PANEL_NAMES.map(([k, name]) => (
                <Switch key={k} on={panels[k]} label={name} onToggle={() => d.setPanel(k, !panels[k])} />
              ))}
            </div>
            <div className="ad-pop-foot" style={{ marginTop: 6 }}>
              <button type="button" className="ad-btn" onClick={() => PANEL_NAMES.forEach(([k]) => d.setPanel(k, true))} disabled={allOn}>
                Show all
              </button>
              <button
                type="button"
                className="ad-btn"
                onClick={() => PANEL_NAMES.forEach(([k]) => d.setPanel(k, false))}
                disabled={PANEL_NAMES.every(([k]) => !panels[k])}
              >
                Hide all
              </button>
            </div>
          </div>

          {!d.live && !style && <div className="ad-seg">
            <span className="ad-meta">Theme</span>
            <Seg label="Theme" value={look.theme} options={THEMES.map((t) => [t.id, t.label])} onPick={(theme) => d.setLook({ theme })} />
          </div>}

          <div className="ad-seg">
            <span className="ad-meta">Wordmark</span>
            <Seg label="Wordmark" value={look.wordmark} options={[['full', 'Full'], ['w', 'W']]} onPick={(wordmark) => d.setLook({ wordmark })} />
          </div>

          <div className="ad-switches">
            <Switch on={look.timerShown} label="Footer timer" onToggle={() => d.setLook({ timerShown: !look.timerShown })} />
            <Switch on={look.scanlines} label="Scanlines" onToggle={() => d.setLook({ scanlines: !look.scanlines })} />
            <Switch on={look.glow} label="Glow" onToggle={() => d.setLook({ glow: !look.glow })} />
          </div>

          <div className="ad-seg">
            <span className="ad-meta">Zoom</span>
            <div className="ad-zoom" role="group" aria-label="Whole-app zoom">
              <button type="button" className="ad-btn" onClick={() => d.setLook({ zoom: look.zoom - 10 })} disabled={look.zoom <= 70} aria-label="Zoom out">
                −
              </button>
              <output className="ad-num">{look.zoom}%</output>
              <button type="button" className="ad-btn" onClick={() => d.setLook({ zoom: look.zoom + 10 })} disabled={look.zoom >= 130} aria-label="Zoom in">
                +
              </button>
              <button type="button" className="ad-btn" onClick={() => d.setLook({ zoom: 100 })} disabled={look.zoom === 100}>
                Reset
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

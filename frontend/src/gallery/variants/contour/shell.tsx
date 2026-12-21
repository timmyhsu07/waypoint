// Contour: the frame's own controls: the Control panel (right panels, theme, wordmark, timer, scanlines, glow,
// zoom), the focus timer with Pause and Reset, and the status line in the foot.

import { useEffect, useRef, useState } from 'react'
import { FOCUS_S, mmss, type PanelKey } from '../../demo'
import { THEMES } from '../../../themes'
import type { Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { Choice } from './parts'
import { useX } from './xstate'

export const PANEL_NAMES: Record<PanelKey, string> = { stats: 'Stats', tokens: 'Tokens', playing: 'Now playing', status: 'Status', log: 'Log' }
const PANEL_KEYS: PanelKey[] = ['stats', 'tokens', 'playing', 'status', 'log']

/** The two themes this design has when the style settings choose the theme. */
const STYLE_THEMES: [string, string][] = [['abstract', 'Abstract'], ['orbital', 'Orbital HUD']]

export function ControlPanel({ d, styleTheme, onTheme }: { d: Demo; styleTheme?: string; onTheme?: (theme: string) => void }) {
  const pop = usePopover()
  const { look, panels } = d.state
  const allOn = PANEL_KEYS.every((k) => panels[k])
  return (
    <div className="ct-pop-wrap">
      <button {...pop.triggerProps} className="ct-btn ct-control-btn" aria-label="Control">
        Control <span aria-hidden="true">{pop.open ? '−' : '+'}</span>
      </button>
      {pop.open ? (
        <div {...pop.panelProps} className="ct-pop ct-control" role="dialog" aria-label="Control">
          <div className="ct-pop-title">Control</div>
          <div className="ct-seg" role="group" aria-label="Right panels">
            <span className="ct-meta">Right panels</span>
            <div className="ct-seg-opts">
              {PANEL_KEYS.map((k) => (
                <button key={k} type="button" aria-pressed={panels[k]} onClick={() => d.setPanel(k, !panels[k])}>
                  {PANEL_NAMES[k]}
                </button>
              ))}
            </div>
            <div className="ct-actions">
              <button type="button" className="ct-btn is-small" disabled={allOn} onClick={() => PANEL_KEYS.forEach((k) => d.setPanel(k, true))}>
                Show all
              </button>
              <button type="button" className="ct-btn is-small" disabled={!PANEL_KEYS.some((k) => panels[k])} onClick={() => PANEL_KEYS.forEach((k) => d.setPanel(k, false))}>
                Hide all
              </button>
            </div>
          </div>
          <div className="ct-seg" role="group" aria-label="Theme">
            <span className="ct-meta">Theme</span>
            <div className="ct-seg-opts">
              {styleTheme
                ? STYLE_THEMES.map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={styleTheme === id} onClick={() => onTheme?.(id)}>
                      {label}
                    </button>
                  ))
                : THEMES.map((t) => (
                    <button key={t.id} type="button" aria-pressed={look.theme === t.id} onClick={() => d.setLook({ theme: t.id })}>
                      {t.label}
                    </button>
                  ))}
            </div>
          </div>
          <div className="ct-seg">
            <span className="ct-meta">Wordmark</span>
            <Choice label="Wordmark" value={look.wordmark} options={[['full', 'Full'], ['w', 'W']]} onChange={(v) => d.setLook({ wordmark: v })} />
          </div>
          <div className="ct-seg" role="group" aria-label="Switches">
            <span className="ct-meta">Switches</span>
            <div className="ct-seg-opts">
              <button type="button" aria-pressed={look.timerShown} onClick={() => d.setLook({ timerShown: !look.timerShown })}>
                Footer timer
              </button>
              <button type="button" aria-pressed={look.scanlines} onClick={() => d.setLook({ scanlines: !look.scanlines })}>
                Scanlines
              </button>
              <button type="button" aria-pressed={look.glow} onClick={() => d.setLook({ glow: !look.glow })}>
                Glow
              </button>
            </div>
          </div>
          <div className="ct-seg" role="group" aria-label="Zoom">
            <span className="ct-meta">Zoom</span>
            <div className="ct-actions">
              <button type="button" className="ct-btn is-small" aria-label="Zoom out" disabled={look.zoom <= 70} onClick={() => d.setLook({ zoom: look.zoom - 10 })}>
                −
              </button>
              <span className="ct-num ct-zoom-read" aria-live="polite">
                {look.zoom}%
              </span>
              <button type="button" className="ct-btn is-small" aria-label="Zoom in" disabled={look.zoom >= 130} onClick={() => d.setLook({ zoom: look.zoom + 10 })}>
                +
              </button>
              <button type="button" className="ct-btn is-small" disabled={look.zoom === 100} onClick={() => d.setLook({ zoom: 100 })}>
                Reset
              </button>
            </div>
          </div>
          <div className="ct-pop-foot">
            <span className="ct-meta">Applies on every page</span>
            <button type="button" className="ct-btn is-small" onClick={d.resetLook}>
              Reset all
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** The focus timer: Start, Pause and Resume, Reset; it names the to do it runs for; the Control panel can hide it. */
export function FocusTimer({ d }: { d: Demo }) {
  const f = d.state.focus
  const [paused, setPaused] = useState<number | null>(null)
  const [offset, setOffset] = useState(0)
  const left = Math.max(0, f.leftS - offset)
  const what = d.view.focus.what
  const doneRef = useRef(false)

  useEffect(() => {
    if (f.running && offset > 0 && left <= 0 && !doneRef.current) {
      doneRef.current = true
      setOffset(0)
      d.toggleFocus()
    }
    if (left > 0) doneRef.current = false
  }, [f.running, left, offset, d])

  if (!d.state.look.timerShown) return null
  const reset = () => {
    if (f.running) d.toggleFocus()
    setPaused(null)
    setOffset(0)
    d.doAct('Reset', 'focus timer to 25:00')
  }
  const startOrResume = () => {
    if (f.running) {
      setPaused(left)
      d.toggleFocus()
      d.doAct('Paused', 'focus timer')
      return
    }
    if (paused !== null) {
      setOffset(FOCUS_S - paused)
      setPaused(null)
    } else setOffset(0)
    d.toggleFocus()
  }
  const shown = f.running ? left : paused !== null ? paused : FOCUS_S
  return (
    <div className="ct-focus-wrap">
      <div className="ct-focus-row">
        <button type="button" className="ct-focus" aria-pressed={f.running} onClick={startOrResume}>
          <span className="ct-focus-mark" aria-hidden="true" />
          <span className="ct-num">{mmss(shown)}</span>
          <span className="ct-focus-word">{f.running ? 'Pause' : paused !== null ? 'Resume' : 'Start'}</span>
        </button>
        <button type="button" className="ct-btn is-small" onClick={reset} disabled={!f.running && paused === null}>
          Reset
        </button>
      </div>
      {(f.running || paused !== null) && what ? <span className="ct-focus-what">On {what}</span> : null}
    </div>
  )
}

/** The foot's right side: the last action, the Google sync state and the backend (down shows in the warning color). */
export function StatusLine({ d }: { d: Demo }) {
  const { x, set } = useX()
  return (
    <div className="ct-status">
      <span className="ct-meta">Last action</span>
      <span className="ct-status-text" role="status">
        {d.state.status ?? 'Nothing yet'}
      </span>
      <span className="ct-status-sys">
        <button type="button" className="ct-link ct-sys" onClick={() => { set({ googleSynced: 'just now' }); d.syncMail() }}>
          {d.live ? 'Sync Google' : `Google synced ${x.googleSynced || 'never'}`}
        </button>
        {!d.live && <button
          type="button"
          className="ct-link ct-sys"
          data-bad={x.backendDown || undefined}
          aria-pressed={x.backendDown}
          title="Click to show the backend as down or up"
          onClick={() => set({ backendDown: !x.backendDown })}
        >
          {x.backendDown ? 'Backend down' : 'Backend up'}
        </button>}
      </span>
    </div>
  )
}

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { allPanels, anyPanel, PANELS, ZOOM, zoomStep, type Look, type PanelId, type Wordmark } from './control'
import { THEMES } from './themes'

// The draft's icons (proposed-designs/canvas/Terminal.dc.html), 16 x 16, stroked in the current color.
const ICON_PATHS: Record<PanelId | 'settings', ReactNode> = {
  stats: <path d="M2.5 14V9M6.5 14V5M10.5 14V7.5M14.5 14V2.5" />,
  tokens: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M9.8 5.6A2.6 2.6 0 1 0 9.8 10.4" />
      <path d="M8 3.2v1.2M8 11.6v1.2" />
    </>
  ),
  music: (
    <>
      <path d="M6 12.5V3.5l7.5-1.5v9" />
      <circle cx="4.2" cy="12.5" r="1.8" />
      <circle cx="11.7" cy="11" r="1.8" />
    </>
  ),
  status: <path d="M1 8.5h3l2-4.5 3 8 2-4h4" />,
  log: <path d="M2 4h12M2 8h12M2 12h8" />,
  settings: (
    <>
      <circle cx="8" cy="8" r="2.4" />
      <path d="M8 1.5v2.2M8 12.3v2.2M1.5 8h2.2M12.3 8h2.2M3.4 3.4l1.6 1.6M11 11l1.6 1.6M3.4 12.6L5 11M11 5l1.6-1.6" />
    </>
  ),
}

export function Icon({ name, size = 14 }: { name: PanelId | 'settings'; size?: number }) {
  return (
    <svg
      className="ic"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="square"
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  )
}

function Opt({ on, label, onPick }: { on: boolean; label: string; onPick: () => void }) {
  return (
    <button className={on ? 'opt on' : 'opt'} aria-pressed={on} onClick={onPick}>
      [{label}]
    </button>
  )
}

const WORDMARKS: { id: Wordmark; label: string }[] = [
  { id: 'full', label: 'Full' },
  { id: 'w', label: 'W' },
]

type Props = {
  look: Look
  onLook: (patch: Partial<Look>) => void
  onReset: () => void
  styleLabel: string
  onStyle: () => void
}

/**
 * O12: Control [+] at the header's far right. Its dropdown switches the Map's right panels and holds the
 * settings (theme, wordmark, timer, scanlines, glow); each change is saved at once. Esc or a click outside
 * closes it.
 */
export default function ControlMenu({ look, onLook, onReset, styleLabel, onStyle }: Props) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const all = anyPanel(look.panels)
  return (
    <div ref={box} style={{ display: 'flex' }}>
      <button className={open ? 'ctlbtn on' : 'ctlbtn'} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>Control</span>
        <span>{open ? '[-]' : '[+]'}</span>
      </button>
      {open ? (
        <div className="ctl" role="dialog" aria-label="Control panel">
          <div className="srow">
            <span className="k">Style</span>
            <Opt on label={styleLabel} onPick={() => { setOpen(false); onStyle() }} />
          </div>
          <div className="srow" style={{ alignItems: 'start' }}>
            <span className="k" style={{ paddingTop: 7 }}>
              Theme
            </span>
            <div className="ctl-themes">
              {THEMES.map((t) => (
                <Opt key={t.id} on={look.theme === t.id} label={t.label} onPick={() => onLook({ theme: t.id })} />
              ))}
            </div>
          </div>
          <div className="cm">
            <Icon name="stats" size={12} />
            <span>{'// panels on the right'}</span>
            <span style={{ flex: 1 }} />
            <button className="note" onClick={() => onLook({ panels: allPanels(!all) })}>
              {all ? 'hide all' : 'show all'}
            </button>
          </div>
          {PANELS.map((p) => (
            <button
              key={p.id}
              className={look.panels[p.id] ? 'crow on' : 'crow'}
              aria-pressed={look.panels[p.id]}
              onClick={() => onLook({ panels: { ...look.panels, [p.id]: !look.panels[p.id] } })}
            >
              <Icon name={p.id} />
              <span>{p.label}</span>
              <span>{look.panels[p.id] ? '[X]' : '[ ]'}</span>
            </button>
          ))}
          <div className="cm">
            <Icon name="settings" size={12} />
            <span>{'// settings'}</span>
          </div>
          <div className="srow">
            <span className="k">Wordmark</span>
            <div style={{ display: 'flex', gap: 10 }}>
              {WORDMARKS.map((w) => (
                <Opt key={w.id} on={look.wordmark === w.id} label={w.label} onPick={() => onLook({ wordmark: w.id })} />
              ))}
            </div>
          </div>
          <div className="srow">
            <span className="k">Timer</span>
            <Opt
              on={look.timerShown}
              label={look.timerShown ? 'Shown' : 'Hidden'}
              onPick={() => onLook({ timerShown: !look.timerShown })}
            />
          </div>
          <div className="srow">
            <span className="k">Scanlines</span>
            <Opt
              on={look.scanlines}
              label={look.scanlines ? 'On' : 'Off'}
              onPick={() => onLook({ scanlines: !look.scanlines })}
            />
          </div>
          <div className="srow">
            <span className="k">Glow</span>
            <Opt on={look.glow} label={look.glow ? 'On' : 'Off'} onPick={() => onLook({ glow: !look.glow })} />
          </div>
          <div className="srow">
            <span className="k">Zoom</span>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="opt"
                aria-label="Zoom out"
                disabled={look.zoom <= ZOOM.min}
                onClick={() => onLook({ zoom: zoomStep(look.zoom, -1) })}
              >
                [-]
              </button>
              <span>{look.zoom}%</span>
              <button
                className="opt"
                aria-label="Zoom in"
                disabled={look.zoom >= ZOOM.max}
                onClick={() => onLook({ zoom: zoomStep(look.zoom, 1) })}
              >
                [+]
              </button>
            </div>
          </div>
          <div className="note ctl-foot">
            <span>saved on this Mac</span>
            <button className="note" onClick={onReset}>
              reset
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

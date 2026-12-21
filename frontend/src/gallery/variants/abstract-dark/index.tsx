// Abstract, white on black: a framed instrument. A fixed frame keeps quiet metadata in its corners (the page,
// the focus timer and settings, the place and time, the last action); a tuner of the 8 screens sits at the top
// (click, number keys 1 to 8, or arrow keys on the tuner) and a command line at the bottom opens the switcher.
// Each screen centers one thing; secondary lists sit to the sides.

import '@fontsource/geist-mono/300.css'
import '@fontsource/geist-mono/400.css'
import '@fontsource/geist-mono/500.css'
import '@fontsource/geist/400.css'
import '@fontsource/geist/500.css'
import '@fontsource/libre-baskerville/400-italic.css'
import './abstract-dark.css'
import './abstract-dark-ur.css'

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { STYLES } from '../../../styles/styles'
import { useCustomize } from '../../customize'
import { FOCUS_S, SCREENS, isScreen, mmss, type NotesTabId, type Screen } from '../../demo'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { BUILD, PLACE, COORDS, USER } from './data'
import { Control } from './control'
import { Palette } from './palette'
import { inField } from './parts'
import { nowOf, screenForKey, stepScreen } from './helpers'
import { ScreenView } from './screens'
import { LocalProvider } from './store'

const DEFAULTS = { contrast: 'standard', size: 'standard', motion: 'on' }
const NOTE_TABS: NotesTabId[] = ['links', 'outline', 'both', 'recent', 'history', 'stats']
const LAST_KEY = 'waypoint-gallery-abstract-dark-screen'

export default function Variant(props: VariantProps) {
  return (
    <LocalProvider embed={props.embed}>
      <Shell {...props} />
    </LocalProvider>
  )
}

function Shell({ initialScreen, embed, useData, theme, style }: VariantProps) {
  const d = (useData ?? useDemo)(initialScreen)
  const custom = useCustomize('abstract-dark', DEFAULTS)
  const pop = usePopover()
  const [navOpen, setNavOpen] = useState(false)
  const { go, openSwitcher } = d
  const screen = d.state.screen
  const switcherOpen = d.state.switcherOpen
  const { look } = d.state
  const NOW = nowOf(d.state.data.now)
  const STATUS = d.state.data.status

  // The last page is remembered: a plain open lands on it, and every change saves it.
  useEffect(() => {
    if (embed || d.live) return
    try {
      const saved = window.localStorage.getItem(LAST_KEY)
      if (initialScreen === 'map' && isScreen(saved) && saved !== 'map') go(saved)
    } catch {
      /* storage can be off */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (embed || d.live) return
    try {
      window.localStorage.setItem(LAST_KEY, screen)
    } catch {
      /* storage can be off */
    }
  }, [embed, screen, d.live])

  // Number keys 1 to 8 pick a screen (1 to 6 pick the note tabs on Notes); "/" opens the command line. Off inside
  // gallery tiles, where several previews share one page. Esc leaves a text field.
  useEffect(() => {
    if (embed) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && inField(e.target) && !(e.target as HTMLElement).closest('.ad-switcher')) {
        ;(e.target as HTMLElement).blur()
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey || switcherOpen || pop.open || d.state.controlOpen) return
      if (inField(e.target)) return
      const n = Number(e.key)
      if (screen === 'notes' && Number.isInteger(n) && n >= 1 && n <= 6 && e.key.length === 1) {
        e.preventDefault()
        d.setNotesTab(NOTE_TABS[n - 1])
        return
      }
      const s = screenForKey(e.key)
      if (s) {
        e.preventDefault()
        go(s)
      } else if (e.key === '/') {
        e.preventDefault()
        openSwitcher()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [embed, switcherOpen, pop.open, go, openSwitcher, screen, d])

  const pageLabel = SCREENS.find((s) => s.id === screen)?.label ?? ''
  const zoom = look.zoom / 100
  const backendDown = STATUS.find((x) => x.name === 'Backend')?.ok === false
  const google = STATUS.find((x) => x.name === 'Google sync')

  return (
    <div
      className="v-abstract-dark"
      data-contrast={custom.values.contrast}
      data-size={custom.values.size}
      data-motion={custom.values.motion}
      data-theme={d.live ? 'mono' : look.theme}
      data-style-theme={theme}
      data-scan={look.scanlines ? 'on' : 'off'}
      data-glow={look.glow ? 'on' : 'off'}
      style={zoom === 1 ? undefined : { zoom, width: `${100 / zoom}%`, height: `${100 / zoom}%` }}
    >
      <span className="ad-corner tl" aria-hidden="true" />
      <span className="ad-corner tr" aria-hidden="true" />
      <span className="ad-corner bl" aria-hidden="true" />
      <span className="ad-corner br" aria-hidden="true" />

      <header className="ad-top">
        <div className="ad-place">
          <button
            type="button"
            className="ad-wordmark"
            onClick={() => d.setLook({ wordmark: look.wordmark === 'full' ? 'w' : 'full' })}
            aria-label={`Wordmark, showing ${look.wordmark === 'full' ? 'Full' : 'W'}. Switch it`}
          >
            {look.wordmark === 'full' ? 'Waypoint' : 'W'}
          </button>
          <h1 className="ad-page" aria-live="polite">
            {pageLabel}
          </h1>
          {!d.live && <p className="ad-meta ad-build">
            Build {BUILD}, {USER}
          </p>}
        </div>

        <Tuner screen={screen} go={go} />

        <div className="ad-utils">
          <button
            type="button"
            className="ad-btn ad-screens-btn"
            aria-expanded={navOpen}
            aria-controls="ad-mobnav"
            onClick={() => setNavOpen((o) => !o)}
          >
            Screens
          </button>
          {look.timerShown ? <FocusTimer d={d} /> : null}
          <Customize custom={custom} pop={pop} style={style} live={d.live} />
          <Control d={d} />
        </div>

        <nav id="ad-mobnav" className="ad-mobnav" aria-label="Screens" hidden={!navOpen}>
          {SCREENS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-current={s.id === screen ? 'page' : undefined}
              onClick={() => {
                go(s.id)
                setNavOpen(false)
              }}
            >
              <span>{s.label}</span>
              <span className="ad-station-key">{i + 1}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="ad-stage">
        <ScreenView key={screen} d={d} />
      </main>

      <footer className="ad-bottom">
        <div className="ad-coords">
          {!d.live && <><span>
            <b>{PLACE}</b>
          </span>
          <span className="ad-coords-geo">{COORDS}</span></>}
          <span>
            {NOW.dateShort}, {NOW.time}
          </span>
        </div>

        <Palette d={d} />

        <div className="ad-status">
          <span className="ad-meta">Last action</span>
          <span className="ad-status-text" role="status">
            {d.state.status ?? 'Nothing yet'}
          </span>
          <span className="ad-meta ad-sync">
            Google {google?.ok ? `synced ${google.detail}` : 'sync off'}
            {' · '}
            <span className={backendDown ? 'ad-warn' : undefined}>{backendDown ? 'Backend down' : 'Backend up'}</span>
          </span>
        </div>
      </footer>
    </div>
  )
}

// ---- the focus timer: Start, Pause or Resume, and Reset; it names the to do it runs for

function FocusTimer({ d }: { d: Demo }) {
  const f = d.view.focus
  const [held, setHeld] = useState<number | null>(null)
  const [skew, setSkew] = useState(0)
  const { toggleFocus } = d
  const left = held !== null ? held : f.running ? Math.max(0, d.state.focus.leftS - skew) : FOCUS_S

  useEffect(() => {
    if (f.running && left === 0) {
      toggleFocus()
      setSkew(0)
    }
  }, [f.running, left, toggleFocus])
  useEffect(() => {
    if (!f.running && held === null && skew !== 0) setSkew(0)
  }, [f.running, held, skew])

  const main = () => {
    if (f.running) {
      setHeld(left)
      toggleFocus()
    } else if (held !== null) {
      setSkew(FOCUS_S - held)
      setHeld(null)
      toggleFocus()
    } else {
      setSkew(0)
      toggleFocus()
    }
  }
  const reset = () => {
    setHeld(null)
    setSkew(0)
    if (f.running) toggleFocus()
  }
  const word = f.running ? 'Pause' : held !== null ? 'Resume' : 'Start'
  return (
    <div className="ad-focus-wrap">
      <button type="button" className="ad-focus" aria-pressed={f.running} onClick={main}>
        <span className="ad-focus-mark" aria-hidden="true" />
        <span>{mmss(left)}</span>
        <span className="ad-focus-word">{word}</span>
      </button>
      <button type="button" className="ad-btn ad-focus-reset" onClick={reset} disabled={!f.running && held === null}>
        Reset
      </button>
      {f.what ? <span className="ad-meta ad-focus-what">{f.what}</span> : null}
    </div>
  )
}

// ---- the tuner: the 8 screens on a scale, a needle under the current one

function Tuner({ screen, go }: { screen: Screen; go: (s: Screen) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const index = SCREENS.findIndex((s) => s.id === screen)

  const onKeyDown = (e: ReactKeyboardEvent) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!by) return
    e.preventDefault()
    const next = stepScreen(screen, by)
    go(next)
    refs.current[SCREENS.findIndex((s) => s.id === next)]?.focus()
  }

  return (
    <nav className="ad-tuner" aria-label="Screens" onKeyDown={onKeyDown}>
      <span className="ad-tuner-scale" aria-hidden="true" />
      <span className="ad-needle" aria-hidden="true" style={{ transform: `translateX(calc(${index} * var(--slot)))` }} />
      {SCREENS.map((s, i) => (
        <button
          key={s.id}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="button"
          className="ad-station"
          aria-current={s.id === screen ? 'page' : undefined}
          aria-keyshortcuts={String(i + 1)}
          title={`${s.label} (${i + 1})`}
          onClick={() => go(s.id)}
        >
          <span>{s.label}</span>
          <span className="ad-station-tick" aria-hidden="true" />
          <span className="ad-station-key" aria-hidden="true">
            {i + 1}
          </span>
        </button>
      ))}
    </nav>
  )
}

// ---- customize: contrast, text size, motion

type Custom = ReturnType<typeof useCustomize<typeof DEFAULTS>>
type Pop = ReturnType<typeof usePopover>

const CONTROLS: { key: keyof typeof DEFAULTS; label: string; options: [string, string][] }[] = [
  { key: 'contrast', label: 'Contrast', options: [['standard', 'Standard'], ['high', 'High']] },
  { key: 'size', label: 'Text size', options: [['standard', 'Standard'], ['large', 'Large']] },
  { key: 'motion', label: 'Motion', options: [['on', 'On'], ['off', 'Off']] },
]

function Customize({ custom, pop, style, live }: { custom: Custom; pop: Pop; style: VariantProps['style']; live: boolean }) {
  const theme = STYLES.find((s) => s.id === 'abstract')!.themes[0]
  return (
    <div className="ad-pop-wrap">
      <button {...pop.triggerProps} className="ad-icon-btn" aria-label="Customize">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M2 4h12M2 12h12" />
          <circle cx="5.5" cy="4" r="1.8" fill="#0e0e0d" />
          <circle cx="10.5" cy="12" r="1.8" fill="#0e0e0d" />
        </svg>
      </button>
      {pop.open ? (
        <div {...pop.panelProps} className="ad-pop">
          <div className="ad-pop-title">Customize</div>
          {style && <div className="ad-seg">
            <span className="ad-meta">Style</span>
            <button type="button" className="ad-btn" aria-label={`Style: ${style.label}`} onClick={style.next}>{style.label}</button>
          </div>}
          <div className="ad-seg">
            <span className="ad-meta">Theme</span>
            <button type="button" className="ad-btn" aria-label={`Theme: ${theme.label}`} disabled title="Abstract has one theme">{theme.label}</button>
          </div>
          {CONTROLS.map((c) => (
            <div key={c.key} className="ad-seg" role="group" aria-label={c.label}>
              <span className="ad-meta">{c.label}</span>
              <div className="ad-seg-opts">
                {c.options.map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={custom.values[c.key] === value} onClick={() => custom.set(c.key, value)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="ad-pop-foot">
            <span className="ad-meta">{custom.isDefault ? 'Defaults' : live ? 'Saved' : 'Saved in this browser'}</span>
            <button type="button" className="ad-btn" onClick={custom.reset}>
              Reset
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

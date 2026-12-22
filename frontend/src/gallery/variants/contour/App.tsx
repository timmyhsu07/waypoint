// Contour: Abstract's instrument frame around Topographic's land, drawn only as contour lines. The frame keeps
// quiet readings in its corners (the page, the focus timer and settings, the place and time, the last action),
// a tuner for the 8 screens across the top (click, keys 1 to 8, arrows on the tuner) and a command line at the
// bottom that opens the switcher. Two looks share every component: Abstract (off-white on black, no accent)
// and Orbital (the app's Orbital HUD theme). The look is fixed per gallery entry.

import { PageTools } from '../../../styles/pageTools'
import '@fontsource/geist-mono/300.css'
import '@fontsource/geist-mono/400.css'
import '@fontsource/geist-mono/500.css'
import '@fontsource/geist/400.css'
import '@fontsource/geist/500.css'
import '@fontsource/libre-baskerville/400-italic.css'
import '@fontsource/tektur/400.css'
import '@fontsource/tektur/500.css'
import '@fontsource/share-tech-mono/400.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import './contour.css'
import './contour-x.css'

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { STYLES, nextTheme } from '../../../styles/styles'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { screenForKey, stepScreen } from './helpers'
import { COORDS, PLACE, nowOf } from './now'
import { intervalFor } from './layout'
import type { Look } from './looks'
import { ScreenView, type Opts } from './screens'
import { useNarrow, useReducedMotion } from './hooks'
import { CommandLine } from './palette'
import { ControlPanel, FocusTimer, StatusLine } from './shell'
import { XProvider } from './xstate'
import type { PanelKey } from '../../demo'

/** Both entries share the keys; each look's popover shows four of them. Saved per entry. */
const DEFAULTS = {
  density: 'fine',
  labels: 'full',
  size: 'standard',
  motion: 'on',
  glow: 'on',
  scan: 'on',
}

export type Custom = ReturnType<typeof useCustomize<typeof DEFAULTS>>

export function ContourApp(props: VariantProps & { look: Look }) {
  // The data hook never changes during a mount.
  const d = (props.useData ?? useDemo)(props.initialScreen)
  return (
    <XProvider data={d.state.data} seeded={!props.useData}>
      <ContourFrame {...props} d={d} />
    </XProvider>
  )
}

const PAGE_KEY = 'contour-page'

function ContourFrame({ initialScreen, embed, look: entry, d, theme: styleTheme, onTheme, style }: VariantProps & { look: Look; d: Demo }) {
  const custom = useCustomize(entry === 'orbital' ? 'contour-orbital' : 'contour', DEFAULTS)
  // The style settings' theme (abstract or orbital) decides the look when given; otherwise the app's own theme does.
  const theme = styleTheme ? (styleTheme === 'orbital' ? 'orbital' : 'abstract') : d.state.look.theme
  const look: Look = theme === 'orbital' ? 'orbital' : 'abstract'
  const NOW = nowOf(d.state.data.now)
  const zoom = d.state.look.zoom / 100
  const pop = usePopover()
  const [navOpen, setNavOpen] = useState(false)
  const narrow = useNarrow()
  const reduced = useReducedMotion()
  const { go, openSwitcher } = d
  const screen = d.state.screen
  const switcherOpen = d.state.switcherOpen
  const v = custom.values

  // The orbital entry starts on the Orbital theme; the last page is remembered.
  useEffect(() => {
    if (entry === 'orbital' && !styleTheme) d.setLook({ theme: 'orbital' })
    if (!embed && !d.live) {
      const saved = window.localStorage.getItem(PAGE_KEY)
      if (saved && saved !== screen) {
        const s = SCREENS.find((x) => x.id === saved)
        if (s && initialScreen === 'map') go(s.id)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!embed && !d.live) window.localStorage.setItem(PAGE_KEY, screen)
  }, [embed, screen, d.live])

  // Esc leaves a text field.
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || switcherOpen) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) t.blur()
    }
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  }, [switcherOpen])

  // Number keys 1 to 8 pick a screen; "/" opens the command line. Off inside gallery tiles, where several
  // previews share one page.
  useEffect(() => {
    if (embed) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || switcherOpen || pop.open) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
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
  }, [embed, switcherOpen, pop.open, go, openSwitcher])

  const panels = new Set((Object.keys(d.state.panels) as PanelKey[]).filter((k) => d.state.panels[k]))
  const togglePanel = (id: string) => d.setPanel(id as PanelKey, !d.state.panels[id as PanelKey])

  const motion = v.motion === 'on' && !reduced && !embed
  const opts: Opts = {
    look,
    interval: intervalFor(v.density),
    labels: v.labels === 'names' ? 'names' : 'full',
    motion,
    narrow,
    embed,
    panels,
    togglePanel,
  }
  const pageLabel = SCREENS.find((s) => s.id === screen)?.label ?? ''

  return (
    <div
      className="v-contour"
      style={{ zoom, height: `${100 / zoom}%` }}
      data-theme={theme}
      data-look={look}
      data-size={v.size}
      data-motion={motion ? 'on' : 'off'}
      data-glow={d.state.look.glow && v.glow === 'on' && !reduced ? 'on' : 'off'}
      data-scan={d.state.look.scanlines && v.scan === 'on' && !reduced ? 'on' : 'off'}
    >
      <span className="ct-corner tl" aria-hidden="true" />
      <span className="ct-corner tr" aria-hidden="true" />
      <span className="ct-corner bl" aria-hidden="true" />
      <span className="ct-corner br" aria-hidden="true" />

      <header className="ct-top">
        <div className="ct-place">
          <button
            type="button"
            className="ct-wordmark"
            data-w={d.state.look.wordmark === 'w' || undefined}
            aria-pressed={d.state.look.wordmark === 'w'}
            aria-label={`Wordmark, ${d.state.look.wordmark === 'w' ? 'W' : 'Full'}. Switch`}
            onClick={() => d.setLook({ wordmark: d.state.look.wordmark === 'w' ? 'full' : 'w' })}
          >
            {d.state.look.wordmark === 'w' ? 'W' : 'Waypoint'}
          </button>
          {!d.live && <span className="ct-build ct-meta">Build 0.9 · tim.hsu@example.edu</span>}
          <h1 className="ct-page" aria-live="polite">
            {pageLabel}
          </h1>
        </div>

        <Tuner screen={screen} go={go} />

        <div className="ct-utils">
          <button type="button" className="ct-btn ct-screens-btn" aria-expanded={navOpen} aria-controls="ct-mobnav" onClick={() => setNavOpen((o) => !o)}>
            Screens
          </button>
          <FocusTimer d={d} />
          <ControlPanel d={d} styleTheme={styleTheme ? look : undefined} onTheme={onTheme} />
          <Customize custom={custom} pop={pop} look={look} style={style} theme={styleTheme ?? look}
            onTheme={onTheme ?? ((id) => d.setLook({ theme: id === 'orbital' ? 'orbital' : 'mono' }))} />
        </div>

        <nav id="ct-mobnav" className="ct-mobnav" aria-label="Screens" hidden={!navOpen}>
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
              <span className="ct-key">{i + 1}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="ct-stage" data-screen={screen}>
        <ScreenView key={screen} d={d} o={opts} />
      </main>

      <footer className="ct-bottom">
        <div className="ct-coords">
          {!d.live && <><span>
            <b>{PLACE}</b>
          </span>
          <span className="ct-coords-geo">{COORDS}</span></>}
          <span>
            {NOW.dateShort}, {NOW.time}
          </span>
        </div>

        <CommandLine d={d} />

        <StatusLine d={d} />
      </footer>

      <span className="ct-scan" aria-hidden="true" />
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
    <nav className="ct-tuner" aria-label="Screens" onKeyDown={onKeyDown}>
      <span className="ct-tuner-scale" aria-hidden="true" />
      <span className="ct-needle" aria-hidden="true" style={{ transform: `translateX(calc(${index} * var(--slot)))` }} />
      {SCREENS.map((s, i) => (
        <button
          key={s.id}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="button"
          className="ct-station"
          aria-current={s.id === screen ? 'page' : undefined}
          aria-keyshortcuts={String(i + 1)}
          title={`${s.label} (${i + 1})`}
          onClick={() => go(s.id)}
        >
          <span>{s.label}</span>
          <span className="ct-station-tick" aria-hidden="true" />
          <span className="ct-key" aria-hidden="true">
            {i + 1}
          </span>
        </button>
      ))}
    </nav>
  )
}

// ---- customize: four controls per look, with Reset

type Pop = ReturnType<typeof usePopover>
type Control = { key: keyof typeof DEFAULTS; label: string; options: [string, string][] }

const DENSITY: Control = { key: 'density', label: 'Contour lines', options: [['fine', 'Fine'], ['standard', 'Standard'], ['sparse', 'Sparse']] }
const SIZE: Control = { key: 'size', label: 'Text size', options: [['standard', 'Standard'], ['large', 'Large']] }
const CONTROLS: Record<Look, Control[]> = {
  abstract: [
    DENSITY,
    { key: 'labels', label: 'Map labels', options: [['full', 'Full'], ['names', 'Names only']] },
    SIZE,
    { key: 'motion', label: 'Motion', options: [['on', 'On'], ['off', 'Off']] },
  ],
  orbital: [
    DENSITY,
    SIZE,
    { key: 'glow', label: 'Glow', options: [['on', 'On'], ['off', 'Off']] },
    { key: 'scan', label: 'Scanlines', options: [['on', 'On'], ['off', 'Off']] },
  ],
}

type Rows = Pick<VariantProps, 'style'> & { theme: string; onTheme: (theme: string) => void }

function Customize({ custom, pop, look, style, theme, onTheme }: { custom: Custom; pop: Pop; look: Look } & Rows) {
  const design = STYLES.find((s) => s.label === style?.label) ?? STYLES.find((s) => s.id === 'contour')!
  const current = design.themes.find((t) => t.id === theme) ?? design.themes[0]
  const single = design.themes.length === 1
  return (
    <div className="ct-pop-wrap">
      <button {...pop.triggerProps} className="ct-icon-btn" aria-label="Customize">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2">
          <path d="M8 1.5c3.4 0 6 2.4 6 5.6 0 3.6-3 7.4-6 7.4s-6-3.8-6-7.4C2 3.9 4.6 1.5 8 1.5Z" />
          <path d="M8 4.6c1.8 0 3 1.1 3 2.6 0 1.8-1.4 3.6-3 3.6S5 9 5 7.2c0-1.5 1.2-2.6 3-2.6Z" />
          <circle cx="8" cy="7.4" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      </button>
      {pop.open ? (
        <div {...pop.panelProps} className="ct-pop">
          <div className="ct-pop-title">Customize</div>
          {style && (
            <div className="ct-seg">
              <span className="ct-meta">Style</span>
              <button type="button" className="ct-btn" aria-label={`Style: ${style.label}`} onClick={style.next}>{style.label}</button>
            </div>
          )}
          <div className="ct-seg">
            <span className="ct-meta">Theme</span>
            <button type="button" className="ct-btn" aria-label={`Theme: ${current.label}`} disabled={single}
              title={single ? `${design.label} has one theme` : undefined}
              onClick={() => onTheme(nextTheme(design.id, current.id))}>{current.label}</button>
          </div>
          <PageTools className="ct-btn" />
          {CONTROLS[look].map((c) => (
            <div key={c.key} className="ct-seg" role="group" aria-label={c.label}>
              <span className="ct-meta">{c.label}</span>
              <div className="ct-seg-opts">
                {c.options.map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={custom.values[c.key] === value} onClick={() => custom.set(c.key, value)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="ct-pop-note ct-meta">
            {look === 'orbital' ? 'Glow and scanlines stay off when the system asks for reduced motion.' : 'Map labels: Names only hides window rows on the Map.'}
          </p>
          <div className="ct-pop-foot">
            <span className="ct-meta">{custom.isDefault ? 'Defaults' : 'Saved'}</span>
            <button type="button" className="ct-btn" onClick={custom.reset}>
              Reset
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

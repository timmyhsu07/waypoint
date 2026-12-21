// Contour: Abstract's instrument frame around Topographic's land, drawn only as contour lines. The frame keeps
// quiet readings in its corners (the page, the focus timer and settings, the place and time, the last action),
// a tuner for the 8 screens across the top (click, keys 1 to 8, arrows on the tuner) and a command line at the
// bottom that opens the switcher. Two looks share every component: Abstract (off-white on black, no accent)
// and Orbital (the app's Orbital HUD theme). The look is fixed per gallery entry.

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

import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { NOW } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { PANEL_ORDER, screenForKey, stepScreen } from './helpers'
import { intervalFor } from './layout'
import type { Look } from './looks'
import { ScreenView, type Opts } from './screens'
import { useNarrow, useReducedMotion } from './hooks'

/** Both entries share the keys; each look's popover shows four of them. Saved per entry. */
const DEFAULTS = {
  density: 'fine',
  labels: 'full',
  size: 'standard',
  motion: 'on',
  glow: 'on',
  scan: 'on',
  panels: 'tokens,playing,status,log',
}

export type Custom = ReturnType<typeof useCustomize<typeof DEFAULTS>>

export function ContourApp({ initialScreen, embed, look }: VariantProps & { look: Look }) {
  const d = useDemo(initialScreen)
  const custom = useCustomize(look === 'orbital' ? 'contour-orbital' : 'contour', DEFAULTS)
  const pop = usePopover()
  const [navOpen, setNavOpen] = useState(false)
  const narrow = useNarrow()
  const reduced = useReducedMotion()
  const { go, openSwitcher } = d
  const screen = d.state.screen
  const switcherOpen = d.state.switcherOpen
  const v = custom.values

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

  const panels = new Set(v.panels.split(',').filter(Boolean))
  const { set } = custom
  const togglePanel = useCallback(
    (id: string) => {
      const now = new Set(v.panels.split(',').filter(Boolean))
      if (now.has(id)) now.delete(id)
      else now.add(id)
      set('panels', PANEL_ORDER.filter((p) => now.has(p)).join(','))
    },
    [v.panels, set],
  )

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
      data-look={look}
      data-size={v.size}
      data-motion={motion ? 'on' : 'off'}
      data-glow={look === 'orbital' && v.glow === 'on' && !reduced ? 'on' : 'off'}
      data-scan={look === 'orbital' && v.scan === 'on' && !reduced ? 'on' : 'off'}
    >
      <span className="ct-corner tl" aria-hidden="true" />
      <span className="ct-corner tr" aria-hidden="true" />
      <span className="ct-corner bl" aria-hidden="true" />
      <span className="ct-corner br" aria-hidden="true" />

      <header className="ct-top">
        <div className="ct-place">
          <button type="button" className="ct-wordmark" onClick={() => go('map')} aria-label="Waypoint, open the Map">
            Waypoint
          </button>
          <h1 className="ct-page" aria-live="polite">
            {pageLabel}
          </h1>
        </div>

        <Tuner screen={screen} go={go} />

        <div className="ct-utils">
          <button type="button" className="ct-btn ct-screens-btn" aria-expanded={navOpen} aria-controls="ct-mobnav" onClick={() => setNavOpen((o) => !o)}>
            Screens
          </button>
          <FocusButton d={d} />
          <Customize custom={custom} pop={pop} look={look} />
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
          <span>
            <b>{NOW.place}</b>
          </span>
          <span className="ct-coords-geo">{NOW.coords}</span>
          <span>
            {NOW.dateShort}, {NOW.time}
          </span>
        </div>

        <CommandLine d={d} />

        <div className="ct-status">
          <span className="ct-meta">Last action</span>
          <span className="ct-status-text" role="status">
            {d.state.status ?? 'Nothing yet'}
          </span>
        </div>
      </footer>

      <span className="ct-scan" aria-hidden="true" />
    </div>
  )
}


// ---- the focus timer: start or stop; when started from a to do, it names it

function FocusButton({ d }: { d: Demo }) {
  const f = d.view.focus
  return (
    <div className="ct-focus-wrap">
      <button type="button" className="ct-focus" aria-pressed={f.running} onClick={d.toggleFocus}>
        <span className="ct-focus-mark" aria-hidden="true" />
        {f.running ? (
          <>
            <span className="ct-num">{f.left}</span>
            <span className="ct-focus-word">Stop</span>
          </>
        ) : (
          <span>
            <span className="ct-focus-word">Start focus </span>
            <span className="ct-num">25:00</span>
          </span>
        )}
      </button>
      {f.running && f.what ? <span className="ct-focus-what">On {f.what}</span> : null}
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

// ---- the command line: closed, a prompt at the bottom; open, the switcher rises from it

function CommandLine({ d }: { d: Demo }) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const wasOpen = useRef(false)
  const open = d.state.switcherOpen

  useEffect(() => {
    if (open) inputRef.current?.focus()
    else if (wasOpen.current) triggerRef.current?.focus()
    wasOpen.current = open
  }, [open])

  // Keep the selected row in view as the arrows move it.
  const active = d.view.switcherRows.find((r) => r.active)
  useEffect(() => {
    if (!open || !active) return
    document.getElementById(`ct-sw-${active.index}`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const rows = d.view.switcherRows

  return (
    <>
      <button ref={triggerRef} type="button" className="ct-cmd" aria-haspopup="dialog" aria-expanded={open} onClick={d.openSwitcher}>
        <span className="ct-cmd-prompt" aria-hidden="true">
          &gt;
        </span>
        <span className="ct-cmd-text">Search, jump or add a to do</span>
        <kbd>Ctrl K</kbd>
      </button>

      {open ? (
        <>
          <div className="ct-catch" aria-hidden="true" onPointerDown={d.closeSwitcher} />
          <div className="ct-switcher" role="dialog" aria-modal="true" aria-label="Search">
            <div className="ct-sw-head">
              <span>Search</span>
              <span className="ct-meta">
                {d.view.switcherAdd ? 'No match' : `${rows.length} ${rows.length === 1 ? 'result' : 'results'}`}
              </span>
            </div>
            <ul className="ct-sw-list" id="ct-sw-list" role="listbox" aria-label="Results">
              {rows.map((r) => (
                <li key={`${r.group}-${r.label}`} role="presentation">
                  {r.head ? (
                    <div className="ct-sw-group" role="presentation">
                      {r.group}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    id={`ct-sw-${r.index}`}
                    role="option"
                    aria-selected={r.active}
                    className="ct-sw-row"
                    tabIndex={-1}
                    onClick={() => d.runRow(r.index)}
                  >
                    <span className="ct-sw-mark" aria-hidden="true" />
                    <span className="ct-sw-label">{r.label}</span>
                    <span className="ct-sw-meta">{r.meta}</span>
                  </button>
                </li>
              ))}
              {d.view.switcherAdd ? (
                <li role="presentation">
                  <button type="button" id="ct-sw-add" role="option" aria-selected="true" className="ct-sw-row" tabIndex={-1} onClick={() => d.runRow(0)}>
                    <span className="ct-sw-mark" aria-hidden="true" />
                    <span className="ct-sw-label">Add a to do: {d.view.switcherAdd}</span>
                    <span className="ct-sw-meta">Enter</span>
                  </button>
                </li>
              ) : null}
            </ul>
            <label className="ct-sw-input">
              <span aria-hidden="true">&gt;</span>
              <span className="ct-sr">Search</span>
              <input
                ref={inputRef}
                value={d.state.query}
                onChange={(e) => d.setQuery(e.target.value)}
                placeholder="Type to filter, Enter to run"
                role="combobox"
                aria-expanded="true"
                aria-controls="ct-sw-list"
                aria-activedescendant={d.view.switcherAdd ? 'ct-sw-add' : active ? `ct-sw-${active.index}` : undefined}
                autoComplete="off"
                spellCheck={false}
              />
              <kbd>Esc</kbd>
            </label>
            <div className="ct-sw-keys ct-meta" aria-hidden="true">
              <span>Up and down to move</span>
              <span>Enter to run</span>
              <span>Esc to close</span>
            </div>
          </div>
        </>
      ) : null}
    </>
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

function Customize({ custom, pop, look }: { custom: Custom; pop: Pop; look: Look }) {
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
            <span className="ct-meta">{custom.isDefault ? 'Defaults' : 'Saved in this browser'}</span>
            <button type="button" className="ct-btn" onClick={custom.reset}>
              Reset
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

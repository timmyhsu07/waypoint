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

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { NOW } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { screenForKey, stepScreen } from './helpers'
import { ScreenView } from './screens'

const DEFAULTS = { contrast: 'standard', size: 'standard', motion: 'on' }

export default function Variant({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const custom = useCustomize('abstract-dark', DEFAULTS)
  const pop = usePopover()
  const [navOpen, setNavOpen] = useState(false)
  const { go, openSwitcher } = d
  const screen = d.state.screen
  const switcherOpen = d.state.switcherOpen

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

  const pageLabel = SCREENS.find((s) => s.id === screen)?.label ?? ''

  return (
    <div
      className="v-abstract-dark"
      data-contrast={custom.values.contrast}
      data-size={custom.values.size}
      data-motion={custom.values.motion}
    >
      <span className="ad-corner tl" aria-hidden="true" />
      <span className="ad-corner tr" aria-hidden="true" />
      <span className="ad-corner bl" aria-hidden="true" />
      <span className="ad-corner br" aria-hidden="true" />

      <header className="ad-top">
        <div className="ad-place">
          <button type="button" className="ad-wordmark" onClick={() => go('map')} aria-label="Waypoint, open the Map">
            Waypoint
          </button>
          <h1 className="ad-page" aria-live="polite">
            {pageLabel}
          </h1>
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
          <button type="button" className="ad-focus" aria-pressed={d.view.focus.running} onClick={d.toggleFocus}>
            <span className="ad-focus-mark" aria-hidden="true" />
            {d.view.focus.running ? (
              <>
                <span>{d.view.focus.left}</span>
                <span className="ad-focus-word">Stop</span>
              </>
            ) : (
              <span>
                <span className="ad-focus-word">Start focus </span>25:00
              </span>
            )}
          </button>
          <Customize custom={custom} pop={pop} />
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
          <span>
            <b>{NOW.place}</b>
          </span>
          <span className="ad-coords-geo">{NOW.coords}</span>
          <span>
            {NOW.dateShort}, {NOW.time}
          </span>
        </div>

        <CommandLine d={d} />

        <div className="ad-status">
          <span className="ad-meta">Last action</span>
          <span className="ad-status-text" role="status">
            {d.state.status ?? 'Nothing yet'}
          </span>
        </div>
      </footer>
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

  const rows = d.view.switcherRows
  const active = rows.find((r) => r.active)

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="ad-cmd"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={d.openSwitcher}
      >
        <span className="ad-cmd-prompt" aria-hidden="true">
          &gt;
        </span>
        <span className="ad-cmd-text">Search, jump or add a to do</span>
        <kbd>Ctrl K</kbd>
      </button>

      {open ? (
        <>
          <div className="ad-catch" aria-hidden="true" onPointerDown={d.closeSwitcher} />
          <div className="ad-switcher" role="dialog" aria-modal="true" aria-label="Search">
            <ul className="ad-sw-list" id="ad-sw-list" role="listbox" aria-label="Results">
              {rows.map((r) => (
                <li key={`${r.group}-${r.label}`} role="presentation">
                  {r.head ? (
                    <div className="ad-sw-head" role="presentation">
                      {r.group}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    id={`ad-sw-${r.index}`}
                    role="option"
                    aria-selected={r.active}
                    className="ad-sw-row"
                    tabIndex={-1}
                    onClick={() => d.runRow(r.index)}
                  >
                    <span className="ad-sw-label">{r.label}</span>
                    <span className="ad-sw-meta">{r.meta}</span>
                  </button>
                </li>
              ))}
              {d.view.switcherAdd ? (
                <li role="presentation">
                  <div className="ad-sw-head" role="presentation">
                    No match
                  </div>
                  <button
                    type="button"
                    id="ad-sw-add"
                    role="option"
                    aria-selected="true"
                    className="ad-sw-row"
                    tabIndex={-1}
                    onClick={() => d.runRow(0)}
                  >
                    <span className="ad-sw-label">Add a to do: {d.view.switcherAdd}</span>
                    <span className="ad-sw-meta">Enter</span>
                  </button>
                </li>
              ) : null}
            </ul>
            <label className="ad-sw-input">
              <span aria-hidden="true">&gt;</span>
              <span className="ad-sr">Search</span>
              <input
                ref={inputRef}
                value={d.state.query}
                onChange={(e) => d.setQuery(e.target.value)}
                placeholder="Type to filter, Enter to run"
                role="combobox"
                aria-expanded="true"
                aria-controls="ad-sw-list"
                aria-activedescendant={d.view.switcherAdd ? 'ad-sw-add' : active ? `ad-sw-${active.index}` : undefined}
                autoComplete="off"
                spellCheck={false}
              />
              <kbd>Esc</kbd>
            </label>
          </div>
        </>
      ) : null}
    </>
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

function Customize({ custom, pop }: { custom: Custom; pop: Pop }) {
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
            <span className="ad-meta">{custom.isDefault ? 'Defaults' : 'Saved in this browser'}</span>
            <button type="button" className="ad-btn" onClick={custom.reset}>
              Reset
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

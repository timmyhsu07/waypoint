// Abstract, black on white: an editorial reading layout. Text navigation at the top, a type-led head per
// screen, a main column with a narrow aside, coordinates in the colophon. One "Today", never a copy of it:
// a screen change swaps the page in one commit (the old page is gone before the new one fades in).

import '@fontsource/source-code-pro/300.css'
import '@fontsource/source-code-pro/400.css'
import '@fontsource/source-code-pro/500.css'
import '@fontsource/source-code-pro/600.css'
import '@fontsource/libre-baskerville/400.css'
import '@fontsource/libre-baskerville/400-italic.css'
import './style.css'
import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS } from '../../demo'
import { NOW } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { ScreenView } from './screens'

const DEFAULTS = { density: 'comfortable', contrast: 'standard', display: 'light', motion: 'on' }
type Key = keyof typeof DEFAULTS
type Custom = ReturnType<typeof useCustomize<typeof DEFAULTS>>

const CONTROLS: { key: Key; label: string; options: [string, string][] }[] = [
  { key: 'density', label: 'Density', options: [['comfortable', 'Comfortable'], ['compact', 'Compact']] },
  { key: 'contrast', label: 'Contrast', options: [['standard', 'Standard'], ['high', 'High']] },
  { key: 'display', label: 'Display type', options: [['light', 'Light'], ['regular', 'Regular']] },
  { key: 'motion', label: 'Motion', options: [['on', 'On'], ['off', 'Off']] },
]

function Customize({ c }: { c: Custom }) {
  const p = usePopover()
  const id = useId()
  return (
    <div className="al-custom">
      <button {...p.triggerProps} className="al-tool">
        Customize
      </button>
      {p.open && (
        <div {...p.panelProps} className="al-pop">
          {CONTROLS.map((o) => (
            <div key={o.key} className="al-pop-row" role="group" aria-labelledby={`${id}-${o.key}`}>
              <span id={`${id}-${o.key}`} className="al-ink2">
                {o.label}
              </span>
              <span className="al-seg">
                {o.options.map(([v, label]) => (
                  <button key={v} type="button" aria-pressed={c.values[o.key] === v} onClick={() => c.set(o.key, v)}>
                    {label}
                  </button>
                ))}
              </span>
            </div>
          ))}
          <div className="al-pop-foot">
            <button type="button" className="al-link" onClick={c.reset} disabled={c.isDefault}>
              Reset
            </button>
            <span className="al-ink3">{c.isDefault ? 'Defaults' : 'Saved in this browser'}</span>
          </div>
        </div>
      )}
    </div>
  )
}

function Switcher({ d }: { d: Demo }) {
  const rows = d.view.switcherRows
  const add = d.view.switcherAdd
  const active = rows.find((r) => r.active)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  useEffect(() => {
    const el = input.current
    if (!el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }, [])
  return (
    <div className="al-switch" role="dialog" aria-modal="true" aria-labelledby={`${id}-h`}>
      <div className="al-switch-in">
        <div className="al-switch-bar">
          <h2 id={`${id}-h`} className="al-h2">
            Search
          </h2>
          <button type="button" className="al-tool" onClick={d.closeSwitcher}>
            Close <span className="al-ink3">Esc</span>
          </button>
        </div>
        <input
          ref={input}
          className="al-input al-switch-q"
          value={d.state.query}
          onChange={(e) => d.setQuery(e.target.value)}
          placeholder="Workspaces, windows, tabs, to dos, mail, commands"
          aria-label="Search"
          aria-describedby={`${id}-live`}
          autoComplete="off"
        />
        <p id={`${id}-live`} className="al-sr" aria-live="polite">
          {active ? `${active.label}, ${active.group}` : add ? `Add a to do: ${add}` : ''}
        </p>
        {rows.length > 0 ? (
          <ul className="al-switch-list">
            {rows.map((r) => (
              <Fragment key={r.index}>
                {r.head && <li className="al-switch-g">{r.group}</li>}
                <li>
                  <button type="button" className="al-switch-row" data-active={r.active} onClick={() => d.runRow(r.index)}>
                    <span className="al-switch-mark" aria-hidden="true">
                      {r.active ? '→' : ''}
                    </span>
                    <span className="al-switch-l">{r.label}</span>
                    <span className="al-ink2">{r.meta}</span>
                  </button>
                </li>
              </Fragment>
            ))}
          </ul>
        ) : add ? (
          <button type="button" className="al-switch-row al-switch-add" data-active="true" onClick={() => d.runRow(0)}>
            <span className="al-switch-mark" aria-hidden="true">
              →
            </span>
            <span className="al-switch-l">Add a to do: {add}</span>
            <span className="al-ink2">Enter</span>
          </button>
        ) : null}
        <p className="al-hint">Up and down arrows to move, Enter to open, Esc to close.</p>
      </div>
    </div>
  )
}

export default function Variant({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize('abstract-light', DEFAULTS)
  const [menu, setMenu] = useState(false)
  const scroll = useRef<HTMLDivElement>(null)
  const lastFocus = useRef<HTMLElement | null>(null)
  const navId = useId()
  const screen = d.state.screen
  const open = d.state.switcherOpen
  const focus = d.view.focus
  const last = d.state.log[0]

  useEffect(() => {
    scroll.current?.scrollTo({ top: 0 })
  }, [screen])

  useEffect(() => {
    if (open) lastFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    else if (lastFocus.current?.isConnected) lastFocus.current.focus()
  }, [open])

  const go = (s: Demo['state']['screen']) => {
    d.go(s)
    setMenu(false)
  }

  return (
    <div
      className="v-abstract-light"
      data-density={c.values.density}
      data-contrast={c.values.contrast}
      data-display={c.values.display}
      data-motion={embed ? 'off' : c.values.motion}
    >
      <header className="al-top" inert={open}>
        <button type="button" className="al-brand" onClick={() => go('map')}>
          Waypoint
        </button>
        <button type="button" className="al-tool al-menu" aria-expanded={menu} aria-controls={navId} onClick={() => setMenu((m) => !m)}>
          {menu ? 'Close menu' : 'Menu'}
        </button>
        <nav id={navId} className="al-nav" data-open={menu} aria-label="Screens">
          <ul>
            {SCREENS.map((s) => (
              <li key={s.id}>
                <button type="button" aria-current={screen === s.id ? 'page' : undefined} onClick={() => go(s.id)}>
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="al-tools">
          <button type="button" className="al-tool" onClick={d.openSwitcher} aria-keyshortcuts="Control+K Meta+K">
            Search <span className="al-ink3">⌘K</span>
          </button>
          <button type="button" className="al-tool" onClick={d.toggleFocus} aria-pressed={focus.running}>
            {focus.running ? (
              <>
                Focus <span className="al-num">{focus.left}</span> <span className="al-ink3">Stop</span>
              </>
            ) : (
              'Start focus'
            )}
          </button>
          <Customize c={c} />
        </div>
      </header>
      <div className="al-scroll" ref={scroll} inert={open}>
        <main key={screen} className="al-page">
          <ScreenView d={d} />
        </main>
      </div>
      <footer className="al-foot" inert={open}>
        <span className="al-coords">
          {NOW.place}, {NOW.coords}
        </span>
        <span className="al-status" role="status">
          {d.state.status ?? `${last.verb} ${last.what}, ${last.time}`}
        </span>
        <span>
          {NOW.dateShort}, {NOW.time}
        </span>
      </footer>
      {open && <Switcher d={d} />}
    </div>
  )
}

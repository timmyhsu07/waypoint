// Phosphor terminal: Waypoint as a 1986 workstation screen. A wireframe city is the map, dotted leaders carry the
// readings, folders and a command line run along the bottom of every page.

import '@fontsource/inter-tight/400.css'
import '@fontsource/inter-tight/500.css'
import '@fontsource/inter-tight/600.css'
import '@fontsource/inter-tight/800.css'
import '@fontsource/inter-tight/800-italic.css'
import '@fontsource/share-tech-mono/400.css'
import './phosphor.css'
import './theme.css'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import CommandLine from './CommandLine'
import { liveGb } from './levels'
import { MapPage, NotesPage, TodayPage } from './pages'
import { Icon, Square } from './parts'
import { DEFAULTS, THEMES, type Settings } from './settings'

type Custom = ReturnType<typeof useCustomize<Settings>>
const PAGES = ['map', 'today', 'notes'] as const
const DRAWN: Screen[] = [...PAGES]
const labelOf = (id: Screen) => SCREENS.find((s) => s.id === id)?.label ?? id

/** A scheme in small: a building asleep, one live, one selected, and the pointer at now. */
function Swatch({ id }: { id: string }) {
  return (
    <span className="pt-swatch" data-theme={id} aria-hidden>
      <svg viewBox="0 0 84 40">
        <path className="pt-sw-off" d="M10 34V18H26V34Z" />
        <path className="pt-sw-live" d="M32 34V12H48V34Z" />
        <path className="pt-sw-lit" d="M35 16H45M35 20H45M35 24H45M35 28H45" />
        <path className="pt-sw-on" d="M54 34V6H74V34Z" />
        <path className="pt-sw-lit" d="M57 10H71M57 14H71M57 18H71M57 22H71M57 26H71M57 30H71" />
        <path className="pt-sw-now" d="M4 36H80V38H4Z" />
      </svg>
    </span>
  )
}

function Control({ c }: { c: Custom }) {
  const pop = usePopover()
  const v = c.values
  const next = VARIANTS[(VARIANTS.findIndex((x) => x.meta.id === 'phosphor-terminal') + 1) % VARIANTS.length].meta
  const flips: { key: 'texture' | 'glow' | 'todosOnMap'; label: string }[] = [
    { key: 'texture', label: 'Dot texture' },
    { key: 'glow', label: 'Glow' },
    { key: 'todosOnMap', label: 'To dos on the map' },
  ]
  return (
    <div className="pt-control">
      <button {...pop.triggerProps} className="pt-nav-btn" aria-label="Customize">
        <Icon name="tune" />
        <span>Customize</span>
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="pt-pop">
          <div>
            <span>Style</span>
            <a className="pt-btn" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="pt-pop-themes">
            <span>Theme</span>
            <div className="pt-schemes" role="group" aria-label="Theme">
              {THEMES.map((t) => (
                <button key={t.id} type="button" className="pt-scheme" aria-pressed={v.theme === t.id} onClick={() => c.set('theme', t.id)}>
                  <Swatch id={t.id} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          {flips.map((f) => (
            <div key={f.key}>
              <span>{f.label}</span>
              <button type="button" role="switch" aria-checked={v[f.key]} aria-label={f.label} className="pt-btn" onClick={() => c.set(f.key, !v[f.key])}>
                {v[f.key] ? 'On' : 'Off'}
              </button>
            </div>
          ))}
          <div className="pt-pop-end">
            <button type="button" className="pt-btn" disabled={c.isDefault} onClick={c.reset}>
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Switcher({ d }: { d: Demo }) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null
    input.current?.focus()
    return () => from?.focus?.()
  }, [])
  return (
    <div className="pt-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="pt-switcher" role="dialog" aria-label="Search">
        <input ref={input} aria-label="Search workspaces, windows, to dos and commands" value={d.state.query} onChange={(e) => d.setQuery(e.target.value)} />
        <ul role="listbox" aria-label="Results">
          {d.view.switcherRows.map((r) => (
            <li key={r.index} role="presentation">
              {r.head && <h3>{r.group}</h3>}
              <button type="button" role="option" aria-selected={r.active} onClick={() => d.runRow(r.index)}>
                <span>{r.label}</span>
                <i aria-hidden />
                <span>{r.meta}</span>
              </button>
            </li>
          ))}
          {d.view.switcherAdd && (
            <li role="presentation">
              <button type="button" role="option" aria-selected onClick={() => d.runRow(0)}>
                <span>Add to do: {d.view.switcherAdd}</span>
              </button>
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}

type FolderItem = { id: string; name: string; dots: boolean[]; fill: number; box: string; on: boolean; aria: string; pick: () => void }

function Folder({ f }: { f: FolderItem }) {
  return (
    <button type="button" className="pt-folder" data-ws={f.id} aria-pressed={f.on} aria-label={f.aria} onClick={f.pick}>
      <svg viewBox="0 0 132 74" aria-hidden>
        <defs>
          <clipPath id={`pt-f-${f.id}`}>
            <rect x="0" y={73 - f.fill * 60} width="132" height="80" />
          </clipPath>
        </defs>
        <path className="pt-folder-line" d="M1 73V7L6 1H46L55 13H131V73Z" />
        <path
          className="pt-folder-fill"
          clipPath={`url(#pt-f-${f.id})`}
          d={Array.from({ length: 20 }, (_, i) => `M${6 + i * 6.4} 68V18`).join('')}
        />
      </svg>
      <span className="pt-folder-row">
        <b>{f.name}</b>
        <span className="pt-dots" aria-hidden>
          {f.dots.map((on, i) => (
            <i key={i} data-on={on || undefined} />
          ))}
        </span>
      </span>
      <span className="pt-folder-tag">
        <span>{f.box}</span>
      </span>
    </button>
  )
}

function folders(d: Demo, only: string | null, setOnly: (id: string | null) => void): FolderItem[] {
  const { view: v, state: s } = d
  if (s.screen === 'notes') {
    const names = [...new Set(v.notes.map((n) => n.folder))]
    return names.map((name) => {
      const pages = v.notes.filter((n) => n.folder === name)
      return {
        id: name.replace(/\W/g, ''),
        name,
        dots: pages.map((p) => p.id === v.note.id),
        fill: 0,
        box: pages.length === 1 ? '1 page' : `${pages.length} pages`,
        on: v.note.folder === name,
        aria: `Open folder ${name}, ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`,
        pick: () => v.note.folder !== name && d.selectNote(pages[0].id),
      }
    })
  }
  return v.workspaces.map((w, i) => {
    const open = w.todos.filter((t) => !t.done).length
    const today = s.screen === 'today'
    const box = open === 0 ? 'No to dos' : open === 1 ? '1 to do' : `${open} to dos`
    return {
      id: w.id,
      name: w.name,
      dots: w.windows.map((x) => x.mode === 'live'),
      fill: Math.min(1, liveGb(w.windows) / v.memBudgetGb),
      box,
      on: today ? only === w.id : s.wsIndex === i,
      aria: `${today ? 'Show to dos for' : 'Select'} ${w.name}: ${w.live} of ${w.windows.length} windows live, ${box}`,
      pick: () => (today ? setOnly(only === w.id ? null : w.id) : d.selectWorkspace(i)),
    }
  })
}

function Squares({ d }: { d: Demo }) {
  const { view: v, state: s } = d
  if (s.screen === 'notes')
    return (
      <>
        <Square icon="code" label="Source" pressed={s.noteMode === 'edit'} onClick={() => d.setNoteMode('edit')} />
        <Square icon="eye" label="Preview" pressed={s.noteMode === 'preview'} onClick={() => d.setNoteMode('preview')} />
      </>
    )
  if (s.screen === 'today')
    return (
      <>
        <Square
          icon={v.focus.running ? 'stop' : 'play'}
          label={v.focus.running ? v.focus.left : 'Focus'}
          name={v.focus.running ? `Stop focus, ${v.focus.left} left` : 'Start focus, 25 minutes'}
          onClick={d.toggleFocus}
        />
        <Square
          icon={v.practice.running ? 'stop' : 'play'}
          label={v.practice.running ? v.practice.elapsed : 'Practice'}
          name={v.practice.running ? `Stop practice, ${v.practice.elapsed}` : 'Start practice timer'}
          onClick={v.practice.running ? d.practiceStop : d.practiceStart}
        />
      </>
    )
  const w = v.workspace
  return (
    <>
      <Square icon="close" label="Sleep all" name={`Sleep all in ${w.name}`} disabled={w.live === 0} onClick={d.park} />
      <Square icon="arrow" label="Wake all" name={`Wake all in ${w.name}`} disabled={w.live === w.windows.length} onClick={d.openAll} />
    </>
  )
}

export default function PhosphorTerminal({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize('phosphor-terminal', DEFAULTS)
  const [only, setOnly] = useState<string | null>(null)
  const { view: v, state: s } = d
  const screen = s.screen
  const { go } = d

  // Search opens a workspace on its own page in the app; here the Map's district panel is that page.
  useEffect(() => {
    if (screen === 'workspaces') go('map')
  }, [screen, go])

  const { set } = c
  // A saved name that is no longer a scheme falls back to the default.
  const theme = THEMES.some((t) => t.id === c.values.theme) ? c.values.theme : DEFAULTS.theme
  const setTheme = useCallback((id: string) => set('theme', id), [set])

  return (
    <div
      className="pt-root"
      data-theme={theme}
      data-texture={c.values.texture || undefined}
      data-glow={c.values.glow || undefined}
      data-embed={embed || undefined}
      data-screen={screen}
    >
      <header className="pt-top">
        <div className="pt-title">
          <span>Waypoint</span>
          <span>{v.now.dateLong}</span>
        </div>
        {v.focus.running && screen !== 'today' && (
          <button type="button" className="pt-btn pt-focus" onClick={d.toggleFocus}>
            Stop focus <span className="pt-mono">{v.focus.left}</span>
          </button>
        )}
        <nav className="pt-nav" aria-label="Pages">
          {PAGES.map((p) => (
            <button key={p} type="button" className="pt-nav-btn" aria-current={screen === p ? 'page' : undefined} onClick={() => d.go(p)}>
              <Icon name={p} />
              <span>{labelOf(p)}</span>
            </button>
          ))}
        </nav>
        <button type="button" className="pt-nav-btn" aria-label="Search, Command K" onClick={d.openSwitcher}>
          <Icon name="search" />
          <span>Search</span>
        </button>
        <Control c={c} />
      </header>

      <main className="pt-main">
        {screen === 'map' && <MapPage d={d} showTodos={c.values.todosOnMap} />}
        {screen === 'today' && <TodayPage d={d} only={only} />}
        {screen === 'notes' && <NotesPage d={d} />}
        {!DRAWN.includes(screen) && screen !== 'workspaces' && (
          <div className="pt-notin">
            <h1>{labelOf(screen)} is not in this draft</h1>
            <button type="button" className="pt-btn" onClick={() => d.go('map')}>
              Back to Map
            </button>
          </div>
        )}
      </main>

      <div className="pt-rule" aria-hidden />
      <div className="pt-deck">
        <div className="pt-folders" role="group" aria-label={screen === 'notes' ? 'Note folders' : 'Workspaces'}>
          {folders(d, only, setOnly).map((f) => (
            <Folder key={f.id} f={f} />
          ))}
        </div>
        <CommandLine d={d} setTheme={setTheme} />
        <div className="pt-squares">
          <Squares d={d} />
        </div>
      </div>
      <footer className="pt-foot">
        <span>
          {SCREENS.filter((x) => !DRAWN.includes(x.id))
            .map((x) => x.label)
            .join(', ')}{' '}
          are not in this draft.
        </span>
      </footer>
      {s.switcherOpen && <Switcher d={d} />}
    </div>
  )
}

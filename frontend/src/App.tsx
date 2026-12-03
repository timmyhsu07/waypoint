import { useCallback, useEffect, useRef, useState } from 'react'
import { getHealth, getSettings, putSetting } from './api'
import { post } from './shell'
import { applyTheme, DEFAULT_THEME, isThemeId, THEMES, type ThemeId } from './themes'
import './App.css'

type Backend = { state: 'checking' } | { state: 'ok'; version: string } | { state: 'down' }

function readout(b: Backend): string {
  if (b.state === 'ok') return `BACKEND OK · v${b.version}`
  if (b.state === 'down') return 'BACKEND DOWN'
  return 'BACKEND …'
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME)
  const [backend, setBackend] = useState<Backend>({ state: 'checking' })
  const [query, setQuery] = useState('')
  const search = useRef<HTMLInputElement>(null)

  const checkBackend = useCallback(() => {
    getHealth()
      .then((h) => setBackend(h.ok ? { state: 'ok', version: h.version } : { state: 'down' }))
      .catch(() => setBackend({ state: 'down' }))
  }, [])

  // On load: the saved colorway (else the default) and the backend status, then tell the shell.
  useEffect(() => {
    getSettings()
      .then((s) => {
        if (isThemeId(s.colorway)) setTheme(s.colorway)
      })
      .catch(() => {})
      .finally(() => post({ type: 'ready' }))
    checkBackend()
  }, [checkBackend])

  // The shell calls this after each show: focus the search box and refresh the readout.
  useEffect(() => {
    window.waypointShown = () => {
      search.current?.focus()
      search.current?.select()
      checkBackend()
    }
    return () => {
      delete window.waypointShown
    }
  }, [checkBackend])

  useEffect(() => applyTheme(document.documentElement, theme), [theme])

  // Esc hides the window from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        post({ type: 'hide' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function pick(id: ThemeId) {
    setTheme(id)
    putSetting('colorway', id).catch(() => {})
    search.current?.focus()
  }

  return (
    <main className="shell pn">
      <header className="top">
        <span className="mark">Waypoint</span>
        <label htmlFor="q" className="sr-only">
          Search
        </label>
        <input
          id="q"
          ref={search}
          className="search"
          autoFocus
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search nodes, windows, tabs, tasks, mail, commands…"
        />
        <div className="segs" role="group" aria-label="Colorway">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={t.id === theme ? 'seg on' : 'seg'}
              aria-pressed={t.id === theme}
              onClick={() => pick(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>
      <section className="body">
        <div className={`mono readout ${backend.state}`}>{readout(backend)}</div>
      </section>
      <footer className="foot mono">
        <span className="status" />
        <span>↑↓ Move</span>
        <span>↵ Open</span>
        <span>⌘K Actions</span>
        <span>Esc Hide</span>
      </footer>
    </main>
  )
}

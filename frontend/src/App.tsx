import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getHealth, getSettings, getWindows, putSetting } from './api'
import { escape, initialSelection, isComposing, moveSelection } from './keys'
import { commandsProvider } from './providers/commands'
import { refreshAll, searchAll, type Group } from './providers/registry'
import { windowsProvider } from './providers/windows'
import { post } from './shell'
import Switcher from './Switcher'
import { applyTheme, DEFAULT_THEME, isThemeId, THEMES, type ThemeId } from './themes'
import './App.css'

type Backend = 'checking' | 'ok' | 'down'
const REFRESH_TIMEOUT_MS = 300

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME)
  const [backend, setBackend] = useState<Backend>('checking')
  const [query, setQuery] = useState('')
  const [groups, setGroups] = useState<Group[]>([])
  const [selected, setSelected] = useState(0)
  const [searchMs, setSearchMs] = useState(0)
  const search = useRef<HTMLInputElement>(null)
  const queryNow = useRef('')

  const providers = useMemo(
    () => [windowsProvider({ fetchWindows: getWindows, post }), commandsProvider({ post })],
    [],
  )

  // Search every provider for q, time it, and put the selection where the switcher starts.
  const runSearch = useCallback(
    (q: string) => {
      queryNow.current = q
      const t0 = performance.now()
      const next = searchAll(providers, q)
      setSearchMs(performance.now() - t0)
      setGroups(next)
      const windows = next.find((g) => g.provider.id === 'windows')?.items.length ?? 0
      setSelected(initialSelection(q, windows))
    },
    [providers],
  )

  const refresh = useCallback(() => {
    getHealth()
      .then((h) => setBackend(h.ok ? 'ok' : 'down'))
      .catch(() => setBackend('down'))
    refreshAll(providers, REFRESH_TIMEOUT_MS).then(() => runSearch(queryNow.current))
  }, [providers, runSearch])

  // On load: the saved colorway (else the default) and fresh results, then tell the shell.
  useEffect(() => {
    getSettings()
      .then((s) => {
        if (isThemeId(s.colorway)) setTheme(s.colorway)
      })
      .catch(() => {})
      .finally(() => post({ type: 'ready' }))
    refresh()
  }, [refresh])

  // The shell calls this after each show: focus the search box and reload windows.
  useEffect(() => {
    window.waypointShown = () => {
      search.current?.focus()
      search.current?.select()
      refresh()
    }
    return () => {
      delete window.waypointShown
    }
  }, [refresh])

  useEffect(() => applyTheme(document.documentElement, theme), [theme])

  const flat = useMemo(
    () => groups.flatMap((g) => g.items.map((item) => ({ provider: g.provider, item }))),
    [groups],
  )
  const current = flat[selected]
  const enter = current ? current.provider.actions(current.item)[0] : undefined

  const activate = useCallback(
    (i: number) => {
      const entry = flat[i]
      const action = entry?.provider.actions(entry.item)[0]
      if (!action) return
      action.run()
      setQuery('')
      runSearch('')
    },
    [flat, runSearch],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e)) return
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        setSelected((s) => moveSelection(s, e.key === 'ArrowDown' ? 1 : -1, flat.length))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        activate(selected)
      } else if (e.key === 'Escape') {
        e.preventDefault()
        const next = escape(query)
        if (next.hide) {
          post({ type: 'hide' })
        } else {
          setQuery(next.query)
          runSearch(next.query)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activate, flat.length, query, runSearch, selected])

  function pick(id: ThemeId) {
    setTheme(id)
    putSetting('colorway', id).catch(() => {})
    search.current?.focus()
  }

  const status =
    backend === 'down' ? 'BACKEND DOWN' : `${flat.length} MATCHES · ${searchMs.toFixed(1)} MS`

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
          onChange={(e) => {
            setQuery(e.target.value)
            runSearch(e.target.value)
          }}
          placeholder="Search windows and commands…"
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
        <Switcher groups={groups} selected={selected} enterLabel={enter?.label} onPick={activate} />
      </section>
      <footer className="foot mono">
        <span className={backend === 'down' ? 'status down' : 'status'}>{status}</span>
        <span>↑↓ Move</span>
        {enter ? <span>↵ {enter.label}</span> : null}
        <span>Esc {query ? 'Clear' : 'Hide'}</span>
      </footer>
    </main>
  )
}

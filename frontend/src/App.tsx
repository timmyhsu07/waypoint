import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getHealth, getNodes, getSettings, getWindows, putSetting } from './api'
import { initialSelection, isComposing, keepSelection, moveSelection } from './keys'
import { escape, escLabel, placeholder, pop, push, ROOT, scopeOf, top, type View } from './nav'
import { commandsProvider } from './providers/commands'
import { nodesProvider } from './providers/nodes'
import { refreshAll, searchAll, type Group } from './providers/registry'
import { windowsProvider } from './providers/windows'
import { post } from './shell'
import Switcher from './Switcher'
import { applyTheme, DEFAULT_THEME, isThemeId, THEMES, type ThemeId } from './themes'
import './App.css'

type Backend = 'checking' | 'ok' | 'down'
const REFRESH_TIMEOUT_MS = 300
const STATUS_MS = 4000
/** How a provider asks the page to open a view (Enter on a category): providers are made once. */
const OPEN_EVENT = 'waypoint:open'

/** The header's breadcrumb for a view above the root. */
function crumb(view: View): string {
  switch (view.kind) {
    case 'move':
      return 'Move'
    case 'prompt':
      return view.purpose === 'new-node' ? 'New category' : 'Rename'
    case 'confirm':
      return 'Delete'
    default:
      return view.kind === 'node' ? view.title : ''
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME)
  const [backend, setBackend] = useState<Backend>('checking')
  const [stack, setStack] = useState<View[]>([ROOT])
  const [query, setQuery] = useState('')
  const [groups, setGroups] = useState<Group[]>([])
  const [selected, setSelected] = useState(0)
  const [searchMs, setSearchMs] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const search = useRef<HTMLInputElement>(null)
  const queryNow = useRef('')
  const stackNow = useRef<View[]>([ROOT])
  // The query each view below the top had when the next one was pushed; Esc back restores it.
  const savedQueries = useRef<string[]>([])
  const selectedKey = useRef<string | undefined>(undefined)
  const messageTimer = useRef<number | undefined>(undefined)
  // Groups in this order: categories, windows, commands.
  const providers = useMemo(() => {
    const windows = windowsProvider({ fetchWindows: getWindows, post, nodeNames: () => nodes.names() })
    const nodes = nodesProvider({
      fetchNodes: getNodes,
      unsortedCount: () => windows.unsortedCount(),
      open: (view) => window.dispatchEvent(new CustomEvent<View>(OPEN_EVENT, { detail: view })),
    })
    return [nodes, windows, commandsProvider({ post })]
  }, [])

  /** A status message takes the footer's match count for 4 s. */
  const flash = useCallback((text: string) => {
    window.clearTimeout(messageTimer.current)
    setMessage(text)
    messageTimer.current = window.setTimeout(() => setMessage(null), STATUS_MS)
  }, [])

  // Search the top view for q, time it, and put the selection where the switcher starts
  // (or, after a refresh, keep it on the same item).
  const runSearch = useCallback(
    (q: string, keep = false) => {
      queryNow.current = q
      const t0 = performance.now()
      const next = searchAll(providers, q, scopeOf(top(stackNow.current)))
      setSearchMs(performance.now() - t0)
      setGroups(next)
      let windowsStart = 0
      let windowCount = 0
      for (const g of next) {
        if (g.provider.id === 'windows') {
          windowCount = g.items.length
          break
        }
        windowsStart += g.items.length
      }
      const start = initialSelection(q, windowsStart, windowCount)
      const keys = next.flatMap((g) => g.items.map((i) => i.key))
      setSelected(keep ? keepSelection(selectedKey.current, keys, start) : start)
    },
    [providers],
  )

  const refresh = useCallback(
    (keep = false) => {
      getHealth()
        .then((h) => setBackend(h.ok ? 'ok' : 'down'))
        .catch(() => setBackend('down'))
      refreshAll(providers, REFRESH_TIMEOUT_MS).then(() => runSearch(queryNow.current, keep))
    },
    [providers, runSearch],
  )

  const go = useCallback(
    (next: View[], q: string) => {
      stackNow.current = next
      setStack(next)
      setQuery(q)
      runSearch(q)
    },
    [runSearch],
  )

  // Enter on a category: push its view with an empty query.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const view = (e as CustomEvent<View>).detail
      savedQueries.current.push(queryNow.current)
      go(push(stackNow.current, view), '')
      if (view.kind === 'node') flash(`Inside ${view.title} · Esc to go back`)
    }
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [flash, go])

  const back = useCallback(() => {
    go(pop(stackNow.current), savedQueries.current.pop() ?? '')
  }, [go])

  const home = useCallback(() => {
    savedQueries.current = []
    go([ROOT], '')
  }, [go])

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

  // The shell calls waypointShown after each show (focus the box, reload), and waypointChanged when
  // the window list changed while the HUD is up (reload in place, same selection).
  useEffect(() => {
    window.waypointShown = () => {
      search.current?.focus()
      search.current?.select()
      refresh()
    }
    window.waypointChanged = () => refresh(true)
    return () => {
      delete window.waypointShown
      delete window.waypointChanged
    }
  }, [refresh])

  useEffect(() => applyTheme(document.documentElement, theme), [theme])

  const flat = useMemo(
    () => groups.flatMap((g) => g.items.map((item) => ({ provider: g.provider, item }))),
    [groups],
  )
  const current = flat[selected]
  const enter = current ? current.provider.actions(current.item)[0] : undefined
  useEffect(() => {
    selectedKey.current = current?.item.key
  }, [current])

  // Enter: a category opens (its action pushes the view); anything else runs and returns to the root.
  const activate = useCallback(
    (i: number) => {
      const entry = flat[i]
      const action = entry?.provider.actions(entry.item)[0]
      if (!action) return
      if (action.disabled) {
        flash(action.disabled)
        return
      }
      void action.run()
      if (entry.item.kind !== 'node') home()
    },
    [flash, flat, home],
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
        const step = escape({ stack, query, panelOpen: false })
        if (step === 'back') {
          back()
        } else if (step === 'clear') {
          setQuery('')
          runSearch('')
        } else if (step === 'hide') {
          post({ type: 'hide' })
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activate, back, flat.length, query, runSearch, selected, stack])

  function pick(id: ThemeId) {
    setTheme(id)
    putSetting('colorway', id).catch(() => {})
    search.current?.focus()
  }

  const status =
    message ?? (backend === 'down' ? 'BACKEND DOWN' : `${flat.length} MATCHES · ${searchMs.toFixed(1)} MS`)
  const crumbs = stack.slice(1).map(crumb)

  return (
    <main className="shell pn">
      <header className="top">
        <span className="mark">Waypoint</span>
        {crumbs.map((c, i) => (
          <span key={i} className="crumb mono">
            › {c}
          </span>
        ))}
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
          placeholder={placeholder(top(stack))}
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
        <span className={backend === 'down' && !message ? 'status down' : 'status'}>{status}</span>
        <span>↑↓ Move</span>
        {enter ? <span>↵ {enter.label}</span> : null}
        <span>Esc {escLabel({ stack, query, panelOpen: false })}</span>
      </footer>
    </main>
  )
}

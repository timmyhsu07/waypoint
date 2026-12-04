import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ActionPanel from './ActionPanel'
import { panelKey, type ActionDeps } from './actions'
import {
  closeTab,
  createNode,
  deleteNode,
  focusTab,
  forgetWindow,
  getHealth,
  getNodes,
  getSettings,
  getTabs,
  getWindows,
  patchWindow,
  putSetting,
  renameNode,
} from './api'
import { initialSelection, isComposing, keepSelection, moveSelection } from './keys'
import { escape, escLabel, placeholder, pop, push, ROOT, scopeOf, top, type View } from './nav'
import { commandsProvider } from './providers/commands'
import { nodesProvider } from './providers/nodes'
import { refreshAll, searchAll, type Group } from './providers/registry'
import { tabsProvider } from './providers/tabs'
import type { Action, Provider } from './providers/types'
import { windowsProvider } from './providers/windows'
import { post } from './shell'
import Switcher from './Switcher'
import { applyTheme, DEFAULT_THEME, isThemeId, THEMES, type ThemeId } from './themes'
import { viewProvider, type ViewDeps } from './views'
import './App.css'

type Backend = 'checking' | 'ok' | 'down'
const REFRESH_TIMEOUT_MS = 300
const STATUS_MS = 4000

/**
 * Providers are made once, so they reach the page through one DOM event: open a view, report a finished
 * action (status, then refresh), finish a pushed view (status, back or home, refresh), or refuse.
 */
const UI_EVENT = 'waypoint:ui'
type UiEvent =
  | { type: 'open'; view: View }
  | { type: 'done'; status: string }
  | { type: 'finish'; status: string; toRoot: boolean }
  | { type: 'fail'; message: string }

function emit(detail: UiEvent) {
  window.dispatchEvent(new CustomEvent<UiEvent>(UI_EVENT, { detail }))
}

/** Actions that finish in the shell, which hides the HUD: the switcher goes back to the root. */
const LEAVES = new Set(['focus', 'reopen', 'run'])
/** Keys that never close the action panel by themselves. */
const MODIFIERS = new Set(['Shift', 'Meta', 'Control', 'Alt', 'CapsLock', 'Fn'])

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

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
  // The action panel: which row it is open for, and its own selection.
  const [panel, setPanel] = useState<{ key: string; sel: number } | null>(null)
  const search = useRef<HTMLInputElement>(null)
  const queryNow = useRef('')
  const stackNow = useRef<View[]>([ROOT])
  // The query each view below the top had when the next one was pushed; Esc back restores it.
  const savedQueries = useRef<string[]>([])
  const selectedKey = useRef<string | undefined>(undefined)
  const messageTimer = useRef<number | undefined>(undefined)
  // The provider of the pushed view on top (Move, prompt, confirm), kept while that view is up: it holds
  // the name typed so far.
  const viewNow = useRef<{ view: View; provider: Provider } | null>(null)
  const panelWasOpen = useRef(false)

  const providers = useMemo(() => {
    const open = (view: View) => emit({ type: 'open', view })
    const act: ActionDeps = {
      post,
      patchWindow,
      forgetWindow,
      open,
      done: (status) => emit({ type: 'done', status }),
    }
    const windows = windowsProvider({ fetchWindows: getWindows, nodeNames: () => nodes.names(), act })
    const nodes = nodesProvider({ fetchNodes: getNodes, unsortedCount: () => windows.unsortedCount(), open })
    const tabs = tabsProvider({ fetchTabs: getTabs, act: { focusTab, closeTab, post, done: act.done } })
    const views: ViewDeps = {
      nodes: () => nodes.rows(),
      createNode,
      renameNode,
      deleteNode,
      patchWindow,
      finish: (status, toRoot) => emit({ type: 'finish', status, toRoot }),
      fail: (text) => emit({ type: 'fail', message: text }),
    }
    // Groups in this order: categories, windows, tabs, commands (with a query, best match first).
    const list: Provider[] = [nodes, windows, tabs, commandsProvider({ post, open })]
    return { list, views }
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
      const view = top(stackNow.current)
      let list = providers.list
      if (view.kind === 'move' || view.kind === 'prompt' || view.kind === 'confirm') {
        if (viewNow.current?.view !== view) viewNow.current = { view, provider: viewProvider(view, providers.views) }
        list = [viewNow.current.provider]
      }
      const t0 = performance.now()
      const next = searchAll(list, q, scopeOf(view))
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
      refreshAll(providers.list, REFRESH_TIMEOUT_MS).then(() => runSearch(queryNow.current, keep))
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

  const back = useCallback(() => {
    go(pop(stackNow.current), savedQueries.current.pop() ?? '')
  }, [go])

  const home = useCallback(() => {
    savedQueries.current = []
    go([ROOT], '')
  }, [go])

  // What the providers ask for (see UI_EVENT). Opening a view pushes it with an empty query.
  useEffect(() => {
    const onUi = (e: Event) => {
      const ev = (e as CustomEvent<UiEvent>).detail
      switch (ev.type) {
        case 'open':
          savedQueries.current.push(queryNow.current)
          go(push(stackNow.current, ev.view), '')
          if (ev.view.kind === 'node') flash(`Inside ${ev.view.title} · Esc to go back`)
          break
        case 'done':
          flash(ev.status)
          refresh(true)
          break
        case 'finish':
          flash(ev.status)
          if (ev.toRoot) home()
          else back()
          refresh(true)
          break
        case 'fail':
          flash(ev.message)
          break
      }
    }
    window.addEventListener(UI_EVENT, onUi)
    return () => window.removeEventListener(UI_EVENT, onUi)
  }, [back, flash, go, home, refresh])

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
      setPanel(null)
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
  const actions = useMemo(() => (current ? current.provider.actions(current.item) : []), [current])
  // The panel is open while its row is still the selected one.
  const shown = panel !== null && current?.item.key === panel.key ? panel : null
  const panelOpen = shown !== null
  const enter = shown ? actions[shown.sel] : actions[0]
  useEffect(() => {
    selectedKey.current = current?.item.key
  }, [current])

  // Closing the panel gives focus back to the search box.
  useEffect(() => {
    if (panelWasOpen.current && !panelOpen) search.current?.focus()
    panelWasOpen.current = panelOpen
  }, [panelOpen])

  // Run one of the selected row's actions. Focus, Reopen and Sweep finish in the shell, so the switcher
  // goes back to the root; the rest report through done or finish and stay where they are.
  const run = useCallback(
    (action: Action) => {
      if (action.disabled) {
        flash(action.disabled)
        return
      }
      setPanel(null)
      const attempt = async () => action.run()
      attempt().catch((e: unknown) => flash(errorText(e)))
      if (LEAVES.has(action.id)) home()
    },
    [flash, home],
  )

  const activate = useCallback(
    (i: number) => {
      const entry = flat[i]
      const action = entry?.provider.actions(entry.item)[0]
      if (action) run(action)
    },
    [flat, run],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e)) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        // Cmd-K (or Ctrl-K) toggles the panel for the selected row; with no row it does nothing.
        e.preventDefault()
        if (shown) setPanel(null)
        else if (current) setPanel({ key: current.item.key, sel: 0 })
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        const step = escape({ stack, query, panelOpen: shown !== null })
        if (step === 'close-panel') {
          setPanel(null)
        } else if (step === 'back') {
          back()
        } else if (step === 'clear') {
          setQuery('')
          runSearch('')
        } else {
          post({ type: 'hide' })
        }
        return
      }
      if (shown) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          setPanel({ ...shown, sel: moveSelection(shown.sel, e.key === 'ArrowDown' ? 1 : -1, actions.length) })
        } else if (e.key === 'Enter') {
          e.preventDefault()
          const action = actions[shown.sel]
          if (action) run(action)
        } else if (!e.metaKey && !e.ctrlKey && !e.altKey && !MODIFIERS.has(e.key)) {
          e.preventDefault()
          const hit = panelKey(actions, e.key)
          if (hit && 'run' in hit) {
            run(hit.run)
          } else if (hit) {
            flash(hit.refused)
          } else {
            // Typing closes the panel, and a printable key goes on the query.
            setPanel(null)
            if (e.key.length === 1) {
              const q = queryNow.current + e.key
              setQuery(q)
              runSearch(q)
            }
          }
        }
        return
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        setSelected((s) => moveSelection(s, e.key === 'ArrowDown' ? 1 : -1, flat.length))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        activate(selected)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [actions, activate, back, current, flash, flat.length, query, run, runSearch, selected, shown, stack])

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
          // Clicking back into the box closes the panel, so letters type again.
          onFocus={() => setPanel(null)}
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
        <Switcher groups={groups} selected={selected} enterLabel={actions[0]?.label} onPick={activate} />
      </section>
      {shown && current ? (
        <ActionPanel title={current.item.title} actions={actions} selected={shown.sel} onRun={run} onRefuse={flash} />
      ) : null}
      <footer className="foot mono">
        <span className={backend === 'down' && !message ? 'status down' : 'status'}>{status}</span>
        <span>↑↓ Move</span>
        {enter ? <span>↵ {enter.label}</span> : null}
        {current ? <span>⌘K Actions</span> : null}
        <span>Esc {escLabel({ stack, query, panelOpen })}</span>
      </footer>
    </main>
  )
}

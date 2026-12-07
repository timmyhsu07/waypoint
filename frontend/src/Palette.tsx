import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ActionPanel from './ActionPanel'
import { panelKey, type ActionDeps } from './actions'
import {
  closeTab,
  createNode,
  createTask,
  deleteNode,
  focusTab,
  forgetWindow,
  getGoogleStatus,
  getHealth,
  getMail,
  getNodes,
  getPrep,
  getTabs,
  getTasks,
  getWindows,
  openGoogleCalendar,
  openOriginal,
  patchWindow,
  renameNode,
  updateTask,
} from './api'
import { isoDate } from './calendar/week'
import { handOff } from './handoff'
import { initialSelection, isComposing, keepSelection, moveSelection } from './keys'
import { escape, escLabel, placeholder, pop, push, ROOT, scopeOf, top, type View } from './nav'
import { commandsProvider } from './providers/commands'
import { mailProvider } from './providers/mail'
import { nodesProvider } from './providers/nodes'
import { prepProvider } from './providers/prep'
import { inGroupOrder, refreshAll, searchAll, type Group } from './providers/registry'
import { tabsProvider } from './providers/tabs'
import { addTaskProvider, tasksProvider } from './providers/tasks'
import type { Action, Provider } from './providers/types'
import { windowsProvider } from './providers/windows'
import { openUrl, post } from './shell'
import Switcher from './Switcher'
import { emit, onUi } from './ui'
import { viewProvider, type ViewDeps } from './views'
import './palette.css'

type Backend = 'checking' | 'ok' | 'down'
const REFRESH_TIMEOUT_MS = 300
const STATUS_MS = 4000

/** Actions that finish in the shell, which hides Waypoint: the palette goes back to the root. */
const LEAVES = new Set(['focus', 'reopen', 'run', 'original'])
/** Keys that never close the action panel by themselves. */
const MODIFIERS = new Set(['Shift', 'Meta', 'Control', 'Alt', 'CapsLock', 'Fn'])

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** The search row's breadcrumb for a view above the root. */
function crumb(view: View): string {
  switch (view.kind) {
    case 'move':
      return 'Move'
    case 'prompt':
      return view.purpose === 'new-node' ? 'New box' : 'Rename'
    case 'confirm':
      return 'Delete'
    default:
      return view.kind === 'node' ? view.title : ''
  }
}

type Props = {
  open: boolean
  /** Esc at the empty root, or a click on the backdrop. */
  onClose: () => void
  /** M11: the palette is the whole switcher popup: no backdrop, and an Open Waypoint row. */
  switcher?: boolean
}

/**
 * The palette: the M2-M4 switcher (boxes, windows, tabs, mail, commands), drawn over the page. It stays mounted
 * while closed so its lists are warm; its keys work only while it is open.
 */
export default function Palette({ open, onClose, switcher = false }: Props) {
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
    const openView = (view: View) => emit({ type: 'open', view })
    const act: ActionDeps = {
      post,
      patchWindow,
      forgetWindow,
      open: openView,
      done: (status) => emit({ type: 'done', status }),
    }
    const windows = windowsProvider({ fetchWindows: getWindows, nodeNames: () => nodes.names(), act })
    const nodes = nodesProvider({ fetchNodes: getNodes, unsortedCount: () => windows.unsortedCount(), open: openView })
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
    const mail = mailProvider({
      fetchMail: () => getMail(),
      act: {
        read: (thread) => emit({ type: 'page', page: 'inbox', thread }),
        original: (thread) => handOff(() => openOriginal(thread), 'Gmail is open on this thread'),
      },
    })
    // D1: to dos, and Add to do as the fallback row; a change tells Today to reload.
    const today = () => isoDate(new Date())
    const fail = (message: string) => emit({ type: 'fail', message })
    const tasks = tasksProvider({
      fetchTasks: () => getTasks(),
      today,
      markDone: (id) => updateTask(id, { status: 'done' }),
      finished: (status) => {
        emit({ type: 'tasks' })
        emit({ type: 'finish', status, toRoot: true })
      },
      fail,
      goToday: () => emit({ type: 'page', page: 'today' }),
      startTimer: switcher ? undefined : (task) => emit({ type: 'timer', task }),
    })
    const addTask = addTaskProvider({
      fetchBoxes: getNodes,
      today,
      create: createTask,
      added: (status) => {
        emit({ type: 'tasks' })
        emit({ type: 'finish', status, toRoot: true })
      },
      fail,
    })
    // H1: `lc` lists due reviews; logging one goes to the Prep page with the add row filled.
    const prep = prepProvider({
      fetchPrep: getPrep,
      openUrl,
      goPrep: (prefill) => emit({ type: 'page', page: 'prep', prefill }),
      today,
    })
    // Groups in GROUP_ORDER: boxes, tabs, windows, to dos, prep (only for `lc`, and then first), mail, commands
    // (with a query, best match first, a tie to the earlier group), then Add to do.
    const commands = commandsProvider({
      post,
      open: openView,
      pickTheme: (id) => emit({ type: 'theme', id }),
      goPage: (page) => emit({ type: 'page', page }),
      sync: () => emit({ type: 'sync' }),
      connectGoogle: () => emit({ type: 'connect' }),
      googleConnected: async () => (await getGoogleStatus()).connected,
      googleCalendar: () => handOff(openGoogleCalendar, 'Google Calendar is open'),
      openApp: switcher ? () => emit({ type: 'open-app' }) : undefined,
    })
    const list: Provider[] = inGroupOrder([nodes, windows, tabs, tasks, prep, mail, commands, addTask])
    return { list, views }
  }, [switcher])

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

  // What the providers ask for. Opening a view pushes it with an empty query.
  useEffect(
    () =>
      onUi((ev) => {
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
          case 'palette':
            // Each opening starts at the root with an empty query and fresh lists.
            setPanel(null)
            home()
            search.current?.focus()
            refresh()
            break
        }
      }),
    [back, flash, go, home, refresh],
  )

  // The first load fills the lists.
  useEffect(() => refresh(), [refresh])

  // The shell calls waypointChanged when the window list changed while Waypoint is up: reload in place.
  useEffect(() => {
    window.waypointChanged = () => {
      if (open) refresh(true)
    }
    return () => {
      delete window.waypointChanged
    }
  }, [open, refresh])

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

  // Run one of the selected row's actions. Focus, Reopen and Sweep finish in the shell, so the palette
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
    if (!open) return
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
          onClose()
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
  }, [actions, activate, back, current, flash, flat.length, onClose, open, query, run, runSearch, selected, shown, stack])

  if (!open) return null

  const status =
    message ?? (backend === 'down' ? 'BACKEND DOWN' : `${flat.length} MATCHES · ${searchMs.toFixed(1)} MS`)
  const crumbs = stack.slice(1).map(crumb)

  return (
    <div
      className={switcher ? 'backdrop solo' : 'backdrop'}
      onMouseDown={(e) => {
        // A click on the hatched backdrop (not the palette) closes the palette.
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section className="shell" role="dialog" aria-label="Palette">
        <div className="field">
          <span className="prompt" aria-hidden="true">
            &gt;
          </span>
          {crumbs.map((c, i) => (
            <span key={i} className="k crumb">
              {c} ›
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
          <span className="k">⌃⌥ Space</span>
        </div>
        <div className="body">
          <Switcher groups={groups} selected={selected} enterLabel={actions[0]?.label} onPick={activate} />
        </div>
        {shown && current ? (
          <ActionPanel title={current.item.title} actions={actions} selected={shown.sel} onRun={run} onRefuse={flash} />
        ) : null}
        <footer className="foot k">
          <span>↑↓ move</span>
          {enter ? <span>↵ {enter.label}</span> : null}
          {current ? <span>⌘K actions</span> : null}
          {switcher ? <span>⌘O waypoint</span> : null}
          <span>esc {escLabel({ stack, query, panelOpen })}</span>
          <span className={backend === 'down' && !message ? 'status down' : 'status'}>{status}</span>
        </footer>
      </section>
    </div>
  )
}

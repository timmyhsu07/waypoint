import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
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
  getNotes,
  getPrep,
  getTabs,
  getTasks,
  getWeek,
  getWindows,
  openGoogleCalendar,
  openOriginal,
  patchWindow,
  putSetting,
  renameNode,
  updateTask,
} from './api'
import { STYLES } from './styles/styles'
import { addDays, isoDate, mondayOf } from './calendar/week'
import { handOff } from './handoff'
import { initialSelection, isComposing, keepSelection, moveSelection } from './keys'
import { escape, escLabel, placeholder, pop, push, ROOT, scopeOf, top, type View } from './nav'
import { calendarProvider } from './providers/calendar'
import { commandsProvider } from './providers/commands'
import { mailProvider } from './providers/mail'
import { nodesProvider } from './providers/nodes'
import { notesProvider } from './providers/notes'
import { prepProvider } from './providers/prep'
import { inGroupOrder, refreshAll, searchAll, type Group } from './providers/registry'
import { tabsProvider } from './providers/tabs'
import { addTaskProvider, tasksProvider } from './providers/tasks'
import type { Action, Item, Provider } from './providers/types'
import { windowsProvider } from './providers/windows'
import { emptyText, GUIDE_TABS, providersFor, queryFor, tabsFor, type GuideTab } from './search/guided'
import Board from './popup/Board'
import { boardOf, DIRS, flatOf, nearest, startOf, type At, type BoardData } from './popup/board'
import type { PopupLook } from './popup/looks'
import { Song, type SongControl } from './popup/Song'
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
  /** What stands before the search field in place of the `>`: the popup's icon. */
  mark?: ReactNode
  /** 0.21, the popup: how it lays out boxes and windows while nothing is typed, and what is playing. */
  look?: PopupLook
  song?: SongControl
}

/**
 * The palette: the M2-M4 switcher (boxes, windows, tabs, mail, commands), drawn over the page. It stays mounted
 * while closed so its lists are warm; its keys work only while it is open.
 */
export default function Palette({ open, onClose, switcher = false, mark, look = 'list', song }: Props) {
  const [backend, setBackend] = useState<Backend>('checking')
  const [stack, setStack] = useState<View[]>([ROOT])
  const [query, setQuery] = useState('')
  const [groups, setGroups] = useState<Group[]>([])
  const [selected, setSelected] = useState(0)
  const [searchMs, setSearchMs] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  // The action panel: which row it is open for, and its own selection.
  const [panel, setPanel] = useState<{ key: string; sel: number } | null>(null)
  // 0.21: what a box look shows, and the box it is on; null while something is typed, above the root, and in List.
  const [board, setBoard] = useState<BoardData | null>(null)
  const [at, setAt] = useState<At>('open')
  const atNow = useRef<At>('open')
  const lookNow = useRef(look)
  const songNow = useRef(song)
  const results = useRef<HTMLDivElement>(null)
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
  // P10: the tab the search is inside ([Inbox ▸]); null searches everything. Only the app's search is guided.
  const guided = !switcher
  const [tab, setTab] = useState<GuideTab | null>(null)
  const tabNow = useRef<GuideTab | null>(null)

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
      // The popup saves the style and takes its look at once; Waypoint.app shows it on its next show.
      pickStyle: (id) => {
        if (!switcher) return emit({ type: 'style', id })
        const label = STYLES.find((s) => s.id === id)?.label ?? id
        putSetting('style', id)
          .then(() => {
            emit({ type: 'style', id })
            emit({ type: 'done', status: `Style: ${label}` })
          })
          .catch((e: unknown) => emit({ type: 'fail', message: e instanceof Error ? e.message : String(e) }))
      },
      goPage: (page) => emit({ type: 'page', page }),
      sync: () => emit({ type: 'sync' }),
      connectGoogle: () => emit({ type: 'connect' }),
      googleConnected: async () => (await getGoogleStatus()).connected,
      googleCalendar: () => handOff(openGoogleCalendar, 'Google Calendar is open'),
      openApp: switcher ? () => emit({ type: 'open-app' }) : undefined,
      song: switcher ? (a) => songNow.current?.press(a) : undefined,
    })
    const all: Provider[] = [nodes, windows, tabs, tasks, prep, mail, commands, addTask]
    // P10: the app's search (not the popup) also finds events and note pages, and guides: step 1 picks a tab.
    if (!switcher) {
      all.push(
        calendarProvider({
          fetchEvents: async () => {
            const monday = mondayOf(new Date())
            const [a, b] = await Promise.all([getWeek(addDays(monday, -14), 42), getWeek(addDays(monday, 28), 14)])
            return [...a.days, ...b.days].flatMap((d) => d.events)
          },
          now: () => new Date(),
          open: (event) => emit({ type: 'page', page: 'calendar', event }),
        }),
        notesProvider({
          fetchPages: async () => (await getNotes()).pages,
          open: (path) => emit({ type: 'page', page: 'notes', path }),
        }),
      )
    }
    const guide: Provider = {
      id: 'guide',
      label: 'SEARCH IN',
      leads: () => true,
      async refresh() {},
      search: (query, scope) =>
        scope !== null
          ? []
          : tabsFor(query).map(
              (t): Item => ({ key: `guide:${t.id}`, kind: 'guide', code: 'IN', title: t.label, sub: t.what }),
            ),
      actions: (item) => {
        const id = item.key.slice('guide:'.length)
        const run = () => emit({ type: 'guide', tab: id })
        return [{ id: 'pick', label: `Search in ${item.title}`, key: '↵', run }]
      },
    }
    return { list: inGroupOrder(all), views, guide, board: () => boardOf({ nodes, windows, tasks, commands }) }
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
      let asked = q
      // P10: at the root, a tab searches only its providers; with no tab, nothing typed lists the tabs (step 1)
      // and a query searches everything with the matching tabs first.
      const guiding = guided && view.kind === 'root'
      if (guiding) {
        const tab = tabNow.current
        const ids = providersFor(tab)
        if (ids) list = providers.list.filter((p) => ids.includes(p.id))
        else list = q.trim() === '' ? [providers.guide] : [providers.guide, ...providers.list]
        asked = queryFor(tab, q)
      }
      if (view.kind === 'move' || view.kind === 'prompt' || view.kind === 'confirm') {
        if (viewNow.current?.view !== view) viewNow.current = { view, provider: viewProvider(view, providers.views) }
        list = [viewNow.current.provider]
      }
      const boxed = lookNow.current !== 'list' && view.kind === 'root' && q.trim() === '' ? providers.board() : null
      setBoard(boxed)
      if (boxed) {
        const first = startOf(lookNow.current, boxed)
        const stays = keep && (atNow.current === 'open' ? lookNow.current === 'single' : boxed.boxes.some((b) => b.id === atNow.current))
        const on = stays ? atNow.current : first.at
        atNow.current = on
        setAt(on)
        const keys = flatOf(lookNow.current, boxed, on).map((e) => e.item.key)
        const start = Math.max(0, keys.indexOf(first.key ?? ''))
        setSelected(keep ? keepSelection(selectedKey.current, keys, start) : start)
        return
      }
      const t0 = performance.now()
      const next = searchAll(list, asked, scopeOf(view))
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
      const start = guiding ? 0 : initialSelection(q, windowsStart, windowCount)
      const keys = next.flatMap((g) => g.items.map((i) => i.key))
      setSelected(keep ? keepSelection(selectedKey.current, keys, start) : start)
    },
    [providers, guided],
  )

  /** P10: search inside one tab (null: everything), from an empty query. */
  const pickTab = useCallback(
    (next: GuideTab | null) => {
      tabNow.current = next
      setTab(next)
      setQuery('')
      runSearch('')
    },
    [runSearch],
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
          case 'note':
            flash(ev.text)
            break
          case 'guide':
            pickTab(GUIDE_TABS.find((t) => t.id === ev.tab) ?? null)
            break
          case 'palette':
            // Each opening starts at the root with an empty query, no tab and fresh lists.
            setPanel(null)
            tabNow.current = null
            setTab(null)
            home()
            search.current?.focus()
            refresh()
            break
        }
      }),
    [back, flash, go, home, pickTab, refresh],
  )

  // The first load fills the lists.
  useEffect(() => refresh(), [refresh])

  // Another look was picked: the same rows, laid out again.
  useEffect(() => {
    if (lookNow.current === look) return
    lookNow.current = look
    runSearch(queryNow.current, true)
  }, [look, runSearch])
  useEffect(() => {
    songNow.current = song
  }, [song])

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
    () => (board ? flatOf(look, board, at) : groups.flatMap((g) => g.items.map((item) => ({ provider: g.provider, item })))),
    [groups, board, look, at],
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

  /** 0.21: to another box, on its first row (Open starts where a show starts). */
  const goAt = useCallback(
    (next: At, row = 0) => {
      if (!board) return
      atNow.current = next
      setAt(next)
      setSelected(next === 'open' ? Math.min(1, Math.max(0, board.recent.length - 1)) : row)
    },
    [board],
  )
  /** 0.21: an arrow key in a box look. */
  const arrow = useCallback(
    (key: string) => {
      const dir = DIRS[key]
      if (!board) return
      const heads = board.boxes.length
      const by = dir === 'down' ? 1 : -1
      if (look === 'single') {
        if (dir === 'up' || dir === 'down') return setSelected((s) => moveSelection(s, by, flat.length))
        const ids: At[] = ['open', ...board.boxes.map((b) => b.id)]
        return goAt(ids[moveSelection(ids.indexOf(at), dir === 'right' ? 1 : -1, ids.length)])
      }
      if (look === 'columns') {
        if (dir === 'left') return setSelected((s) => (s < heads ? s : board.boxes.findIndex((b) => b.id === at)))
        if (dir === 'right') return setSelected((s) => (s < heads && flat.length > heads ? heads : s))
        if (selected >= heads) return setSelected(Math.max(heads, moveSelection(selected, by, flat.length)))
        const to = moveSelection(selected, by, heads)
        return goAt(board.boxes[to].id, to)
      }
      const els = new Map([...(results.current?.querySelectorAll<HTMLElement>('[data-k]') ?? [])].map((el) => [el.dataset.k, el.getBoundingClientRect()]))
      setSelected(nearest(flat.map((e) => els.get(e.item.key) ?? null), selected, dir))
    },
    [at, board, flat, goAt, look, selected],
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
        } else if (tab !== null && stack.length === 1) {
          pickTab(null) // P10: Esc leaves the tab before it closes the search
        } else {
          onClose()
        }
        return
      }
      // P10: Tab picks the selected "Search in" row, or the first tab matching what is typed.
      if (e.key === 'Tab' && guided && !shown && stack.length === 1 && tab === null) {
        e.preventDefault()
        const id = current?.item.kind === 'guide' ? current.item.key.slice('guide:'.length) : tabsFor(query)[0]?.id
        const next = GUIDE_TABS.find((t) => t.id === id)
        if (next) pickTab(next)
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
      if (board && DIRS[e.key] && !e.metaKey && !e.altKey && !e.ctrlKey && !e.shiftKey) {
        e.preventDefault()
        arrow(e.key)
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        setSelected((s) => moveSelection(s, e.key === 'ArrowDown' ? 1 : -1, flat.length))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        activate(selected)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [
    actions,
    activate,
    arrow,
    back,
    board,
    current,
    flash,
    flat.length,
    guided,
    onClose,
    open,
    pickTab,
    query,
    run,
    runSearch,
    selected,
    shown,
    stack,
    tab,
  ])

  if (!open) return null

  const status =
    message ?? (backend === 'down' ? 'BACKEND DOWN' : board ? `${board.recent.length} open` : look !== 'list' ? `${flat.length} found` : `${flat.length} MATCHES · ${searchMs.toFixed(1)} MS`)
  const crumbs = stack.slice(1).map(crumb)
  const atRoot = stack.length === 1
  const leavesTab = tab !== null && atRoot && query === '' && !panelOpen
  let guidedPlaceholder = placeholder(top(stack))
  if (guided && atRoot) {
    guidedPlaceholder = tab ? `Search ${tab.what}` : 'Pick where to search (↑↓, Tab) or type to search everything'
  }

  return (
    <div
      className={switcher ? 'backdrop solo' : 'backdrop dock'}
      onMouseDown={(e) => {
        // A click on the hatched backdrop (not the palette) closes the palette.
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section className="shell" role="dialog" aria-label="Palette">
        <div className="field">
          <span className="prompt" aria-hidden="true">
            {mark ?? '>'}
          </span>
          {tab !== null && stack.length === 1 ? (
            <button className="chip on guide-tab" onClick={() => pickTab(null)} title="Search everything (⌫ or Esc)">
              [{tab.label} ▸]
            </button>
          ) : null}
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
            onKeyDown={(e) => {
              // P10: Backspace in an empty field leaves the tab.
              if (e.key === 'Backspace' && query === '' && tab !== null && stack.length === 1) pickTab(null)
            }}
            // Clicking back into the box closes the panel, so letters type again.
            onFocus={() => setPanel(null)}
            placeholder={guidedPlaceholder}
          />
          <span className="k">{switcher ? '⌃⌥ Space' : '⌘K'}</span>
        </div>
        <div className="body" ref={results}>
          {board && song ? (
            <Board
              look={look}
              data={board}
              at={at}
              current={current}
              actions={actions}
              song={song}
              onPick={(key) => activate(flat.findIndex((e) => e.item.key === key))}
              onSelect={(key) => {
                const i = board.boxes.findIndex((b) => b.head.item.key === key)
                if (i >= 0) goAt(board.boxes[i].id, i)
              }}
              onAt={goAt}
              onRun={run}
            />
          ) : (
            <Switcher
              groups={groups}
              selected={selected}
              enterLabel={actions[0]?.label}
              onPick={activate}
              empty={stack.length === 1 ? emptyText(tab, query) : undefined}
            />
          )}
        </div>
        {shown && current ? (
          <ActionPanel title={current.item.title} actions={actions} selected={shown.sel} onRun={run} onRefuse={flash} />
        ) : null}
        {song && !board ? <Song song={song} line /> : null}
        <footer className="foot k">
          <span>{board ? (look === 'single' ? '←→ box, ↑↓ move' : 'arrows move') : '↑↓ move'}</span>
          {enter ? <span>↵ {enter.label}</span> : null}
          {current ? <span>⌘K actions</span> : null}
          {switcher ? <span>⌘O waypoint</span> : null}
          {guided && atRoot && tab === null ? <span>tab pick</span> : null}
          <span>esc {leavesTab ? 'all tabs' : escLabel({ stack, query, panelOpen })}</span>
          <span className={backend === 'down' && !message ? 'status down' : 'status'}>{status}</span>
        </footer>
      </section>
    </div>
  )
}

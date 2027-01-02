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
import { boardOf, DIRS, flatOf, nearest, startOf, type BoardData, type BoxId } from './popup/rows'
import type { PopupLook } from './popup/looks'
import { useDrag } from './popup/drag'
import { createMover, UNSORTED, type BoxRef, type MoveLine, type Moving } from './popup/move'
import { advance, pick, Rail, Sort, sumUp, undone, type SortRun } from './popup/Sort'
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

/** A window's name in a line of its own: a long title would push out what happened to it. */
const SHORT = 42
function shortName(title: string, app: string): string {
  const name = title.trim() || app
  return name.length > SHORT ? `${name.slice(0, SHORT - 1).trimEnd()}…` : name
}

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
  /** The popup's own zoom, 1 at 100%. */
  zoom?: number
}

/**
 * The palette: the M2-M4 switcher (boxes, windows, tabs, mail, commands), drawn over the page. It stays mounted
 * while closed so its lists are warm; its keys work only while it is open.
 */
export default function Palette({ open, onClose, switcher = false, mark, look = 'list', song, zoom = 1 }: Props) {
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
  const [at, setAt] = useState<BoxId>('unsorted')
  const expanded = useRef(new Set<BoxId>())
  const atNow = useRef<BoxId>('unsorted')
  const lookNow = useRef(look)
  const songNow = useRef(song)
  // 0.22, the popup: the line about the last move, and Sort while it runs.
  const [line, setLine] = useState<MoveLine | null>(null)
  const [sorting, setSorting] = useState<SortRun | null>(null)
  const results = useRef<HTMLDivElement>(null)
  const ghost = useRef<HTMLParagraphElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const queryNow = useRef('')
  const stackNow = useRef<View[]>([ROOT])
  // The query each view below the top had when the next one was pushed; Esc back restores it.
  const savedQueries = useRef<string[]>([])
  const selectedKey = useRef<string | undefined>(undefined)
  const selectedNow = useRef(0)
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
    const nodes = nodesProvider({ fetchNodes: getNodes, unsortedCount: () => windows.unsortedCount(), open: openView, numbered: switcher })
    // 0.22: every move in the popup goes through here: the drag, the numbers, Sort and Move to box.
    const mover = createMover({
      place: windows.place,
      settle: windows.settle,
      save: (id, node) => patchWindow(id, { node_id: node }),
      tell: (e) => emit({ type: 'moved', ...e }),
    })
    const boxes = (): BoxRef[] => nodes.rows().map((n) => ({ id: n.id, name: n.name }))
    /** The window behind a row, and the box it is in. */
    const moving = (key: string): Moving | null => {
      const r = windows.row(key)
      return r ? { id: r.id, name: shortName(r.title, r.app), from: boxes().find((b) => b.id === r.node_id) ?? UNSORTED } : null
    }
    const tabs = tabsProvider({ fetchTabs: getTabs, act: { focusTab, closeTab, post, done: act.done } })
    const views: ViewDeps = {
      nodes: () => nodes.rows(),
      createNode,
      renameNode,
      deleteNode,
      patchWindow,
      move: switcher
        ? async (id, box) => {
            const w = moving(`win:${id}`)
            return w ? mover.move(w, box) : false
          }
        : undefined,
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
    const board = (openCells: ReadonlySet<BoxId>) => boardOf({ nodes, windows, tasks, commands }, openCells)
    return { list: inGroupOrder(all), views, guide, board, mover, boxes, moving, rowsIn: windows.rowsIn, unsorted: () => windows.unsortedCount() }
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
      const boxed = lookNow.current !== 'list' && view.kind === 'root' && q.trim() === '' ? providers.board(expanded.current) : null
      setBoard(boxed)
      if (boxed) {
        const first = startOf(boxed)
        const stays = keep && boxed.boxes.some((b) => b.id === atNow.current)
        const on = stays ? atNow.current : first.at
        atNow.current = on
        setAt(on)
        const keys = flatOf(lookNow.current, boxed, on).map((e) => e.item.key)
        // A window that left for another box leaves the selection on the one that took its place.
        const next = Math.min(selectedNow.current, keys.length - 1)
        const inBox = lookNow.current === 'boxes' || next >= boxed.boxes.length
        const start = stays ? (inBox ? next : boxed.boxes.findIndex((b) => b.id === on)) : Math.max(0, keys.indexOf(first.key ?? ''))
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

  /** 0.22: put a window's row in a box. */
  const file = useCallback(
    (key: string, box: BoxRef) => {
      const w = providers.moving(key)
      if (!w) flash('Pick a window first')
      else if (w.from.id === box.id) flash(`Already in ${box.name}`)
      else void providers.mover.move(w, box)
    },
    [flash, providers],
  )
  const { drag, on: dragging, cancel: cancelDrag, onPointerDown } = useDrag({
    zoom,
    ghost,
    can: (key) => switcher && providers.moving(key) !== null,
    onDrop: (key, id) => {
      const box = id === 'unsorted' ? UNSORTED : providers.boxes().find((b) => b.id === id)
      if (box && providers.moving(key)?.from.id !== box.id) file(key, box)
    },
    // The list stood still during the drag.
    onEnd: () => refresh(true),
  })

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
          case 'moved':
            if (ev.line && ev.failed && ev.line.undo) flash(ev.line.text)
            else if (ev.line) setLine(ev.line)
            if (ev.failed) {
              const id = ev.failed.id
              const from = ev.failed.from.id
              setSorting(s => s && s.source.id === from ? (from === null ? undone(s, id) : pick(s, id)) : s)
            }
            if (!ev.saved) runSearch(queryNow.current, true)
            if (ev.saved || ev.failed) refresh(true)
            break
          case 'guide':
            pickTab(GUIDE_TABS.find((t) => t.id === ev.tab) ?? null)
            break
          case 'popup-hidden':
            providers.mover.forget()
            setLine(null)
            setSorting(null)
            cancelDrag()
            break
          case 'palette':
            expanded.current.clear()
            // Each opening starts at the root with an empty query, no tab and fresh lists.
            setPanel(null)
            providers.mover.forget()
            setLine(null)
            setSorting(null)
            cancelDrag()
            tabNow.current = null
            setTab(null)
            home()
            search.current?.focus()
            refresh()
            break
        }
      }),
    [back, cancelDrag, flash, go, home, pickTab, providers, refresh, runSearch],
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
      if (open && !dragging.current) refresh(true)
    }
    return () => {
      delete window.waypointChanged
    }
  }, [dragging, open, refresh])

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
    selectedNow.current = selected
  }, [current, selected])

  // 0.22: Sort goes on by itself; with none left it ends and says what it did.
  const sortRows = providers.rowsIn(sorting?.source.id ?? null)
  const sortRow = sorting ? sortRows.find(r => r.id === sorting.selected && !sorting.skipped.includes(r.id))
    ?? sortRows.find(r => !sorting.skipped.includes(r.id)) : undefined
  const sortOver = sorting?.source.id === null && sorting.selected !== null && !sortRow
  const selectSort = useCallback((id: number) => setSorting(s => s && pick(s, id)), [])
  const endSort = useCallback(() => {
    if (sorting) flash(sumUp(sorting))
    setSorting(null)
    runSearch(queryNow.current, true)
  }, [flash, runSearch, sorting])
  useEffect(() => {
    if (sortOver) endSort()
  }, [endSort, sortOver])
  const startSort = useCallback(() => {
    const first = providers.rowsIn(null)[0]
    setPanel(null)
    setSorting({ source: UNSORTED, selected: first?.id ?? null, filed: 0, skipped: [] })
  }, [providers])
  const browseSort = (source: BoxRef) => {
    if (source.id === sorting?.source.id) return
    const selected = providers.rowsIn(source.id)[0]?.id ?? null
    setSorting(s => s && { ...s, source, selected, skipped: [] })
  }
  const sortInto = useCallback(
    (box: BoxRef) => {
      if (!sortRow || sortRow.node_id === box.id) return
      if (sortRow.node_id === null) setSorting((s) => s && advance(s, sortRows, sortRow.id, false))
      file(`win:${sortRow.id}`, box)
    },
    [file, sortRow, sortRows],
  )
  const skip = useCallback(() => {
    if (sortRow) setSorting((s) => s && advance(s, sortRows, sortRow.id, true))
  }, [sortRow, sortRows])
  const undo = useCallback(() => {
    const m = providers.mover.undo()
    if (m) setSorting(s => s && s.source.id === m.from.id ? (m.from.id === null ? undone(s, m.id) : pick(s, m.id)) : s)
  }, [providers])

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

  /** 0.21: to another box, in Columns. */
  const goAt = useCallback(
    (next: BoxId, row: number) => {
      if (!board) return
      atNow.current = next
      setAt(next)
      setSelected(row)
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
      const cmd = e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey
      if (dragging.current) {
        // Esc puts the window back; nothing else moves the list under a drag.
        if (e.key === 'Escape') cancelDrag()
        e.preventDefault()
        return
      }
      if (switcher && cmd && e.key.toLowerCase() === 'z' && line?.undo) {
        e.preventDefault()
        undo()
        return
      }
      if (switcher && (cmd || (e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey)) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (!sorting) startSort()
        return
      }
      if (switcher && (/^[1-9]$/.test(e.key) || (sorting && !cmd && e.key === '0')) && (cmd || (sorting && !e.metaKey && !e.ctrlKey && !e.altKey))) {
        e.preventDefault()
        if (e.repeat) return // a key held down files one window, not all of them
        const box = e.key === '0' ? UNSORTED : providers.boxes()[Number(e.key) - 1]
        if (!box) flash(`There is no box ${e.key}`)
        else if (sorting) sortInto(box)
        else file(current?.item.key ?? '', box)
        return
      }
      if (sorting) {
        if (e.key === 'Escape') endSort()
        else if (e.key === 'ArrowRight' && !e.metaKey && sorting.source.id === null) skip()
        else if (sortRow && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
          const i = sortRows.indexOf(sortRow)
          selectSort(sortRows[moveSelection(i, e.key === 'ArrowUp' ? -1 : 1, sortRows.length)].id)
        } else if (e.metaKey && e.key.toLowerCase() !== 'k') return
        e.preventDefault()
        return
      }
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
    cancelDrag,
    current,
    dragging,
    endSort,
    file,
    flash,
    flat.length,
    guided,
    line,
    onClose,
    open,
    pickTab,
    providers,
    query,
    run,
    runSearch,
    selected,
    shown,
    selectSort,
    skip,
    sortRow,
    sortRows,
    sorting,
    sortInto,
    stack,
    startSort,
    switcher,
    tab,
    undo,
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

  const dragged = drag ? providers.moving(drag.key) : null
  const unsorted = switcher ? providers.unsorted() : 0

  return (
    <div
      className={switcher ? 'backdrop solo' : 'backdrop dock'}
      onMouseDown={(e) => {
        // A click on the hatched backdrop (not the palette) closes the palette.
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section className="shell" role="dialog" aria-label="Palette" data-dragging={drag ? '' : undefined}>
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
            readOnly={sorting !== null}
            spellCheck={false}
            value={sorting ? '' : query}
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
            placeholder={sorting ? 'Click a box to browse. Pick a window, then Move.' : guidedPlaceholder}
          />
          <span className="k">{switcher ? '⌃⌥ Space' : '⌘K'}</span>
        </div>
        <div className="body" ref={results} onPointerDown={onPointerDown}>
          {sorting ? (
            <Sort source={sorting.source} onBrowse={browseSort} rows={sortRows} selected={sortRow?.id} skipped={sorting.skipped} onPick={selectSort} boxes={providers.boxes()} onFile={sortInto} onSkip={skip} onEnd={endSort} />
          ) : board && song ? (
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
              onRun={run}
              drag={drag}
              onToggle={(id, key) => {
                if (!expanded.current.delete(id)) expanded.current.add(id)
                selectedKey.current = key
                setPanel(null)
                runSearch(queryNow.current, true)
              }}
              onSort={startSort}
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
        {drag && dragged && !board ? <Rail boxes={[...providers.boxes(), UNSORTED]} over={drag.over} from={dragged.from.id} /> : null}
        {shown && current ? (
          <ActionPanel title={current.item.title} actions={actions} selected={shown.sel} onRun={run} onRefuse={flash} />
        ) : null}
        {line ? (
          <p className="ps-line" role="status">
            <span>{line.text}</span>
            {line.undo ? <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={undo}>Undo <kbd>⌘Z</kbd></button> : null}
          </p>
        ) : null}
        {song && (sorting || !board) ? <Song song={song} line /> : null}
        <footer className="foot k">
          {sorting ? (
            <span>↑↓ select, 1–9 file, {sorting.source.id === null ? '→ skip' : '0 unsort'}</span>
          ) : (
            <>
              <span>{board ? 'arrows move' : '↑↓ move'}</span>
              {enter ? <span>↵ {enter.label}</span> : null}
              {current ? <span>⌘K actions</span> : null}
              {switcher && (!board || unsorted === 0) && query === '' ? <button type="button" className="k ps-start" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={startSort}>⌘S sort {unsorted}</button> : null}
            </>
          )}
          {switcher ? <span>⌘O waypoint</span> : null}
          {guided && atRoot && tab === null ? <span>tab pick</span> : null}
          <span>esc {sorting ? 'end' : leavesTab ? 'all tabs' : escLabel({ stack, query, panelOpen })}</span>
          <span className={backend === 'down' && !message ? 'status down' : 'status'}>{status}</span>
        </footer>
      </section>
      {dragged ? <p className="ps-ghost" ref={ghost} aria-hidden="true">{dragged.name}</p> : null}
    </div>
  )
}

// Cyber code: the first Cyber HUD with live terminal buffers inside its frames. The composition is the old one
// (VHS transport, extruded wordmark, Now panel, workspace deck, vertical tags, bottom readouts); the contents are
// code; and one command line along the bottom runs everything, whether a command is typed or its button is clicked.

import '@fontsource/tektur/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '@fontsource/vt323/400.css'
import './cyber.css'
import './top.css'
import './pages.css'
import './motion.css'

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { BUILD } from '../../../build'
import type { Group } from '../../../live/actions'
import { useCustomize, useThemed } from '../../customize'
import { SCREENS, isScreen, type Screen } from '../../demo'
import { Groups } from '../../nav/Nav'
import { SettingsPage } from '../../nav/SettingsPage'
import { useNav } from '../../nav/model'
import { Word } from '../../kit/Word'
import { WORDS } from '../../kit/wordmark'
import { useHub } from '../../kit/hub'
import { Moves, useMotion } from '../../kit/motion'
import { loadOf } from '../../kit/hubLive'
import { staleOf } from '../../kit/liveMore'
import { FOCUS_S, useTimer } from '../../kit/timer'
import { aboutOpen, guessTitle } from '../../kit/memory'
import type { VariantProps } from '../../types'
import { useDemo } from '../../useDemo'
import { CanvasZoom } from './Board'
import { CalendarPage } from './calendar'
import { CommandLine, type Entry } from './CommandLine'
import { execute, wordsFor } from './commands'
import { Control } from '../../control/Dock'
import { controlModel } from './Control'
import { UI, slot, tagsOf, type Canvas, type Ctx, type Ui } from './ctx'
import { liveMem } from './helpers'
import { InboxPage } from './inbox'
import { MapPage } from './map'
import { ModelsPage } from './models'
import { NotesPage } from './notes'
import { wait } from './ctx'
import { Spare } from './fx'
import { Tear } from './parts'
import { PrepPage } from './prep'
import { Search } from './Search'
import { DEFAULTS, ID, recall, remember } from './settings'
import { THEMES, themeOf, themeVars } from './themes'
import { TodayPage } from './today'
import { WorkspacesPage } from './workspaces'

const PAGES: Record<Screen, (p: { ctx: Ctx }) => React.JSX.Element> = { map: MapPage, today: TodayPage, workspaces: WorkspacesPage, notes: NotesPage, inbox: InboxPage, calendar: CalendarPage, prep: PrepPage, models: ModelsPage }

/** The data groups each page shows. */
const STALE: Record<Screen, Group[]> = {
  map: ['workspaces', 'week', 'todos'],
  today: ['todos', 'week', 'prep', 'workspaces'],
  workspaces: ['workspaces', 'todos'],
  notes: ['notes', 'todos'],
  inbox: ['mail'],
  calendar: ['week', 'prep'],
  prep: ['prep'],
  models: ['models'],
}

function firstScreen(initial: Screen, embed: boolean): Screen {
  try {
    // Alone in its own tab with no page asked for, it opens on the last one.
    if (embed || window.top !== window.self || new URLSearchParams(window.location.search).has('screen')) return initial
  } catch {
    return initial
  }
  const last = recall('page')
  return isScreen(last) ? last : initial
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** The focus timer as the old HUD's tape transport. */
function Transport({ ctx }: { ctx: Ctx }) {
  const t = useTimer(ctx.hub.timer)
  const fresh = !t.running && t.leftS === FOCUS_S
  const word = t.running ? 'PAUSE ❚❚' : fresh ? 'START ▶' : 'RESUME ▶'
  return (
    <div className="cc-vhs" role="group" aria-label="Focus timer">
      <button type="button" className="go" aria-label={`${t.running ? 'Pause' : fresh ? 'Start' : 'Resume'} the focus timer, ${mmss(t.leftS)} left`} onClick={() => ctx.run('focus')}>
        <Tear value={t.running}>{word}</Tear> <b>{mmss(t.leftS)}</b>
      </button>
      {!fresh && (
        <button type="button" onClick={() => ctx.run('focus reset')}>
          RESET
        </button>
      )}
      <small>{t.what ? `Focus: ${t.what}` : 'Focus timer'}</small>
    </div>
  )
}

export default function CyberCode({ initialScreen, embed, useData, theme: styleTheme, onTheme, style: layout }: VariantProps) {
  // Live, the shell owns the page and the style settings own the theme.
  const hosted = !!useData
  const [start] = useState(() => (hosted ? initialScreen : firstScreen(initialScreen, embed)))
  const d = (useData ?? useDemo)(start)
  const hub = useHub(d)
  const c = useThemed(useCustomize(ID, DEFAULTS), styleTheme, onTheme)
  const v = d.view
  const screen = d.state.screen
  const [ui, setUiState] = useState<Ui>(UI)
  const setUi = useCallback((p: Partial<Ui>) => setUiState((u) => ({ ...u, ...p })), [])
  // The order the to dos were first seen in; live, they arrive after the first paint.
  const [order, setOrder] = useState<string[]>([])
  const fresh = hub.todos.filter((t) => !order.includes(t.id))
  if (fresh.length) setOrder([...order, ...fresh.map((t) => t.id)])
  const [entries, setEntries] = useState<Entry[]>([])
  const [open, setOpen] = useState(false)
  /** The last line run, and its answer when the kit's status has none. */
  const [said, setSaid] = useState<{ cmd: string; text: string; bad: boolean; log: unknown } | null>(null)
  const cli = useRef<HTMLInputElement>(null)
  const [saver] = useState(() => slot<() => void>())
  const [board] = useState(() => slot<Canvas>())

  const todos = useMemo(() => {
    const byId = new Map(hub.todos.map((t) => [t.id, t]))
    return order.flatMap((id, i) => {
      const t = byId.get(id)
      return t ? [{ ...t, n: i + 1 }] : []
    })
  }, [hub.todos, order])
  const tags = useMemo(() => tagsOf(hub.workspaces, v.workspaces.map((w) => w.short)), [hub.workspaces, v.workspaces])
  const tag = useCallback((id: string) => tags[id] ?? id, [tags])

  /** Runs one line. Typed ones open the output when there is some to read; clicked ones stay quiet. */
  const run = (line: string, typed = false) => {
    const cmd = line.trim()
    if (!cmd) return
    if (/^clear$/i.test(cmd)) {
      setEntries([])
      setOpen(false)
      setSaid({ cmd: '', text: '', bad: false, log: d.state.log })
      return
    }
    // A page's name goes to that page, also when it is the one under Settings.
    if (isScreen(cmd.toLowerCase())) nav.leave()
    const r = execute(cmd, ctx) ?? undefined
    const out = r?.out ?? []
    // A key typed here by mistake is refused, and not kept in the history either.
    // Live, the Sheet's link is not kept or shown either.
    const shown = /^key\s+(?!rm\b)/i.test(cmd) ? 'key' : d.live && /^sheet\s/i.test(cmd) ? 'sheet' : cmd
    setEntries((e) => [...e, { cmd: shown, out: r?.bad ? [r.say] : out, bad: r?.bad }].slice(-40))
    setSaid({ cmd: typed ? '' : shown, text: r?.say ?? '', bad: !!r?.bad, log: d.state.log })
    if (out.length) setOpen(true)
    else if (typed) setOpen(false)
  }
  const ctx: Ctx = { d, hub, c, ui, setUi, run: (cmd) => run(cmd), todos, tag, saver, board }

  useEffect(() => {
    if (!embed && !hosted) remember('page', screen)
  }, [screen, embed, hosted])

  // `/` goes to the command line; Esc leaves a text field (the field's own Esc, if it has one, runs first).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      const field = el instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(el.tagName)
      if (e.key === 'Escape' && field) el.blur()
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || field || (el instanceof HTMLElement && el.closest('[role="dialog"]'))) return
      e.preventDefault()
      cli.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const words = useMemo(() => wordsFor(ctx), [hub.workspaces, hub.pages, todos, v.attempts, v.reviews, v.suggestions])
  const { closeSwitcher } = d
  const closeSearch = () => {
    setUi({ box: null })
    closeSwitcher()
  }

  const theme = themeOf(c.values.theme)
  const nav = useNav(d, hub.mail.filter((m) => hub.unread(m.id)).length)
  const model = controlModel(ctx, theme, layout)
  const wins = hub.workspaces.flatMap((w) => w.windows)
  const mem = liveMem(wins)
  const live = wins.filter((w) => w.status === 'open').length
  const backend = v.status.find((s) => s.name === 'Backend')
  const google = v.status.find((s) => s.name === 'Google sync')
  const label = nav.settings ? 'Settings' : (SCREENS.find((s) => s.id === screen)?.label ?? '')
  // A page whose data failed to reload says how old it is, once.
  const stale = STALE[screen].flatMap((g) => staleOf(d, g) ?? [])
  const own = said && (said.log === d.state.log || said.bad) && said.text
  const Page = PAGES[screen]
  const { moves, attrs } = useMotion(c.values.motion)
  const look = useMemo(() => ({ on: moves, look: theme }), [moves, theme])
  const word = WORDS[c.values.wordmark === 'full' ? 'full' : 'w']
  const style = { ...themeVars(THEMES[theme]), '--zoom': c.values.zoom / 100 } as CSSProperties
  return (
    <Moves value={look}>
    <div className="cc-root" {...attrs} data-theme={theme} data-bloom={c.values.bloom} style={style}>
      <header className="cc-top">
        <div>{c.values.timer && <Transport ctx={ctx} />}</div>
        <button type="button" className="cc-word" onClick={() => nav.go('today')} aria-label="Waypoint, open Today" title="Open Today">
          <Word shape={word} className="cc-word-fx" />
        </button>
        <div className="end">
          <button type="button" className="cc-pill" onClick={() => ctx.run('search')}>
            Search <kbd>⌘K</kbd>
          </button>
          <Control m={model} skin="cyco" nav={nav} page={SCREENS.find((s) => s.id === screen)?.label} className="cc-pill">
            Control
          </Control>
          {screen === 'map' && !nav.settings && <CanvasZoom ctx={ctx} view={ui.mapView} />}
          {screen === 'workspaces' && !nav.settings && <CanvasZoom ctx={ctx} view={ui.wsView} />}
        </div>
        <div className="cc-topnav">
          <Groups nav={nav} skin="cyco" />
        </div>
      </header>

      <aside className="cc-sidetag" aria-label="Page and time">
        <span className="bx">
          {label} · {v.now.weekLabel}
        </span>
        <span>{screen === 'map' || screen === 'today' ? v.now.weekRange : `${v.now.dateShort}  ${v.now.time}`}</span>
      </aside>

      <main className="cc-main" data-page={nav.settings ? 'settings' : screen}>
        {nav.settings ? <SettingsPage m={model} skin="cyco" d={d} nav={nav} art={<Spare scene="drive" />} /> : <Page ctx={ctx} />}
      </main>

      <footer className="cc-foot">
        <CommandLine
          input={cli}
          entries={entries}
          words={words}
          open={open}
          setOpen={setOpen}
          onRun={(t) => run(t, true)}
          last={said?.cmd ?? ''}
          say={own || (said?.log !== d.state.log || !said ? (d.state.status ?? '') : '')}
          bad={!!own && !!said?.bad}
        />
        <div className="cc-read">
          {loadOf(d, 'workspaces') === 'ready' ? (
            <>
              <span title={guessTitle(aboutOpen(wins))}>
                MEM <Tear value={mem}>{aboutOpen(wins)}{mem.toFixed(1)}</Tear> GB live
              </span>
              <span>
                WINDOWS <Tear value={live}>{live}</Tear> of {wins.length} open
              </span>
            </>
          ) : (
            <span>WINDOWS {wait(ctx, 'workspaces')}</span>
          )}
          {loadOf(d, 'models') === 'ready' ? (
            <span>
              TOKENS <Tear value={v.tokensTodayK}>{v.tokensTodayK}K</Tear> of <Tear value={d.state.capK}>{d.state.capK}K</Tear>
            </span>
          ) : (
            <span>TOKENS {wait(ctx, 'models')}</span>
          )}
          {stale.length > 0 && (
            <span>
              {stale[0].text}{' '}
              <button type="button" className="cc-cmd" onClick={() => stale.forEach((s) => s.retry())}>
                Retry
              </button>
            </span>
          )}
          <span className="g">{backend && !backend.ok ? <b className="hot">BACKEND DOWN</b> : google ? `GOOGLE ${d.live ? google.detail.toLowerCase() : `synced ${google.detail}`}` : ''}</span>
          <small>build {BUILD}{!d.live && ', signed in as —'}</small>
        </div>
      </footer>
      {d.state.switcherOpen && <Search key={ui.box ?? 'all'} ctx={ctx} onClose={closeSearch} />}
    </div>
    </Moves>
  )
}

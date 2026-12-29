// Terminal: one seamless grid from edge to edge, like a trading desk, near black with hairlines and no glow. It took the
// place of Cyber + Mono and Cyber + code in 0.19. The time is in seven segments, the pictures are dots that mean
// something, and one command line along the bottom runs everything, typed or clicked.

import '@fontsource/b612/400.css'
import '@fontsource/b612/700.css'
import '@fontsource/b612-mono/400.css'
import '@fontsource/b612-mono/700.css'
import '@fontsource/saira-semi-condensed/700.css'
import './frame.css'
import './pages.css'

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { BUILD } from '../../../build'
import type { Group } from '../../../live/actions'
import { useCustomize, useThemed } from '../../customize'
import { SCREENS, isScreen, type Screen } from '../../demo'
import { Groups } from '../../nav/Nav'
import { SettingsPage } from '../../nav/SettingsPage'
import { SyncPage } from '../../nav/SyncPage'
import { useNav } from '../../nav/model'
import { useHub } from '../../kit/hub'
import { Moves, useMotion, usePageIn } from '../../kit/motion'
import { staleOf } from '../../kit/liveMore'
import { FOCUS_S, useTimer } from '../../kit/timer'
import { aboutOpen, guessTitle } from '../../kit/memory'
import type { VariantProps } from '../../types'
import { useDemo } from '../../useDemo'
import { CalendarPage } from './calendar'
import { CommandLine, type Entry } from './CommandLine'
import { execute, wordsFor } from './commands'
import { Control } from '../../control/Dock'
import { ZoomNow } from '../../control/Zoom'
import { controlModel } from './Control'
import { UI, slot, tagsOf, wait, type Ctx, type Ui } from './ctx'
import { inPlace, liveMem } from './helpers'
import { InboxPage } from './inbox'
import { MapPage } from './map'
import { Wordmark } from './mark'
import { ModelsPage } from './models'
import { NotesPage } from './notes'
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

/** The 25 minute focus timer in the top bar. */
function Focus({ ctx }: { ctx: Ctx }) {
  const t = useTimer(ctx.hub.timer)
  const fresh = !t.running && t.leftS === FOCUS_S
  const word = t.running ? 'Pause' : fresh ? 'Start' : 'Resume'
  return (
    <span className="ex-bs" role="group" aria-label="Focus timer" title={t.what ? `Focus: ${t.what}` : 'Focus timer'}>
      <button type="button" className="ex-b" data-main aria-label={`${word} the focus timer, ${mmss(t.leftS)} left`} onClick={() => ctx.run('focus')}>
        {word} {mmss(t.leftS)}
      </button>
      {!fresh && (
        <button type="button" className="ex-b" onClick={() => ctx.run('focus reset')}>
          Reset
        </button>
      )}
    </span>
  )
}

export default function Exchange({ initialScreen, embed, useData, theme: styleTheme, onTheme, style: layout }: VariantProps) {
  // Live, the shell owns the page and the style settings own the theme.
  const hosted = !!useData
  const [start] = useState(() => (hosted ? initialScreen : firstScreen(initialScreen, embed)))
  const d = (useData ?? useDemo)(start)
  const every = useHub(d)
  const workspaces = useMemo(() => inPlace(every.workspaces), [every.workspaces])
  const hub = { ...every, workspaces }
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
  const ctx: Ctx = { d, hub, c, ui, setUi, run: (cmd) => run(cmd), todos, tag, saver }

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
  // A page whose data failed to reload says how old it is, once.
  const stale = STALE[screen].flatMap((g) => staleOf(d, g) ?? [])
  const own = said && (said.log === d.state.log || said.bad) && said.text
  const Page = PAGES[screen]
  const { moves, attrs } = useMotion(c.values.motion)
  const main = usePageIn<HTMLElement>(nav.over ?? screen, moves)
  const look = useMemo(() => ({ on: moves, look: theme }), [moves, theme])
  const style = themeVars(THEMES[theme]) as CSSProperties
  return (
    <Moves value={look}>
      <div className="ex-root" {...attrs} data-theme={theme} style={style}>
        <header className="ex-top">
          <button type="button" className="ex-word" onClick={() => nav.go('today')} aria-label="Waypoint, open Today" title="Open Today">
            <Wordmark key={c.values.wordmark} full={c.values.wordmark === 'full'} />
          </button>
          <Groups nav={nav} skin="grid" />
          <span className="end">
            {c.values.timer && <Focus ctx={ctx} />}
            <button type="button" className="ex-b" onClick={() => ctx.run('search')}>
              Search <kbd>⌘K</kbd>
            </button>
            <Control m={model} skin="grid" nav={nav} page={SCREENS.find((s) => s.id === screen)?.label} className="ex-b">
              Control
            </Control>
          </span>
        </header>

        <main ref={main} className="ex-main" data-page={nav.over ?? screen}>
          {nav.settings ? <SettingsPage m={model} skin="grid" d={d} nav={nav} /> : nav.sync ? <SyncPage skin="grid" theme={theme} d={d} nav={nav} /> : <Page ctx={ctx} />}
        </main>

        <footer className="ex-foot">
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
          <div className="ex-read">
            <b>
              {v.now.dateShort}, {v.now.time}
            </b>
            <span title={guessTitle(aboutOpen(wins))}>
              Memory{' '}
              {wait(ctx, 'workspaces') ?? (
                <Tear value={mem}>
                  {aboutOpen(wins)}
                  {mem.toFixed(1)} GB
                </Tear>
              )}
            </span>
            <span>
              Windows {wait(ctx, 'workspaces') ?? <Tear value={live}>{live} of {wins.length}</Tear>}
            </span>
            <span>
              Tokens {wait(ctx, 'models') ?? <Tear value={v.tokensTodayK}>{v.tokensTodayK}K of {d.state.capK}K</Tear>}
            </span>
            {stale.length > 0 && (
              <span>
                {stale[0].text}{' '}
                <button type="button" className="ex-lk" onClick={() => stale.forEach((s) => s.retry())}>
                  Retry
                </button>
              </span>
            )}
            <span className="end">{backend && !backend.ok ? <b className="hot">Backend down</b> : google ? `Google ${d.live ? google.detail.toLowerCase() : `synced ${google.detail}`}` : ''}</span>
            <ZoomNow />
            <span>Build {BUILD}{!d.live && ', signed in as —'}</span>
          </div>
        </footer>
        {d.state.switcherOpen && <Search key={ui.box ?? 'all'} ctx={ctx} onClose={closeSearch} />}
      </div>
    </Moves>
  )
}

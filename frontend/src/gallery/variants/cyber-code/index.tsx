// Cyber code: the first Cyber HUD with live terminal buffers inside its frames. The composition is the old one
// (VHS transport, extruded wordmark, Now panel, workspace deck, vertical tags, bottom readouts); the contents are
// code; and one command line along the bottom runs everything, whether a command is typed or its button is clicked.

import '@fontsource/tektur/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '@fontsource/vt323/400.css'
import './cyber.css'

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react'
import { parseTask } from '../../../tasks/parse'
import { useCustomize } from '../../customize'
import { SCREENS } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { HELP, IN_DRAFT, complete, parseCommand } from './commands'
import { liveMem, spark, tagOf, toMarkdown } from './helpers'
import { MapPage } from './map'
import { NotesPage } from './notes'
import { Tear, type Ctx, type Todo } from './parts'
import { DEFAULTS, THEMES, THEME_IDS, themeOf, themeVars, type Settings } from './themes'
import { TodayPage } from './today'

type Custom = ReturnType<typeof useCustomize<Settings>>
type Entry = { cmd: string; out: string[]; bad?: boolean }

function Control({ c }: { c: Custom }) {
  const pop = usePopover()
  const v = c.values
  const i = VARIANTS.findIndex((x) => x.meta.id === 'cyber-code')
  const next = VARIANTS[(i + 1) % VARIANTS.length].meta
  const theme = themeOf(v.theme)
  return (
    <div className="cc-control">
      <button {...pop.triggerProps} className="cc-pill">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="cc-pop">
          <div>
            <span className="k">Style</span>
            <a href={href({ v: next.id })}>Next: {next.name}</a>
          </div>
          <div>
            <span className="k">Theme</span>
            <button type="button" className="cc-pill" onClick={() => c.set('theme', THEME_IDS[(THEME_IDS.indexOf(theme) + 1) % THEME_IDS.length])}>
              {THEMES[theme].label}
            </button>
          </div>
          <div>
            <span className="k">Scanlines</span>
            <button type="button" role="switch" aria-checked={v.scanlines} className="cc-pill" onClick={() => c.set('scanlines', !v.scanlines)}>
              {v.scanlines ? 'On' : 'Off'}
            </button>
          </div>
          <div>
            <span className="k">Glow</span>
            <button type="button" className="cc-pill" onClick={() => c.set('bloom', v.bloom === 'full' ? 'soft' : 'full')}>
              {v.bloom === 'full' ? 'Full' : 'Soft'}
            </button>
          </div>
          <div>
            <span />
            <button type="button" className="cc-pill" disabled={c.isDefault} onClick={c.reset}>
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
  useEffect(() => input.current?.focus(), [])
  const rows = d.view.switcherRows
  return (
    <div className="cc-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="cc-switch" role="dialog" aria-label="Search">
        <label>
          <span className="osd">find ❯</span>
          <input ref={input} aria-label="Search workspaces, windows, to dos and commands" value={d.state.query} onChange={(e) => d.setQuery(e.target.value)} />
        </label>
        <ul role="listbox" aria-label="Results">
          {rows.map((r) => (
            <li key={r.index} role="presentation">
              {r.head && <div className="com">// {r.group.toLowerCase()}</div>}
              <button type="button" role="option" aria-selected={r.active} onClick={() => d.runRow(r.index)}>
                <span>{r.label}</span>
                <span className="com">{r.meta}</span>
              </button>
            </li>
          ))}
          {d.view.switcherAdd && (
            <li>
              <button type="button" aria-selected role="option" onClick={() => d.runRow(0)}>
                <span>Add to do: {d.view.switcherAdd}</span>
              </button>
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}

type LineProps = { input: RefObject<HTMLInputElement | null>; entries: Entry[]; words: string[]; open: boolean; setOpen: (o: boolean) => void; onRun: (cmd: string) => void; say: string; bad: boolean }

/** The command line: Enter runs, the arrows walk the history, Tab takes the completion, Esc closes the output. */
function CommandLine({ input, entries, words, open, setOpen, onRun, say, bad }: LineProps) {
  const [text, setText] = useState('')
  const [at, setAt] = useState<number | null>(null)
  const out = useRef<HTMLDivElement>(null)
  const past = entries.map((e) => e.cmd)
  const hint = complete(text, words)
  useEffect(() => {
    if (out.current) out.current.scrollTop = out.current.scrollHeight
  }, [entries, open])
  const walk = (by: number) => {
    const i = Math.min(past.length, Math.max(0, (at ?? past.length) + by))
    setAt(i === past.length ? null : i)
    setText(past[i] ?? '')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter') {
      if (text.trim()) onRun(text)
      setText('')
      setAt(null)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      walk(e.key === 'ArrowUp' ? -1 : 1)
    } else if (hint && (e.key === 'Tab' || (e.key === 'ArrowRight' && e.currentTarget.selectionStart === text.length)) && !e.shiftKey) {
      e.preventDefault()
      setText(hint)
    } else if (e.key === 'Escape') {
      if (open) setOpen(false)
      else e.currentTarget.blur()
    }
  }
  return (
    <div className="cc-cli">
      {open && (
        <div className="cc-out" role="region" aria-label="Command output">
          <button type="button" className="cc-pill" onClick={() => setOpen(false)}>
            Close
          </button>
          <div ref={out} tabIndex={0}>
            {entries.map((e, i) => (
              <div key={i}>
                <div>
                  <span className="osd">❯ </span>
                  {e.cmd}
                </div>
                {e.out.map((l, k) => (
                  <pre key={k} className={e.bad ? 'hot' : 'com'}>
                    {l}
                  </pre>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      <label className="osd" htmlFor="cc-cli">
        waypoint ❯
      </label>
      <span className="field">
        <span className="ghost" aria-hidden>
          <i>{text}</i>
          {hint?.slice(text.length)}
        </span>
        <input id="cc-cli" ref={input} value={text} placeholder="type a command, or help" autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} />
      </span>
      <span className={`say ${bad ? 'hot' : ''}`} role="status">
        <Tear value={say}>{say}</Tear>
      </span>
      <kbd title="Press / to type a command">/</kbd>
    </div>
  )
}

export default function CyberCode({ initialScreen }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize('cyber-code', DEFAULTS)
  const v = d.view
  const screen = IN_DRAFT.includes(d.state.screen) ? d.state.screen : null
  const [firstIds] = useState(() => v.todos.map((t) => t.id))
  const [texts, setTexts] = useState<Record<string, string>>({})
  const [entries, setEntries] = useState<Entry[]>([])
  const [open, setOpen] = useState(false)
  const [said, setSaid] = useState<{ text: string; bad: boolean; log: unknown } | null>(null)
  const cli = useRef<HTMLInputElement>(null)

  const byId = new Map(v.todos.map((t) => [t.id, t]))
  const todos: Todo[] = [...firstIds, ...d.state.added.map((t) => t.id)].flatMap((id, i) => {
    const t = byId.get(id)
    return t ? [{ ...t, n: i + 1 }] : []
  })
  const theme = themeOf(c.values.theme)

  /** Runs one command. Typed ones open the output when there is some to read; clicked ones stay quiet. */
  const run = (cmd: string, typed = false) => {
    const k = parseCommand(cmd, v.workspaces)
    let out: string[] = []
    let say = ''
    let bad = false
    const fail = (m: string) => {
      say = m
      out = [m]
      bad = true
    }
    const wsIndex = 'index' in k && k.index !== null ? k.index : d.state.wsIndex
    const ws = v.workspaces[wsIndex]
    switch (k.kind) {
      case 'empty':
        return
      case 'error':
        fail(k.message)
        break
      case 'help':
        say = 'Every command'
        out = HELP.map(([a, b]) => `${a.padEnd(26)}${b}`)
        break
      case 'clear':
        setEntries([])
        setOpen(false)
        setSaid({ text: '', bad: false, log: d.state.log })
        return
      case 'log':
        say = 'Recent actions'
        out = d.state.log.map((l) => `${l.time.padStart(8)}  ${l.verb} ${l.what}`)
        break
      case 'todos':
        say = `${v.doneCount.total - v.doneCount.done} open to dos`
        out = todos.map((t) => `${String(t.n).padStart(2)}  ${t.done ? '[x]' : '[ ]'} ${t.text.padEnd(32)}${t.wsName.padEnd(13)}${t.length.padEnd(6)}${t.when}`)
        break
      case 'search':
        d.openSwitcher()
        say = 'Search'
        break
      case 'focus':
        d.toggleFocus()
        break
      case 'play':
        d.togglePlay()
        say = `${v.nowPlaying.playing ? 'Paused' : 'Playing'} ${v.nowPlaying.title}`
        break
      case 'next':
        d.nextTrack()
        say = 'Next track'
        break
      case 'prev':
        d.prevTrack()
        say = 'Previous track'
        break
      case 'go':
        d.go(k.screen)
        say = `Opened ${SCREENS.find((s) => s.id === k.screen)?.label}`
        break
      case 'ws':
        d.selectWorkspace(k.index)
        d.go('map')
        say = `Selected ${ws.name}`
        break
      case 'wake':
      case 'sleep':
        d.selectWorkspace(wsIndex)
        if (k.kind === 'wake') d.openAll()
        else d.park()
        break
      case 'win': {
        const w = ws.windows[k.n - 1]
        if (!w) fail(`${ws.name} has ${ws.windows.length} windows`)
        else {
          d.selectWorkspace(wsIndex)
          d.flipWindow(ws.id, w.index)
        }
        break
      }
      case 'done':
      case 'timer': {
        const t = todos.find((x) => x.n === k.n)
        if (!t) fail(`no to do ${k.n}. todos lists them`)
        else if (k.kind === 'done') d.toggleTodo(t.id)
        else if (t.done) fail(`${t.text} is done`)
        else d.startTodo(t.id)
        break
      }
      case 'add': {
        const p = parseTask(k.text, v.workspaces.map((w, i) => ({ id: i + 1, name: w.name })), v.now.iso)
        if (p.ok) d.addTodo(k.text)
        else fail(p.error)
        break
      }
      case 'note': {
        const n = /^\d+$/.test(k.ref) ? v.notes[Number(k.ref) - 1] : v.notes.find((x) => x.title.toLowerCase().includes(k.ref.toLowerCase()))
        if (!n) fail(`no note "${k.ref}"`)
        else {
          d.selectNote(n.id)
          d.go('notes')
          say = `Opened ${n.title}`
        }
        break
      }
      case 'mode':
        d.setNoteMode(k.mode)
        d.go('notes')
        say = k.mode === 'edit' ? 'Showing the source' : 'Showing the preview'
        break
      case 'cap':
        if (k.up) d.capUp()
        else d.capDown()
        break
      case 'theme':
        c.set('theme', k.id)
        say = `${THEMES[k.id].label} theme`
        break
    }
    setEntries((e) => [...e, { cmd: cmd.trim(), out, bad }].slice(-40))
    setSaid(say ? { text: say, bad, log: d.state.log } : null)
    if (out.length && !bad) setOpen(true)
    else if (typed) setOpen(false)
  }

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || t.closest('input, textarea, [role="dialog"]')) return
      e.preventDefault()
      cli.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const words = useMemo(() => {
    const tags = v.workspaces.map((w) => tagOf(w.short))
    return [
      'help', 'map', 'today', 'notes', 'todos', 'log', 'search', 'clear', 'focus', 'play', 'pause', 'next', 'prev', 'edit', 'preview', 'cap +10', 'cap -10',
      ...THEME_IDS.map((t) => `theme ${t}`),
      ...['ws', 'wake', 'sleep'].flatMap((x) => tags.map((t) => `${x} ${t}`)),
      ...v.workspaces.flatMap((w) => w.windows.map((_, i) => `win ${tagOf(w.short)} ${i + 1}`)),
      ...v.notes.map((_, i) => `note ${i + 1}`),
      ...['done', 'timer'].flatMap((x) => v.todos.map((_, i) => `${x} ${i + 1}`)),
    ]
  }, [v.workspaces, v.notes, v.todos])

  const ctx: Ctx = {
    d,
    run: (cmd) => run(cmd),
    todos,
    noteText: texts[v.note.id] ?? toMarkdown(v.note.title, v.note.blocks),
    setNoteText: (t) => setTexts((m) => ({ ...m, [v.note.id]: t })),
  }
  const wins = v.workspaces.flatMap((w) => w.windows)
  const mem = liveMem(wins)
  const live = wins.filter((w) => w.mode === 'live').length
  const focus = v.focus
  const label = SCREENS.find((s) => s.id === d.state.screen)?.label ?? ''
  const fresh = said && said.log === d.state.log
  return (
    <div className="cc-root" data-theme={theme} data-scan={c.values.scanlines || undefined} data-bloom={c.values.bloom} style={themeVars(THEMES[theme]) as CSSProperties}>
      <header className="cc-top">
        <button type="button" className="cc-vhs" aria-label={focus.running ? `Stop focus timer, ${focus.left} left` : 'Start 25 minute focus timer'} onClick={() => run('focus')}>
          <span>
            <Tear value={focus.running}>{focus.running ? 'STOP ■' : 'START ▶'}</Tear> <b>{focus.left}</b>
          </span>
          <small>{focus.running && focus.what ? `Focus: ${focus.what}` : 'Focus timer'}</small>
        </button>
        <div className="mid">
          <button type="button" className="cc-word" onClick={() => run('map')} aria-label="Waypoint, go to Map">
            WAYPOINT
          </button>
          <nav aria-label="Pages">
            {IN_DRAFT.map((s) => (
              <button key={s} type="button" aria-current={d.state.screen === s ? 'page' : undefined} onClick={() => run(s)}>
                {SCREENS.find((x) => x.id === s)?.label}
              </button>
            ))}
          </nav>
        </div>
        <div className="end">
          <button type="button" className="cc-pill" onClick={d.openSwitcher}>
            Search <kbd>⌘K</kbd>
          </button>
          <Control c={c} />
        </div>
      </header>

      <aside className="cc-sidetag" aria-label="Page and place">
        <span className="bx">
          {label} · {v.now.weekLabel}
        </span>
        <span>{screen === 'notes' ? `${v.now.dateShort} ${v.now.time}` : v.now.place}</span>
      </aside>

      <main className="cc-main">
        {screen === 'map' && <MapPage ctx={ctx} />}
        {screen === 'today' && <TodayPage ctx={ctx} />}
        {screen === 'notes' && <NotesPage ctx={ctx} />}
        {!screen && (
          <div className="cc-none">
            <h1 className="cc-h1">{label}</h1>
            <p>This page is not in this draft.</p>
            <button type="button" className="cc-pill" onClick={() => run('map')}>
              Go to Map
            </button>
          </div>
        )}
      </main>

      <footer className="cc-foot">
        <CommandLine
          input={cli}
          entries={entries}
          words={words}
          open={open}
          setOpen={setOpen}
          onRun={(t) => run(t, true)}
          say={fresh ? said.text : (d.state.status ?? '')}
          bad={!!fresh && said.bad}
        />
        <div className="cc-read">
          <span>
            MEM <Tear value={mem}>{mem.toFixed(1)}</Tear> GB live
          </span>
          <span>
            WINDOWS <Tear value={live}>{live}</Tear> of {wins.length} open
          </span>
          <span>
            TOKENS <Tear value={v.tokensTodayK}>{v.tokensTodayK}K</Tear> of <Tear value={d.state.capK}>{d.state.capK}K</Tear>
          </span>
          <span className="spark" role="img" aria-label="Tokens per day, 14 days">
            {spark(v.tokens14d)}
          </span>
          <small>Workspaces, Inbox, Calendar, Prep and Models are not in this draft</small>
          <span className="stamp" aria-hidden>
            W
          </span>
        </div>
      </footer>
      {d.state.switcherOpen && <Switcher d={d} />}
    </div>
  )
}

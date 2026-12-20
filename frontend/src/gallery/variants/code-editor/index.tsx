// Code editor direction: Waypoint as a repo open in an editor, a faithful port of Style 1 "Code terminal"
// (the Orbital theme of the user's portfolio). Pages are files in the explorer and the tab bar, workspaces are
// folders, actions are inline lenses ("▸ open board"), a working terminal sits at the bottom, Cmd or Ctrl K
// opens the shared switcher, and the status bar carries the focus timer and the last action.

import '@fontsource/share-tech-mono/400.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import './code-editor.css'

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { parseTask } from '../../../tasks/parse'
import { useCustomize } from '../../customize'
import { asciiBar, type MailFilter, type Screen } from '../../demo'
import { NOTES, NOW, RUNS, STATS, WORKSPACES, type LogEntry, type WorkspaceId } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import {
  TAB_ORDER,
  describe,
  fileName,
  lineWidth,
  overdueReviews,
  page,
  repliesWaiting,
  stateGlyph,
  type Ctx,
  type Doc,
  type Line,
  type Seg,
  type Slot,
} from './doc'
import { HELP, parseCommand } from './terminal'
import { THEMES, themeVars, type ThemeId } from './themes'

/** Defaults reproduce the Style 1 screenshot: Orbital, 13 px, glow and scanlines on, split editor, terminal. */
const DEFAULTS = { theme: 'orbital', size: 13, glow: true, scanlines: true, split: true, terminal: true }
const SIZES = [12, 13, 14]
const BOXES = WORKSPACES.map((w, i) => ({ id: i + 1, name: w.name }))
const PREP = WORKSPACES.findIndex((w) => w.id === 'prep')
const PAGE_ROWS = TAB_ORDER.filter((id) => id !== 'workspaces')
const lc = (x: string) => x.toLowerCase()
const mm = (x: string) => x.padStart(5, '0')
const CH = 0.6 // JetBrains Mono's advance, in em: every code character sits on this grid.

type Out = { t: string; c: string }
type TermTab = 'terminal' | 'output' | 'problems'

function useWidth(ref: RefObject<HTMLDivElement | null>): number {
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

const cls = (c = '') => ['tk', ...c.split(' ').filter(Boolean).map((x) => `c-${x}`)].join(' ')

function SegSpan({ g, fixed }: { g: Seg; fixed: boolean }) {
  const style = fixed ? { width: `${Array.from(g.t).length * CH}em` } : undefined
  return <span className={cls(g.c)} style={style}>{g.t}</span>
}

/** Adjacent segments with the same action become one button. */
function groups(segs: Seg[]): { a: string; segs: Seg[] }[] {
  const out: { a: string; segs: Seg[] }[] = []
  for (const g of segs) {
    const a = g.a ?? ''
    const last = out[out.length - 1]
    if (last && a && last.a === a) last.segs.push(g)
    else out.push({ a, segs: [g] })
  }
  return out
}

function CodeLine({ line, n, ctx, act, slot }: { line: Line; n: number; ctx: Ctx; act: (a: string) => void; slot?: ReactNode }) {
  const fixed = !line.wrap
  const active = !!line.slot || line.s.some((g) => g.a)
  return (
    <div className={`ln${line.wrap ? ' wrap' : ''}${active ? ' act' : ''}${line.slot ? ' slot' : ''}`}>
      <span className="gn" aria-hidden="true">{n}</span>
      <span className="lc">
        {groups(line.s).map((grp, i) => {
          const spans = grp.segs.map((g, j) => <SegSpan key={j} g={g} fixed={fixed} />)
          if (!grp.a) return <Fragment key={i}>{spans}</Fragment>
          const info = describe(grp.a, ctx)
          return (
            <button key={i} type="button" className={`seg${grp.segs.some((g) => g.c?.includes('lens')) ? ' is-lens' : ''}`} onClick={() => act(grp.a)} aria-label={info.label} aria-pressed={info.pressed}>
              {spans}
            </button>
          )
        })}
        {slot}
      </span>
    </div>
  )
}

function Group({ doc, flex, ctx, act, slots }: { doc: Doc; flex: string; ctx: Ctx; act: (a: string) => void; slots: Record<Slot, ReactNode> }) {
  const cols = doc.fit ? Math.max(...doc.lines.map(lineWidth)) + 9 : 0
  return (
    <section className="grp" style={{ flex }} aria-label={doc.file}>
      <div className="crumbs chrome">{doc.crumbs}</div>
      <div className={doc.fit ? 'body fit' : 'body'} style={doc.fit ? ({ '--cols': cols } as CSSProperties) : undefined}>
        {doc.lines.map((l, i) => (
          <CodeLine key={i} line={l} n={i + 1} ctx={ctx} act={act} slot={l.slot ? slots[l.slot] : undefined} />
        ))}
      </div>
    </section>
  )
}

function Palette({ d }: { d: Demo }) {
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    input.current?.focus()
    return () => prev?.focus?.()
  }, [])
  useEffect(() => {
    list.current?.querySelector('.pal-row.on')?.scrollIntoView({ block: 'nearest' })
  }, [d.state.switcherIndex])
  const rows = d.view.switcherRows
  const add = d.view.switcherAdd
  return (
    <>
      <div className="pal-dim" aria-hidden="true" onClick={d.closeSwitcher} />
      <div className="pal chrome" role="dialog" aria-modal="true" aria-label="Search">
        <label className="pal-in">
          <span className="c-br">&gt;</span>
          <input ref={input} value={d.state.query} onChange={(e) => d.setQuery(e.target.value)} aria-label="Search pages, workspaces, windows, to dos, mail and commands" placeholder="pages, workspaces, windows, tabs, to dos, mail, commands" />
          <span className="c-dim">esc</span>
        </label>
        <div className="pal-list" ref={list}>
          {rows.map((r) => (
            <Fragment key={r.index}>
              {r.head && <div className="pal-g">{r.group}</div>}
              <button type="button" className={`pal-row${r.active ? ' on' : ''}`} aria-current={r.active || undefined} onClick={() => d.runRow(r.index)}>
                <span>{r.label}</span>
                <span className="pm">{r.meta}</span>
              </button>
            </Fragment>
          ))}
          {add && (
            <button type="button" className="pal-row on" onClick={() => d.runRow(0)}>
              <span>Add a to do: {add}</span>
              <span className="pm">↵</span>
            </button>
          )}
        </div>
        <div className="pal-ft">
          <span>↑↓ move</span>
          <span>↵ open</span>
          <span>esc close</span>
          <span className="sp" />
          <span>{add ? 'no match' : `${rows.length} results`}</span>
        </div>
      </div>
    </>
  )
}

export default function CodeEditor({ initialScreen }: VariantProps) {
  const d = useDemo(initialScreen)
  const cz = useCustomize('code-editor', DEFAULTS)
  const pop = usePopover()
  const rootRef = useRef<HTMLDivElement>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const termInput = useRef<HTMLInputElement>(null)
  const width = useWidth(rootRef)
  const narrow = width > 0 && width < 720
  const compact = !narrow && width > 0 && width < 1360

  const theme = THEMES[cz.values.theme as ThemeId] ?? THEMES.orbital
  const size = SIZES.includes(cz.values.size) ? cz.values.size : 13
  const { split, terminal, glow, scanlines } = cz.values

  const [closed, setClosed] = useState<Screen[]>([])
  const [emptyFor, setEmptyFor] = useState<Screen | null>(null)
  const [open, setOpen] = useState({ pages: true, workspaces: true, notes: false })
  const [drawer, setDrawer] = useState(false)
  const [termTab, setTermTab] = useState<TermTab>('terminal')
  const [cmd, setCmd] = useState('')
  const [out, setOut] = useState<Out[]>([])
  const [clearedAt, setClearedAt] = useState<LogEntry | null>(null)
  const [todoText, setTodoText] = useState('')
  const [wsTodoText, setWsTodoText] = useState('')

  const screen = d.state.screen
  const v = d.view
  const ctx: Ctx = { view: v, state: d.state, narrow }
  const empty = emptyFor === screen
  const pg = page(screen, ctx)
  const tabs = TAB_ORDER.filter((id) => !closed.includes(id) || (id === screen && !empty))

  const go = (s: Screen) => {
    setClosed((c) => c.filter((x) => x !== s))
    setEmptyFor(null)
    setDrawer(false)
    d.go(s)
  }
  const openWs = (i: number) => {
    setClosed((c) => c.filter((x) => x !== 'workspaces'))
    setEmptyFor(null)
    setDrawer(false)
    d.openWorkspace(i)
  }
  const openNote = (id: string) => {
    d.selectNote(id)
    go('notes')
  }
  const closeTab = (id: Screen) => {
    const i = tabs.indexOf(id)
    const rest = tabs.filter((x) => x !== id)
    setClosed((c) => [...c.filter((x) => x !== id), id])
    if (id !== screen) return
    if (rest.length) d.go(tabs[i + 1] ?? tabs[i - 1])
    else setEmptyFor(id)
  }

  const act = (a: string) => {
    const [k, x, y] = a.split(':')
    switch (k) {
      case 'go': return go(x as Screen)
      case 'ws': return openWs(Number(x))
      case 'todo': return d.toggleTodo(x)
      case 'focus': return d.toggleFocus()
      case 'play': return d.togglePlay()
      case 'prev': return d.prevTrack()
      case 'next': return d.nextTrack()
      case 'spotify': return d.openSpotify()
      case 'parkPrep':
        d.selectWorkspace(PREP)
        return d.park()
      case 'openAll': return d.openAll()
      case 'park': return d.park()
      case 'fileHere': return d.fileHere()
      case 'flip': return d.flipWindow(x as WorkspaceId, Number(y))
      case 'mail': return d.selectMail(x)
      case 'filter': return d.setMailFilter(x as MailFilter)
      case 'saveDraft': return d.saveDraft()
      case 'week': return x === '0' ? d.thisWeek(d.state.weekOffset) : x.startsWith('-') ? d.prevWeek() : d.nextWeek()
      case 'review': return d.review(a.slice('review:'.length))
      case 'note': return openNote(x)
      case 'cycle': return d.cycleModel(a.slice('cycle:'.length))
      case 'capDown': return d.capDown()
      case 'capUp': return d.capUp()
    }
  }

  // ---- terminal

  const say = (lines: Out[]) => {
    setOut(lines)
    setTermTab('terminal')
  }
  const run = () => {
    const c = parseCommand(cmd)
    const echo = { t: `❯ ${cmd.trim()}`, c: 'txt' }
    setCmd('')
    switch (c.kind) {
      case 'empty': return
      case 'help': return say([echo, ...HELP.map((t) => ({ t: `  ${t}`, c: 'dim' }))])
      case 'clear':
        setClearedAt(d.state.log[0] ?? null)
        return say([])
      case 'focus':
        d.toggleFocus()
        return say([echo, { t: v.focus.running ? '  focus stopped' : '  focus started, 25 min', c: 'str' }])
      case 'go':
        go(c.screen)
        return say([echo, { t: `  opened ${fileName(c.screen, d.state)}`, c: 'str' }])
      case 'ws':
        openWs(c.index)
        return say([echo, { t: `  opened ${WORKSPACES[c.index].id}.ws`, c: 'str' }])
      case 'add': {
        const p = parseTask(c.text, BOXES, NOW.iso)
        d.addTodo(c.text)
        return say([echo, p.ok ? { t: `  added "${p.task.title}"`, c: 'str' } : { t: `  ${p.error}`, c: 'hot' }])
      }
      case 'error': return say([echo, { t: `  ${c.message}`, c: 'hot' }])
    }
  }
  const log = d.state.log
  const cut = clearedAt ? log.indexOf(clearedAt) : -1
  const logShown = [...(cut >= 0 ? log.slice(0, cut) : log)].reverse()
  const problems = v.todos.filter((t) => t.urgent && !t.done)

  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [logShown.length, out, termTab, terminal])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === '`') {
        e.preventDefault()
        if (!terminal) cz.set('terminal', true)
        setTermTab('terminal')
        window.requestAnimationFrame(() => termInput.current?.focus())
      } else if (e.key === 'Escape' && drawer) setDrawer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [terminal, drawer, cz])

  // ---- inline inputs inside the files

  const ws = v.workspace
  const addHere = (text: string) => {
    const t = text.trim()
    if (!t) return
    d.addTodo(t.includes('#') ? t : `${t} #${ws.name}`)
    setWsTodoText('')
  }
  const slots: Record<Slot, ReactNode> = {
    addTodo: (
      <input className="slot-in" value={todoText} onChange={(e) => setTodoText(e.target.value)} aria-label="Add a to do"
        placeholder="add a to do: title #research fri 90m !" spellCheck={false}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && todoText.trim()) {
            d.addTodo(todoText.trim())
            setTodoText('')
          }
        }} />
    ),
    addWsTodo: (
      <input className="slot-in" value={wsTodoText} onChange={(e) => setWsTodoText(e.target.value)} aria-label={`Add a to do to ${ws.name}`}
        placeholder={`add a to do here (#${ws.id})`} spellCheck={false} onKeyDown={(e) => e.key === 'Enter' && addHere(wsTodoText)} />
    ),
    reply: (
      <textarea className="slot-ta" value={v.mail.draft} rows={3} aria-label={`Reply to ${v.mail.from}`} placeholder="write a reply"
        onChange={(e) => d.setDraft(v.mail.id, e.target.value)} />
    ),
    addEvent: (
      <>
        <input className="slot-in" value={d.state.eventText} onChange={(e) => d.setEventText(e.target.value)} aria-label="Add an event in plain words"
          placeholder="lunch with lab friday 12:30" spellCheck={false} onKeyDown={(e) => e.key === 'Enter' && d.addEvent()} />
        <button type="button" className="seg is-lens slot-btn" onClick={d.addEvent}>
          <span className="tk c-lens">▸ add event</span>
        </button>
      </>
    ),
  }

  // ---- layout

  const np = v.nowPlaying
  const waiting = repliesWaiting(ctx)
  const badge = (id: Screen) => (id === 'inbox' ? waiting : id === 'prep' ? overdueReviews(ctx) : 0)
  const rootCls = [
    'v-code-editor', `theme-${theme.id}`, glow && 'glow', narrow && 'narrow', compact && 'compact', drawer && 'drawer-open',
  ].filter(Boolean).join(' ')
  const rootStyle = { ...themeVars(theme), '--fs': `${size}px` } as CSSProperties
  const showG2 = !!pg.g2 && split
  const status = d.state.status

  const toggle = (k: keyof typeof open) => setOpen((o) => ({ ...o, [k]: !o[k] }))
  const check = (on: boolean) => (on ? '[x]' : '[ ]')

  return (
    <div ref={rootRef} className={rootCls} style={rootStyle}>
      <header className="hd chrome">
        {narrow && (
          <button type="button" className="hd-menu" aria-expanded={drawer} aria-label="Explorer" onClick={() => setDrawer((o) => !o)}>☰</button>
        )}
        <span className="glw c-hot" aria-hidden="true">◆</span>
        <span className="hd-path">~/waypoint</span>
        <span className="sp" />
        <button type="button" className="hd-search" onClick={d.openSwitcher} aria-keyshortcuts="Control+K Meta+K">
          <span>&gt; search{narrow ? '' : ' or run a command'}</span>
          <span className="kbd">⌘K</span>
        </button>
        <span className="sp" />
        <button className="hd-cp" {...pop.triggerProps}>{narrow ? '[+]' : 'Control Panel [+]'}</button>
        <span className="hd-mem">{STATS.memoryGb.toFixed(1)}G / 16G</span>
      </header>

      <aside className="ex chrome" aria-label="Explorer">
        <div className="ex-tree">
          <div className="ex-root">~/waypoint</div>
          <button type="button" className="ex-sec" aria-expanded={open.pages} onClick={() => toggle('pages')}>{open.pages ? '▾' : '▸'} pages</button>
          {open.pages && PAGE_ROWS.map((id) => {
            const on = screen === id && !empty
            const n = badge(id)
            return (
              <button type="button" key={id} className={`exrow${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => go(id)}>
                <span className="ic">{on ? '▸' : ''}</span>
                <span className="nm">{fileName(id, d.state)}</span>
                {n > 0 && <span className="badge" aria-label={id === 'inbox' ? `${n} need a reply` : `${n} review late`}>{n}</span>}
              </button>
            )
          })}
          <button type="button" className="ex-sec gap" aria-expanded={open.workspaces} onClick={() => toggle('workspaces')}>{open.workspaces ? '▾' : '▸'} workspaces</button>
          {open.workspaces && v.workspaces.map((w, i) => {
            const on = screen === 'workspaces' && d.state.wsIndex === i && !empty
            return (
              <button type="button" key={w.id} className={`exrow${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => openWs(i)}
                aria-label={`${w.name}, ${w.state.toLowerCase()}, ${w.windows.length} windows`}>
                <span className="ic dot" style={{ color: `var(--w-${w.id})` }}>{stateGlyph(w)}</span>
                <span className="nm">{w.id}/</span>
                <span className="cnt">{w.windows.length}</span>
              </button>
            )
          })}
          <button type="button" className="ex-sec gap" aria-expanded={open.notes} onClick={() => toggle('notes')}>{open.notes ? '▾' : '▸'} notes</button>
          {open.notes && [...new Set(NOTES.map((n) => n.folder))].map((f) => (
            <Fragment key={f}>
              <div className="ex-folder">{lc(f)}/</div>
              {NOTES.filter((n) => n.folder === f).map((n) => {
                const on = screen === 'notes' && d.state.noteId === n.id && !empty
                return (
                  <button type="button" key={n.id} className={`exrow sub${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => openNote(n.id)}>
                    <span className="ic">{on ? '▸' : ''}</span>
                    <span className="nm">{n.id}.md</span>
                  </button>
                )
              })}
            </Fragment>
          ))}
        </div>
        <div className="ex-np">
          <div className="c-dim">♪ now playing</div>
          <div className="c-br">{lc(np.title)}</div>
          <div className="c-dim">{lc(np.artist)} · {lc(np.album)}</div>
          <div className="np-bar">{mm(np.pos)} {asciiBar(np.progress, 10, '█', '░').slice(1, -1)} {mm(np.length)}</div>
          <div className="np-ctl">
            <button type="button" onClick={d.prevTrack} aria-label="Previous track">|◀</button>
            <button type="button" onClick={d.togglePlay} aria-label={np.playing ? 'Pause' : 'Play'}>{np.playing ? '❚❚' : '▶'}</button>
            <button type="button" onClick={d.nextTrack} aria-label="Next track">▶|</button>
            <span className="sp" />
            <button type="button" className="c-br" onClick={d.openSpotify}>open spotify</button>
          </div>
        </div>
        <div className="ex-foot">
          <button type="button" onClick={() => {
            if (!terminal) cz.set('terminal', true)
            say([{ t: '❯ contact', c: 'txt' }, { t: '  timothyhsu.dev', c: 'link' }])
            setDrawer(false)
          }}>contact</button>
          <button type="button" onClick={() => {
            setDrawer(false)
            pop.setOpen(true)
          }}>settings</button>
        </div>
      </aside>

      <main className="main">
        <nav className="tabs chrome" aria-label="Open files">
          {tabs.map((id) => {
            const on = id === screen && !empty
            const f = fileName(id, d.state)
            return (
              <div key={id} className={`tab${on ? ' on' : ''}`}>
                <button type="button" className="tab-go" aria-current={on ? 'page' : undefined} onClick={() => go(id)}>
                  <span className="tab-ic" style={id === 'workspaces' ? { color: `var(--w-${ws.id})` } : undefined} aria-hidden="true">{id === 'workspaces' ? '◧' : '◇'}</span>
                  {f}
                </button>
                <button type="button" className="tab-x" aria-label={`Close ${f}`} onClick={() => closeTab(id)}>×</button>
              </div>
            )
          })}
        </nav>
        <div className="groups">
          {empty ? (
            <section className="grp" style={{ flex: '1 1 0' }} aria-label="No file open">
              <div className="crumbs chrome">waypoint</div>
              <div className="body">
                <CodeLine n={1} ctx={ctx} act={act} line={{ s: [{ t: '// no file open. pick a page in the explorer, or press ⌘K', c: 'com' }] }} />
                <CodeLine n={2} ctx={ctx} act={act} line={{ s: [{ t: '▸ open map.wp', c: 'lens', a: 'go:map' }, { t: '   ' }, { t: '▸ open today.md', c: 'lens', a: 'go:today' }] }} />
              </div>
            </section>
          ) : (
            <>
              <Group doc={pg.g1} flex={showG2 ? `${pg.ratio} 1 0` : '1 1 0'} ctx={ctx} act={act} slots={slots} />
              {showG2 && pg.g2 && <Group doc={pg.g2} flex="1 1 0" ctx={ctx} act={act} slots={slots} />}
            </>
          )}
        </div>

        {terminal && (
          <section className="term" aria-label="Terminal">
            <div className="term-tabs chrome" role="tablist" aria-label="Panel">
              {(['terminal', 'output', 'problems'] as TermTab[]).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={termTab === t} className={termTab === t ? 'on' : ''} onClick={() => setTermTab(t)}>
                  {t}{t === 'problems' && <span className="c-hot"> {problems.length}</span>}
                </button>
              ))}
              <span className="sp" />
              <button type="button" onClick={() => { setClearedAt(log[0] ?? null); setOut([]) }}>clear</button>
              <button type="button" aria-label="Hide terminal" onClick={() => cz.set('terminal', false)}>✕</button>
            </div>
            <div className="term-log" ref={logRef} role="tabpanel" aria-label={termTab}>
              {termTab === 'terminal' && (
                <>
                  {logShown.map((e, i) => (
                    <div className="tl" key={`${e.time}-${i}-${e.what}`}>
                      <span className="c-dim">{lc(e.time).padStart(8)}</span>  <span className="c-key">{lc(e.verb).padEnd(8)}</span> <span className="c-txt">{lc(e.what)}</span>
                    </div>
                  ))}
                  {out.map((o, i) => <div className={`tl c-${o.c}`} key={`o${i}`}>{o.t}</div>)}
                </>
              )}
              {termTab === 'output' && (
                <>
                  <div className="tl c-com">// model runs today, from runs.log</div>
                  {RUNS.map((r) => (
                    <div className="tl" key={r.time}>
                      <span className="c-dim">{lc(r.time).padStart(8)}</span>  <span className="c-txt">{lc(r.job).padEnd(14)}</span><span className="c-str">{lc(r.via).padEnd(9)}</span><span className="c-num">{r.tokens} tokens</span>
                    </div>
                  ))}
                </>
              )}
              {termTab === 'problems' && (
                problems.length ? problems.map((t) => (
                  <div className="tl" key={t.id}>
                    <button type="button" className="seg" onClick={() => go('today')}>
                      <span className="c-hot">!</span> <span className="c-dim">today.md</span>  <span className="c-txt">{lc(t.text)}, due {lc(t.when)}</span>
                    </button>
                  </div>
                )) : <div className="tl c-str">no problems: nothing urgent is open</div>
              )}
            </div>
            <label className="prompt">
              <span className="glw c-br">tim@waypoint ~ ❯</span>
              <input ref={termInput} value={cmd} onChange={(e) => setCmd(e.target.value)} spellCheck={false} autoComplete="off"
                aria-label="Command" placeholder={narrow ? 'help · today · ws research' : 'type a command: today · inbox · ws research · focus · help'}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    run()
                  }
                }} />
              <span className="chrome c-dim run">↵ run</span>
            </label>
          </section>
        )}
      </main>

      <footer className="sbar chrome">
        <span className="sb sb-root">◆ Waypoint</span>
        <span className="sb wide">⎇ prototype</span>
        <button type="button" className="sb" onClick={() => go('inbox')}><span className="c-hot">✉ {waiting}</span>{narrow ? '' : ' need a reply'}</button>
        <button type="button" className="sb" onClick={d.toggleFocus} aria-pressed={v.focus.running}>
          <span className="c-br">⏱ {mm(v.focus.left)}</span> {v.focus.running ? 'stop focus' : 'start focus'}
        </button>
        <button type="button" className="sb wide" onClick={d.togglePlay} aria-label={`${np.playing ? 'Pause' : 'Play'} ${np.title}`}>♪ {lc(np.title)} {mm(np.pos)}</button>
        {status && <span className="sb sb-status wide" role="status">› {lc(status)}</span>}
        <span className="sp" />
        <button type="button" className="sb wide" onClick={() => go('models')}>tokens {STATS.tokensToday} / {d.state.capK}K</button>
        <span className="sb wide">UTF-8</span>
        <button type="button" className="sb wide" onClick={() => pop.setOpen(true)}>{theme.label}</button>
        <span className="sb wide c-fg">{lc(NOW.dateShort)}  {lc(NOW.time)}</span>
      </footer>

      {pop.open && (
        <div className="cp chrome" {...pop.panelProps}>
          <div className="cp-h">// theme</div>
          {(Object.keys(THEMES) as ThemeId[]).map((id) => (
            <button type="button" key={id} className={`cp-row${theme.id === id ? ' on' : ''}`} aria-pressed={theme.id === id} onClick={() => cz.set('theme', id)}>
              <span>{theme.id === id ? '●' : '○'}</span>{id}.json
            </button>
          ))}
          <div className="cp-h">// text size</div>
          <div className="cp-inline">
            {SIZES.map((n) => (
              <button type="button" key={n} className={`cp-row${size === n ? ' on' : ''}`} aria-pressed={size === n} onClick={() => cz.set('size', n)}>
                {size === n ? `[${n}]` : ` ${n} `}
              </button>
            ))}
            <span className="c-dim">px</span>
          </div>
          <div className="cp-h">// effects</div>
          <button type="button" className="cp-row" aria-pressed={glow} onClick={() => cz.set('glow', !glow)}><span>{check(glow)}</span>glow</button>
          <button type="button" className="cp-row" aria-pressed={scanlines} onClick={() => cz.set('scanlines', !scanlines)}><span>{check(scanlines)}</span>crt scanlines</button>
          <div className="cp-h">// panels</div>
          <button type="button" className="cp-row" aria-pressed={split} onClick={() => cz.set('split', !split)}><span>{check(split)}</span>split editor</button>
          <button type="button" className="cp-row" aria-pressed={terminal} onClick={() => cz.set('terminal', !terminal)}><span>{check(terminal)}</span>terminal <span className="c-dim">ctrl `</span></button>
          <button type="button" className="cp-reset" onClick={cz.reset} disabled={cz.isDefault}>▸ reset to defaults</button>
        </div>
      )}

      {d.state.switcherOpen && <Palette d={d} />}
      {narrow && drawer && <div className="ex-dim" aria-hidden="true" onClick={() => setDrawer(false)} />}
      {scanlines && <div className="crt" aria-hidden="true" />}
    </div>
  )
}

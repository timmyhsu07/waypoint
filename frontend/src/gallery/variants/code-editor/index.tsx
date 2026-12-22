// Code editor direction: Waypoint as a repo open in an editor, a faithful port of Style 1 "Code terminal"
// (the Orbital theme of the user's portfolio). Pages are files in the explorer and the tab bar, workspaces are
// folders, actions are CodeLens rows and inline lenses ("▸ open board"), changes this session show in the git
// gutter, what needs attention is in Problems, a working terminal takes a command for every action, Cmd or
// Ctrl K opens the switcher (">" turns it into the command palette), and the status bar carries the timers.

import '@fontsource/share-tech-mono/400.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import './code-editor.css'

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { parseTask } from '../../../tasks/parse'
import { useCustomize } from '../../customize'
import { asciiBar, problemTitle, type MailFilter, type Screen } from '../../demo'
import { LOG, NOTES, NOW, RUNS, STATS, WORKSPACES, type LogEntry, type TabMode, type WorkspaceId } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { BOXES, execute, parseHint, type Out } from './commands'
import {
  TAB_ORDER,
  describe,
  fileName,
  lineWidth,
  overdueReviews,
  page,
  peek,
  problems as findProblems,
  repliesWaiting,
  stateGlyph,
  type Ctx,
  type Doc,
  type Line,
  type Seg,
  type Slot,
  type Ui,
} from './doc'
import { DEFAULT_PANELS, type Panels } from './lib'
import { noteTree, seedText, toggleCheck } from './notes'
import { COMMANDS, parseCommand } from './terminal'
import { THEMES, THEME_IDS, swatch, themeVars, type ThemeId } from './themes'

/** Defaults reproduce the Style 1 screenshot: Orbital, 13 px, glow and scanlines on, split editor, terminal;
 * of the Map's panels, Stats, Tokens, Now playing and Status are on (the terminal already is the log). */
const DEFAULTS = {
  theme: 'orbital', size: 13, glow: true, scanlines: true, split: true, terminal: true,
  pStats: DEFAULT_PANELS.stats, pTokens: DEFAULT_PANELS.tokens, pPlaying: DEFAULT_PANELS.playing, pStatus: DEFAULT_PANELS.status, pLog: DEFAULT_PANELS.log,
}
const SIZES = [12, 13, 14]
const PANEL_ROWS: [keyof typeof DEFAULTS, string][] = [['pStats', 'stats'], ['pTokens', 'tokens'], ['pPlaying', 'now playing'], ['pStatus', 'status'], ['pLog', 'log']]
const PAGE_ROWS = TAB_ORDER.filter((id) => id !== 'workspaces')
const KIND_GLYPH: Record<string, string> = { workspace: '◧', window: '▭', tab: '⊡', todo: '☐', mail: '✉', command: '›' }
const lc = (x: string) => x.toLowerCase()
const mm = (x: string) => x.padStart(5, '0')
const CH = 0.6 // JetBrains Mono's advance, in em: every code character sits on this grid.

type Item = { kind: 'log'; e: LogEntry } | { kind: 'out'; t: string; c: string }
type TermTab = 'terminal' | 'output' | 'problems'
type PeekAt = { h: string; x: number; y: number; up: boolean }
type OnPeek = (h: string | null, el?: HTMLElement) => void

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

function SegSpan({ g, fixed, onPeek }: { g: Seg; fixed: boolean; onPeek?: OnPeek }) {
  const style = fixed ? { width: `${Array.from(g.t).length * CH}em` } : undefined
  const hov = g.h && onPeek ? { onMouseEnter: (e: React.MouseEvent<HTMLElement>) => onPeek(g.h!, e.currentTarget), onMouseLeave: () => onPeek(null) } : {}
  // Urgent text may be a filled block (themes.ts hotFill): keep the padding out of it, and bars and blanks unfilled.
  if (g.c === 'hot') {
    const text = g.t.trim()
    if (!/[^▓░█]/.test(text)) return <span className={cls('heat')} style={style} {...hov}>{g.t}</span>
    const at = g.t.indexOf(text)
    return <span className="tk" style={style} {...hov}>{g.t.slice(0, at)}<span className="c-hot">{text}</span>{g.t.slice(at + text.length)}</span>
  }
  return <span className={cls(g.c)} style={style} {...hov}>{g.t}</span>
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

type LineProps = { line: Line; n: number | null; ctx: Ctx; act: (a: string) => void; slot?: ReactNode; onPeek: OnPeek }

function CodeLine({ line, n, ctx, act, slot, onPeek }: LineProps) {
  const fixed = !line.wrap && !line.lens
  const active = !!line.slot || line.s.some((g) => g.a)
  const lnCls = ['ln', line.wrap && 'wrap', active && 'act', line.slot && 'slot', line.lens && 'lensln'].filter(Boolean).join(' ')
  return (
    <div className={lnCls} data-id={line.id}>
      <span className={`gn${line.mark ? ` mk-${line.mark}` : ''}`} aria-hidden="true">{n ?? ''}</span>
      {line.mark && <span className="sr">{line.mark === 'add' ? 'added' : 'changed'} this session: </span>}
      <span className="lc">
        {groups(line.s).map((grp, i) => {
          if (!grp.a) return <Fragment key={i}>{grp.segs.map((g, j) => <SegSpan key={j} g={g} fixed={fixed} onPeek={onPeek} />)}</Fragment>
          const info = describe(grp.a, ctx)
          const h = grp.segs.find((g) => g.h)?.h
          const isLens = grp.segs.some((g) => g.c?.includes('lens'))
          const tap = grp.segs.some((g) => g.c?.includes('tap'))
          const peekProps = h
            ? {
                onMouseEnter: (e: React.MouseEvent<HTMLElement>) => onPeek(h, e.currentTarget),
                onMouseLeave: () => onPeek(null),
                onFocus: (e: React.FocusEvent<HTMLElement>) => onPeek(h, e.currentTarget),
                onBlur: () => onPeek(null),
              }
            : {}
          return (
            <button key={i} type="button" className={`seg${isLens ? ' is-lens' : ''}${tap ? ' tap' : ''}`} onClick={() => act(grp.a)}
              aria-label={info.label} aria-pressed={info.pressed} aria-expanded={info.expanded} {...peekProps}>
              {grp.segs.map((g, j) => <SegSpan key={j} g={g} fixed={fixed} />)}
            </button>
          )
        })}
        {slot}
      </span>
    </div>
  )
}

/** The note's markdown as an editor: highlighted lines with a transparent textarea over them (same grid). */
function NoteSource({ lines, text, onChange, ctx, act, onPeek }: { lines: Line[]; text: string; onChange: (t: string) => void; ctx: Ctx; act: (a: string) => void; onPeek: OnPeek }) {
  return (
    <div className="src">
      {lines.map((l, i) => <CodeLine key={i} line={l} n={i + 1} ctx={ctx} act={act} onPeek={onPeek} />)}
      <textarea className="src-ta" value={text} spellCheck={false} aria-label={`Edit ${fileName('notes', ctx.state)}, markdown`}
        onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

type GroupProps = { doc: Doc; flex: string; ctx: Ctx; act: (a: string) => void; slots: Record<Slot, ReactNode>; onPeek: OnPeek; preview?: boolean; onSource?: (t: string) => void }

function Group({ doc, flex, ctx, act, slots, onPeek, preview, onSource }: GroupProps) {
  const cols = doc.fit ? Math.max(...doc.lines.map(lineWidth)) + 9 : 0
  const lead = doc.source ? doc.lines.filter((l, i) => l.lens && i === 0) : []
  const body = doc.source ? doc.lines.slice(lead.length) : doc.lines
  const nums: (number | null)[] = []
  let k = 0
  for (const l of body) nums.push(l.lens ? null : ++k)
  return (
    <section className="grp" style={{ flex }} aria-label={doc.file}>
      <nav className="crumbs chrome" aria-label={`${doc.file} path`}>
        {doc.crumbs.map((c, i) => (
          <Fragment key={i}>
            {i > 0 && <span className="sep" aria-hidden="true">›</span>}
            {c.a ? <button type="button" onClick={() => act(c.a!)}>{c.t}</button> : <span className={i === doc.crumbs.length - 1 ? 'cur' : ''}>{c.t}</span>}
          </Fragment>
        ))}
      </nav>
      <div className={['body', doc.fit && 'fit', preview && 'preview'].filter(Boolean).join(' ')} style={doc.fit ? ({ '--cols': cols } as CSSProperties) : undefined}>
        {doc.source && onSource ? (
          <>
            {lead.map((l, i) => <CodeLine key={`l${i}`} line={l} n={null} ctx={ctx} act={act} onPeek={onPeek} />)}
            <NoteSource lines={body} text={ctx.ui.noteText} onChange={onSource} ctx={ctx} act={act} onPeek={onPeek} />
          </>
        ) : (
          body.map((l, i) => <CodeLine key={i} line={l} n={nums[i]} ctx={ctx} act={act} slot={l.slot ? slots[l.slot] : undefined} onPeek={onPeek} />)
        )}
      </div>
    </section>
  )
}

function Palette({ d, runText }: { d: Demo; runText: (t: string, prefillOnly?: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [ci, setCi] = useState(0)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    input.current?.focus()
    return () => prev?.focus?.()
  }, [])
  const q = d.state.query
  const cmdMode = q.startsWith('>')
  const cq = q.slice(1).trim().toLowerCase()
  const cmds = cmdMode ? COMMANDS.filter((c) => !cq || `${c.cmd} ${c.about}`.toLowerCase().includes(cq) || cq.startsWith(c.cmd.split(' ')[0])) : []
  const at = Math.min(ci, Math.max(0, cmds.length - 1))
  useEffect(() => {
    list.current?.querySelector('.pal-row.on')?.scrollIntoView({ block: 'nearest' })
  }, [d.state.switcherIndex, at])
  const rows = d.view.switcherRows
  const add = d.view.switcherAdd
  const runCmd = (i: number) => {
    const typed = q.slice(1).trim()
    const parsed = parseCommand(typed)
    d.closeSwitcher()
    if (typed && parsed.kind !== 'error' && parsed.kind !== 'empty') return runText(typed)
    const c = cmds[i]
    if (!c) return runText(typed, true)
    const t = c.run ?? c.cmd
    runText(t, t.endsWith(' ') || t.includes('<'))
  }
  return (
    <>
      <div className="pal-dim" aria-hidden="true" onClick={d.closeSwitcher} />
      <div className="pal chrome" role="dialog" aria-modal="true" aria-label="Search">
        <label className="pal-in">
          <span className="c-br">{cmdMode ? '❯' : '>'}</span>
          <input ref={input} value={q} onChange={(e) => { d.setQuery(e.target.value); setCi(0) }} spellCheck={false}
            aria-label="Search pages, workspaces, windows, to dos, mail; type > for commands" placeholder="pages, workspaces, windows, tabs, to dos, mail · > for commands"
            onKeyDown={(e) => {
              if (!cmdMode) return
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                e.stopPropagation()
                const k = cmds.length || 1
                setCi((at + (e.key === 'ArrowDown' ? 1 : -1) + k) % k)
              } else if (e.key === 'Enter') {
                e.preventDefault()
                e.stopPropagation()
                runCmd(at)
              }
            }} />
          <span className="c-dim">esc</span>
        </label>
        <div className="pal-list" ref={list}>
          {cmdMode ? (
            <>
              <div className="pal-g">commands, the same as in the terminal</div>
              {cmds.map((c, i) => (
                <button type="button" key={c.cmd} className={`pal-row${i === at ? ' on' : ''}`} aria-current={i === at || undefined} onClick={() => runCmd(i)}>
                  <span><span className="pk">›</span>{c.cmd}</span>
                  <span className="pm">{c.about}</span>
                </button>
              ))}
              {!cmds.length && <div className="pal-g">no command matches. enter runs it in the terminal</div>}
            </>
          ) : (
            <>
              {rows.map((r) => (
                <Fragment key={r.index}>
                  {r.head && <div className="pal-g">{r.group}</div>}
                  <button type="button" className={`pal-row${r.active ? ' on' : ''}`} aria-current={r.active || undefined} onClick={() => d.runRow(r.index)}>
                    <span><span className="pk" aria-hidden="true">{KIND_GLYPH[r.kind]}</span>{r.label}</span>
                    <span className="pm">{r.meta}</span>
                  </button>
                </Fragment>
              ))}
              {add && (
                <button type="button" className="pal-row on" onClick={() => d.runRow(0)}>
                  <span><span className="pk" aria-hidden="true">+</span>Add a to do: {add}</span>
                  <span className="pm">↵</span>
                </button>
              )}
            </>
          )}
        </div>
        <div className="pal-ft">
          <span>↑↓ move</span>
          <span>↵ {cmdMode ? 'run' : 'open'}</span>
          <span>esc close</span>
          <span className="sp" />
          <span>{cmdMode ? `${cmds.length} commands` : add ? 'no match' : `${rows.length} results · > commands`}</span>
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
  const slotRefs = useRef<Partial<Record<Slot, HTMLInputElement | HTMLTextAreaElement | null>>>({})
  const width = useWidth(rootRef)
  const narrow = width > 0 && width < 720
  const compact = !narrow && width > 0 && width < 1360

  const theme = THEMES[cz.values.theme as ThemeId] ?? THEMES.orbital
  const size = SIZES.includes(cz.values.size) ? cz.values.size : 13
  const { split, terminal, glow, scanlines } = cz.values
  const panels: Panels = { stats: cz.values.pStats, tokens: cz.values.pTokens, playing: cz.values.pPlaying, status: cz.values.pStatus, log: cz.values.pLog }

  const [closed, setClosed] = useState<Screen[]>([])
  const [emptyFor, setEmptyFor] = useState<Screen | null>(null)
  const [open, setOpen] = useState({ pages: true, workspaces: true, notes: false })
  const [drawer, setDrawer] = useState(false)
  const [termTab, setTermTab] = useState<TermTab>('terminal')
  const [cmd, setCmd] = useState('')
  const [items, setItems] = useState<Item[]>(() => [...LOG].reverse().map((e) => ({ kind: 'log', e })))
  const seenHead = useRef<LogEntry | undefined>(LOG[0])
  const [todoText, setTodoText] = useState('')
  const [wsTodoText, setWsTodoText] = useState('')
  const [weekText, setWeekText] = useState('')
  const [problemText, setProblemText] = useState('')
  const [closeText, setCloseText] = useState('')
  const [folds, setFolds] = useState<WorkspaceId[]>([])
  const [tree, setTree] = useState<Record<string, boolean>>({})
  const [noteMode, setNoteMode] = useState<Ui['noteMode']>('edit')
  const [noteTexts, setNoteTexts] = useState<Record<string, string>>({})
  const [savedAt, setSavedAt] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const saveTimer = useRef<number | undefined>(undefined)
  const [closing, setClosing] = useState(false)
  const [peekAt, setPeekAt] = useState<PeekAt | null>(null)
  const [reveal, setReveal] = useState<string | null>(null)

  const screen = d.state.screen
  const v = d.view
  const note = v.note
  const seed = useMemo(() => seedText(note), [note])
  const ui: Ui = {
    folds, panels, noteMode, tree, closing,
    noteText: noteTexts[note.id] ?? seed, noteSeed: seed, noteDirty: dirty, noteSavedAt: savedAt[note.id] ?? null,
  }
  const ctx: Ctx = { view: v, state: d.state, narrow, ui }
  const empty = emptyFor === screen
  const pg = page(screen, ctx)
  const tabs = TAB_ORDER.filter((id) => !closed.includes(id) || (id === screen && !empty))
  // Problems and the explorer's change marks read every file; recompute only when the state or the ui changes.
  const uiKey = JSON.stringify([folds, panels, noteMode, tree, closing, noteTexts[note.id] ?? null, narrow])
  const probs = useMemo(() => findProblems(ctx), [d.state, uiKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const changed = useMemo(() => new Set(TAB_ORDER.filter((id) => {
    const p = page(id, { ...ctx, state: { ...d.state, screen: id } })
    return [...p.g1.lines, ...(p.g2?.lines ?? [])].some((l) => l.mark)
  })), [d.state, uiKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (s: Screen) => {
    setClosed((c) => c.filter((x) => x !== s))
    setEmptyFor(null)
    setDrawer(false)
    setPeekAt(null)
    d.go(s)
  }
  const openWs = (i: number) => {
    setClosed((c) => c.filter((x) => x !== 'workspaces'))
    setEmptyFor(null)
    setDrawer(false)
    if (i !== d.state.wsIndex) setClosing(false)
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
  const editNote = (text: string) => {
    setNoteTexts((m) => ({ ...m, [note.id]: text }))
    setDirty(true)
    window.clearTimeout(saveTimer.current)
    const id = note.id
    saveTimer.current = window.setTimeout(() => {
      setDirty(false)
      setSavedAt((m) => ({ ...m, [id]: NOW.time }))
    }, 1000)
  }
  useEffect(() => () => window.clearTimeout(saveTimer.current), [])

  const act = (a: string) => {
    const i = a.indexOf(':')
    const k = i < 0 ? a : a.slice(0, i)
    const rest = i < 0 ? '' : a.slice(i + 1)
    const [x, y, z] = rest.split(':')
    switch (k) {
      case 'go': return go(x as Screen)
      case 'ws': return openWs(Number(x))
      case 'todo': return d.toggleTodo(x)
      case 'timer': return d.startTodo(x)
      case 'focus': return d.toggleFocus()
      case 'play': return d.togglePlay()
      case 'prev': return d.prevTrack()
      case 'next': return d.nextTrack()
      case 'spotify': return d.openSpotify()
      case 'parkPrep':
        d.selectWorkspace(WORKSPACES.findIndex((w) => w.id === 'prep'))
        return d.park()
      case 'fold': return setFolds((f) => (f.includes(x as WorkspaceId) ? f.filter((w) => w !== x) : [...f, x as WorkspaceId]))
      case 'openAll': return d.openAll()
      case 'park': return d.park()
      case 'fileHere': return d.fileHere()
      case 'saveTabs': return d.saveTabs()
      case 'addLast': return d.addLastWindow()
      case 'closeWs': return setClosing((c) => !c)
      case 'flip': return d.flipWindow(x as WorkspaceId, Number(y))
      case 'tab': return d.setTabMode(x as WorkspaceId, Number(y), z as TabMode)
      case 'story': return d.checkStory()
      case 'sugAdd': return d.addSuggestion(Number(x))
      case 'sugSkip': return d.skipSuggestion(Number(x))
      case 'mail': return d.selectMail(x)
      case 'mailgo':
        d.setMailFilter('all')
        d.selectMail(x)
        return go('inbox')
      case 'prio': return d.togglePriority(x)
      case 'original': return d.toggleOriginal()
      case 'gmail': return d.openInGmail()
      case 'syncMail': return d.syncMail()
      case 'filter': return d.setMailFilter(x as MailFilter)
      case 'saveDraft': return d.saveDraft()
      case 'week': return x === '0' ? d.thisWeek(d.state.weekOffset) : x.startsWith('-') ? d.prevWeek() : d.nextWeek()
      case 'review': return d.review(rest)
      case 'prepTimer': return d.togglePrepTimer()
      case 'prepSync': return d.prepSync()
      case 'note': return openNote(x)
      case 'mode': return setNoteMode(x as Ui['noteMode'])
      case 'chk': return editNote(toggleCheck(ui.noteText, Number(x)))
      case 'tree': return setTree((t) => ({ ...t, [rest]: !t[rest] }))
      case 'cycle': return d.cycleModel(rest)
      case 'test': return d.testAccount(rest)
      case 'capDown': return d.capDown()
      case 'capUp': return d.capUp()
    }
  }

  // ---- terminal: a transcript of the log (as actions happen) and the commands typed

  useEffect(() => {
    const log = d.state.log
    if (log[0] === seenHead.current) return
    const at = seenHead.current ? log.indexOf(seenHead.current) : -1
    const fresh = (at < 0 ? log : log.slice(0, at)).slice().reverse()
    seenHead.current = log[0]
    setItems((xs) => [...xs, ...fresh.map((e): Item => ({ kind: 'log', e }))].slice(-80))
  }, [d.state.log])

  const runText = (text: string, prefillOnly = false) => {
    if (!terminal) cz.set('terminal', true)
    setTermTab('terminal')
    if (prefillOnly) {
      setCmd(text)
      window.requestAnimationFrame(() => termInput.current?.focus())
      return
    }
    const c = parseCommand(text)
    setCmd('')
    if (c.kind === 'empty') return
    const echo: Item = { kind: 'out', t: `❯ ${text.trim()}`, c: 'txt' }
    let cleared = false
    const out: Out[] = execute(c, {
      d, go, openWs, problems: probs,
      theme: theme.id,
      setTheme: (id) => cz.set('theme', id),
      showProblems: () => window.requestAnimationFrame(() => setTermTab('problems')),
      clear: () => { cleared = true },
    })
    if (cleared) setItems([])
    else setItems((xs) => [...xs, echo, ...out.map((o): Item => ({ kind: 'out', ...o }))].slice(-80))
  }

  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [items, termTab, terminal])

  // ---- keys: Ctrl ` opens the terminal; A focuses the page's add field; Esc closes the drawer and the peek

  const slotFor: Partial<Record<Screen, Slot>> = { today: 'addTodo', prep: 'addProblem', workspaces: 'addWsTodo', notes: note.id === NOTES[0].id ? 'weekTodo' : undefined }
  const aSlot = slotFor[screen]
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
      if (e.ctrlKey && e.key === '`') {
        e.preventDefault()
        if (!terminal) cz.set('terminal', true)
        setTermTab('terminal')
        window.requestAnimationFrame(() => termInput.current?.focus())
      } else if (e.key === 'Escape') {
        setPeekAt(null)
        if (drawer) setDrawer(false)
      } else if ((e.key === 'a' || e.key === 'A') && !e.metaKey && !e.ctrlKey && !e.altKey && !typing && !d.state.switcherOpen && !pop.open && aSlot && !empty) {
        const el = slotRefs.current[aSlot]
        if (el) {
          e.preventDefault()
          el.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [terminal, drawer, cz, aSlot, d.state.switcherOpen, pop.open, empty])

  useEffect(() => {
    if (closing) window.requestAnimationFrame(() => slotRefs.current.closeNote?.focus())
  }, [closing])

  // Jump to a problem's line: scroll it into view and flash it once.
  useEffect(() => {
    if (!reveal) return
    const id = reveal
    const raf = window.requestAnimationFrame(() => {
      const el = rootRef.current?.querySelector<HTMLElement>(`.groups [data-id="${CSS.escape(id)}"]`)
      if (el) {
        el.scrollIntoView({ block: 'center' })
        el.classList.remove('flash')
        void el.offsetWidth
        el.classList.add('flash')
      }
      setReveal(null)
    })
    return () => window.cancelAnimationFrame(raf)
  }, [reveal, screen])

  const onPeek: OnPeek = (h, el) => {
    if (!h || !el || !rootRef.current) return setPeekAt(null)
    const r = el.getBoundingClientRect()
    const root = rootRef.current.getBoundingClientRect()
    const below = r.bottom - root.top
    const up = below > root.height - 170
    setPeekAt({ h, x: Math.max(8, Math.min(r.left - root.left, root.width - 380)), y: up ? r.top - root.top - 6 : below + 4, up })
  }
  const pk = peekAt ? peek(peekAt.h, ctx) : null

  // ---- inline inputs inside the files

  const ws = v.workspace
  const ref = (k: Slot) => (el: HTMLInputElement | HTMLTextAreaElement | null) => {
    slotRefs.current[k] = el
  }
  const addHere = (text: string) => {
    const t = text.trim()
    if (!t) return
    d.addTodo(t.includes('#') ? t : `${t} #${ws.name}`)
    setWsTodoText('')
  }
  const addWeek = (text: string) => {
    const t = text.trim()
    if (!t) return
    const p = parseTask(t, BOXES, NOW.iso)
    d.addTodo(p.ok && p.task.due === null ? `${t} sun` : t)
    setWeekText('')
  }
  const hint = parseHint(todoText)
  const slots: Record<Slot, ReactNode> = {
    addTodo: (
      <>
        <input ref={ref('addTodo')} className="slot-in" value={todoText} onChange={(e) => setTodoText(e.target.value)} aria-label="Add a to do: title #research fri 90m !"
          placeholder="add a to do: title #research fri 90m !" spellCheck={false}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && todoText.trim() && hint.ok) {
              d.addTodo(todoText.trim())
              setTodoText('')
            } else if (e.key === 'Escape') (e.target as HTMLInputElement).blur()
          }} />
        {hint.t && <span className={`inlay ${hint.ok ? 'c-com' : 'c-hot'}`} aria-live="polite">{hint.t}{hint.ok ? '  ↵' : ''}</span>}
      </>
    ),
    addWsTodo: (
      <input ref={ref('addWsTodo')} className="slot-in" value={wsTodoText} onChange={(e) => setWsTodoText(e.target.value)} aria-label={`Add a to do to ${ws.name}`}
        placeholder={`add a to do here (#${ws.id})`} spellCheck={false} onKeyDown={(e) => e.key === 'Enter' && addHere(wsTodoText)} />
    ),
    weekTodo: (
      <input ref={ref('weekTodo')} className="slot-in short" value={weekText} onChange={(e) => setWeekText(e.target.value)} aria-label="Add a to do this week; no day means Sunday"
        placeholder="add a to do this week" spellCheck={false} onKeyDown={(e) => e.key === 'Enter' && addWeek(weekText)} />
    ),
    addProblem: (
      <>
        <span className="tk c-str">"</span>
        <input ref={ref('addProblem')} className="slot-in short" value={problemText} onChange={(e) => setProblemText(e.target.value)} aria-label="Add a problem: a LeetCode or NeetCode link, or a slug"
          placeholder="two-sum" spellCheck={false}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            d.addProblem(problemText)
            if (problemTitle(problemText)) setProblemText('')
          }} />
        <span className="tk c-str">"</span><span className="tk c-punc">)</span>
        <button type="button" className="seg is-lens slot-btn" onClick={() => {
          d.addProblem(problemText)
          if (problemTitle(problemText)) setProblemText('')
        }}><span className="tk c-lens">▸ add</span></button>
      </>
    ),
    closeNote: (
      <>
        <input ref={ref('closeNote')} className="slot-in short" value={closeText} onChange={(e) => setCloseText(e.target.value)} aria-label={`Close ${ws.name}: a one-line note`}
          placeholder="where you stopped, one line" spellCheck={false}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              d.closeWorkspace(closeText)
              setCloseText('')
              setClosing(false)
            } else if (e.key === 'Escape') setClosing(false)
          }} />
        <button type="button" className="seg is-lens slot-btn" onClick={() => {
          d.closeWorkspace(closeText)
          setCloseText('')
          setClosing(false)
        }}><span className="tk c-lens">▸ close</span></button>
        <button type="button" className="seg is-lens slot-btn" onClick={() => setClosing(false)}><span className="tk c-lens">▸ cancel</span></button>
      </>
    ),
    reply: (
      <textarea ref={ref('reply')} className="slot-ta" value={v.mail.draft} rows={3} aria-label={`Reply to ${v.mail.from}`} placeholder="write a reply"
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
  const errors = probs.filter((p) => p.sev === 'error').length
  const warnings = probs.filter((p) => p.sev === 'warning').length
  const badge = (id: Screen) => (id === 'inbox' ? waiting : id === 'prep' ? overdueReviews(ctx) : 0)
  const rootCls = [
    'v-code-editor', `theme-${theme.id}`, theme.hotFill && 'hotfill', glow && 'glow', narrow && 'narrow', compact && 'compact', drawer && 'drawer-open',
  ].filter(Boolean).join(' ')
  const rootStyle = { ...themeVars(theme), '--fs': `${size}px` } as CSSProperties
  const showG2 = !!pg.g2 && split
  const status = d.state.status
  const prep = v.prep
  const focusName = v.focus.running && v.focus.what ? lc(v.focus.what) : null

  const toggle = (k: keyof typeof open) => setOpen((o) => ({ ...o, [k]: !o[k] }))
  const check = (on: boolean) => (on ? '[x]' : '[ ]')
  const showTerm = () => {
    if (!terminal) cz.set('terminal', true)
  }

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
                <span className={`nm${changed.has(id) ? ' mod' : ''}`}>{fileName(id, d.state)}</span>
                {changed.has(id) && <span className="gm" aria-label="changed this session">M</span>}
                {n > 0 && <span className="badge" aria-label={id === 'inbox' ? `${n} need a reply` : `${n} review late`}>{n}</span>}
              </button>
            )
          })}
          <button type="button" className="ex-sec gap" aria-expanded={open.workspaces} onClick={() => toggle('workspaces')}>{open.workspaces ? '▾' : '▸'} workspaces</button>
          {open.workspaces && v.workspaces.map((w, i) => {
            const on = screen === 'workspaces' && d.state.wsIndex === i && !empty
            return (
              <button type="button" key={w.id} className={`exrow${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => openWs(i)}
                aria-label={`${w.name}, ${lc(w.state)}, ${w.windows.length} windows`}>
                <span className="ic dot" style={{ color: `var(--w-${w.id})` }}>{stateGlyph(w)}</span>
                <span className="nm">{w.id}/</span>
                <span className="cnt">{w.windows.length}</span>
              </button>
            )
          })}
          <button type="button" className="ex-sec gap" aria-expanded={open.notes} onClick={() => toggle('notes')}>{open.notes ? '▾' : '▸'} notes</button>
          {open.notes && noteTree(tree).map((r) => {
            const pad = { paddingLeft: `${14 + r.depth * 14}px` }
            if (r.folder) {
              return (
                <button type="button" key={r.path} className="exrow" style={pad} aria-expanded={!tree[r.path]} onClick={() => setTree((t) => ({ ...t, [r.path]: !t[r.path] }))}>
                  <span className="ic">{tree[r.path] ? '▸' : '▾'}</span>
                  <span className="nm c-dim">{r.name}/</span>
                </button>
              )
            }
            const on = screen === 'notes' && d.state.noteId === r.id && !empty
            return (
              <button type="button" key={r.path} className={`exrow${on ? ' on' : ''}`} style={pad} aria-current={on ? 'page' : undefined} onClick={() => openNote(r.id!)}>
                <span className="ic">{on ? '▸' : ''}</span>
                <span className="nm">{r.name}</span>
              </button>
            )
          })}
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
            showTerm()
            setTermTab('terminal')
            setItems((xs) => [...xs, { kind: 'out', t: '❯ contact', c: 'txt' }, { kind: 'out', t: '  timothyhsu.dev', c: 'link' }])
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
            const isDirty = id === 'notes' && dirty
            return (
              <div key={id} className={`tab${on ? ' on' : ''}${isDirty ? ' dirty' : ''}`}>
                <button type="button" className="tab-go" aria-current={on ? 'page' : undefined} onClick={() => go(id)}>
                  <span className="tab-ic" style={id === 'workspaces' ? { color: `var(--w-${ws.id})` } : undefined} aria-hidden="true">{id === 'workspaces' ? '◧' : '◇'}</span>
                  {f}
                </button>
                <button type="button" className="tab-x" aria-label={`Close ${f}${isDirty ? ', unsaved' : ''}`} onClick={() => closeTab(id)}>
                  <span className="x">×</span>{isDirty && <span className="dot" aria-hidden="true">●</span>}
                </button>
              </div>
            )
          })}
        </nav>
        <div className="groups">
          {empty ? (
            <section className="grp" style={{ flex: '1 1 0' }} aria-label="No file open">
              <div className="crumbs chrome">waypoint</div>
              <div className="body">
                <CodeLine n={1} ctx={ctx} act={act} onPeek={onPeek} line={{ s: [{ t: '// no file open. pick a page in the explorer, or press ⌘K', c: 'com' }] }} />
                <CodeLine n={2} ctx={ctx} act={act} onPeek={onPeek} line={{ s: [{ t: '▸ open map.wp', c: 'lens', a: 'go:map' }, { t: '   ' }, { t: '▸ open today.md', c: 'lens', a: 'go:today' }] }} />
              </div>
            </section>
          ) : (
            <>
              <Group doc={pg.g1} flex={showG2 ? `${pg.ratio} 1 0` : '1 1 0'} ctx={ctx} act={act} slots={slots} onPeek={onPeek}
                preview={screen === 'notes' && noteMode === 'preview'} onSource={editNote} />
              {showG2 && pg.g2 && <Group doc={pg.g2} flex="1 1 0" ctx={ctx} act={act} slots={slots} onPeek={onPeek} />}
            </>
          )}
        </div>

        {terminal && (
          <section className="term" aria-label="Terminal">
            <div className="term-tabs chrome" role="tablist" aria-label="Panel">
              {(['terminal', 'output', 'problems'] as TermTab[]).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={termTab === t} className={termTab === t ? 'on' : ''} onClick={() => setTermTab(t)}>
                  {t}{t === 'problems' && <> <span className={errors ? 'c-hot' : 'c-num'}>{probs.length}</span></>}
                </button>
              ))}
              <span className="sp" />
              <button type="button" onClick={() => setItems([])}>clear</button>
              <button type="button" aria-label="Hide terminal" onClick={() => cz.set('terminal', false)}>✕</button>
            </div>
            <div className="term-log" ref={logRef} role="tabpanel" aria-label={termTab}>
              {termTab === 'terminal' && items.map((it, i) => it.kind === 'log' ? (
                <div className="tl" key={i}>
                  <span className="c-dim">{lc(it.e.time).padStart(8)}</span>  <span className="c-key">{lc(it.e.verb).padEnd(8)}</span> <span className="c-txt">{lc(it.e.what)}</span>
                </div>
              ) : <div className={`tl c-${it.c}`} key={i}>{it.t}</div>)}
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
                probs.length ? probs.map((p) => (
                  <div className="tl" key={`${p.file}-${p.id}`}>
                    <button type="button" className="seg prob" onClick={() => {
                      act(p.a)
                      setReveal(p.id)
                    }}>
                      <span className={p.sev === 'error' ? 'c-hot' : p.sev === 'warning' ? 'c-num' : 'c-key'}>{p.sev === 'error' ? '⊗' : p.sev === 'warning' ? '⚠' : 'ℹ'}</span>
                      <span className="sr">{p.sev}: </span>
                      {' '}<span className="c-txt">{p.msg}</span>  <span className="c-dim">{p.file}:{p.line}</span>
                    </button>
                  </div>
                )) : <div className="tl c-str">no problems: nothing needs attention</div>
              )}
            </div>
            <label className="prompt">
              <span className="glw c-br">tim@waypoint ~ ❯</span>
              <input ref={termInput} value={cmd} onChange={(e) => setCmd(e.target.value)} spellCheck={false} autoComplete="off"
                aria-label="Command" placeholder={narrow ? 'help · today · ws research' : 'type a command: today · inbox · ws research · focus · help'}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    runText(cmd)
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
        <button type="button" className="sb wide" onClick={() => { showTerm(); setTermTab('problems') }} aria-label={`${errors} errors, ${warnings} warnings: open Problems`}>
          <span className={errors ? 'c-hot' : ''}>⊗ {errors}</span> <span className={warnings ? 'c-num' : ''}>⚠ {warnings}</span>
        </button>
        <button type="button" className="sb" onClick={() => go('inbox')}><span className="c-hot">✉ {waiting}</span>{narrow ? '' : ' need a reply'}</button>
        <button type="button" className="sb" onClick={d.toggleFocus} aria-pressed={v.focus.running}>
          <span className="c-br">⏱ {mm(v.focus.left)}</span> {v.focus.running ? (focusName && !narrow ? `${focusName.length > 22 ? focusName.slice(0, 21) + '…' : focusName} · stop` : 'stop focus') : 'start focus'}
        </button>
        {prep.running && (
          <button type="button" className="sb" onClick={d.togglePrepTimer} aria-label={`Practice ${prep.run}, stop and log`}><span className="c-str">▶ {prep.run}</span>{narrow ? '' : ' practice · stop'}</button>
        )}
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
          <div className="cp-themes">
            {THEME_IDS.map((id) => (
              <button type="button" key={id} className={`cp-theme${theme.id === id ? ' on' : ''}`} aria-pressed={theme.id === id} onClick={() => cz.set('theme', id)}>
                <span className="cp-sw" style={{ background: THEMES[id].bg }} aria-hidden="true">
                  {swatch(THEMES[id]).map((c, i) => <i key={i} style={{ background: c }} />)}
                </span>
                {id}
              </button>
            ))}
          </div>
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
          <div className="cp-h">// map: stats.json</div>
          <div className="cp-grid">
            {PANEL_ROWS.map(([k, label]) => {
              const on = !!cz.values[k]
              return (
                <button type="button" key={k} className="cp-row" aria-pressed={on} onClick={() => cz.set(k, !on)}><span>{check(on)}</span>{label}</button>
              )
            })}
          </div>
          <button type="button" className="cp-reset" onClick={cz.reset} disabled={cz.isDefault}>▸ reset to defaults</button>
        </div>
      )}

      {pk && peekAt && (
        <div className={`peek chrome${peekAt.up ? ' up' : ''}`} role="tooltip" style={{ left: peekAt.x, top: peekAt.y }}>
          <div className="peek-h">{pk.title}</div>
          {pk.lines.map((l, i) => (
            <div className="peek-l" key={i}>{l.s.map((g, j) => <span key={j} className={cls(g.c)}>{g.t}</span>)}</div>
          ))}
        </div>
      )}
      {d.state.switcherOpen && <Palette d={d} runText={runText} />}
      {narrow && drawer && <div className="ex-dim" aria-hidden="true" onClick={() => setDrawer(false)} />}
      {scanlines && <div className="crt" aria-hidden="true" />}
    </div>
  )
}


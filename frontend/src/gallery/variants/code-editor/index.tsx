// Code editor direction: Waypoint as a repo open in an editor, a faithful port of Style 1 "Code"
// (the Orbital theme of the user's portfolio). Pages are files in the explorer and the tab bar, workspaces are
// folders, actions are CodeLens rows and inline lenses ("▸ open board"), changes this session show in the git
// gutter, what needs attention is in Problems, a working terminal takes a command for every action, Cmd or
// Ctrl K opens the switcher (">" turns it into the command palette), and the status bar carries the timers.

import { useBoxLine } from '../../../styles/drafts'
import { useKept } from '../../../styles/putBack'
import { ASK_MS } from '../../kit/ask'
import { DueSign } from '../../kit/DueSign'
import { WeekPop, turner } from '../../kit/WeekPick'
import { MarkChars, MarkPixels, NameChars, NamePixels } from '../../kit/Brand'
import { GUESS_NOTE, about } from '../../kit/memory'
import { useTodoDraft } from '../../../styles/todoDraft'
import '@fontsource/share-tech-mono/400.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import './code-editor.css'

import { Fragment, lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { flusher } from '../../../flush'
import { readAutoDate } from '../../../notes/newpage'
import { parseTask } from '../../../tasks/parse'
import { useCustomize } from '../../customize'
import type { Group as DataGroup } from '../../../live/actions'
import { SCREENS, asciiBar, eventKey, problemTitle, refOf, type MailFilter, type Screen } from '../../demo'
import { weekPage } from '../../kit/agenda'
import { SettingsPage } from '../../nav/SettingsPage'
import { SyncPage } from '../../nav/SyncPage'
import { useNav } from '../../nav/model'
import { useHub, type Hub, type Win } from '../../kit/hub'
import { readTreeView, saveTreeView } from '../../kit/noteTree'
import { loadOf } from '../../kit/hubLive'
import { daysAgo, staleOf, threadCounts, useCommitTime, useProblemNote, useSheet, useThread } from '../../kit/liveMore'
import { toLine } from '../../kit/todo'
import type { LogEntry, TabMode, WorkspaceId } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { boardLayout } from './board'
import { CH, GUTTER, splitOf } from './layout'
import { boxesOf, execute, parseHint, type Out } from './commands'
import { Palette } from './palette'
import {
  describe,
  fileName,
  lineWidth,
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
import { ATTEMPT_META, patternChoices } from './extras'
import { DEFAULT_PANELS, defaultExtra, nowOf, slugOf, winRows, type Extra, type Panels, type Place } from './lib'
import { mapLayout, winCounts } from './map'
import { BLANK, openOld } from '../../kit/blank'
import { BlankNotes } from './BlankNotes'
import type { BlankFrom } from '../../kit/useBlank'
import { setPages } from './notes'
import { noteWs, seedText, toggleCheck } from './notes'
import { treeOf } from './pages'
import { parseCommand } from './terminal'
import { usePrefs } from '../../../prefs'
import { Quick } from '../../control/Dock'
import { ZoomNow } from '../../control/Zoom'
import { hold, Moves, useMotion, usePageIn } from '../../kit/motion'
import { flip as item, type ControlModel } from '../../control/model'
import { THEMES, themeVars, type ThemeId } from './themes'

/** Defaults reproduce the Style 1 screenshot: Orbital, 13 px, glow and scanlines on, split editor, terminal;
 * of the Map's panels, Stats, Tokens, Now playing and Status are on (the terminal already is the log). */
const DEFAULTS = {
  theme: 'orbital', size: 13, glow: true, scanlines: true, motion: true, split: true, terminal: true, wordmark: 'full', timer: true, closed: '',
  pStats: DEFAULT_PANELS.stats, pTokens: DEFAULT_PANELS.tokens, pPlaying: DEFAULT_PANELS.playing, pStatus: DEFAULT_PANELS.status, pLog: DEFAULT_PANELS.log,
}
const SIZES = [12, 13, 14]
const PANEL_KEY: Record<string, keyof typeof DEFAULTS> = { stats: 'pStats', tokens: 'pTokens', playing: 'pPlaying', status: 'pStatus', log: 'pLog' }
const PANEL_ROWS: [keyof typeof DEFAULTS, string][] = [['pStats', 'stats'], ['pTokens', 'tokens'], ['pPlaying', 'now playing'], ['pStatus', 'status'], ['pLog', 'log']]
const lc = (x: string) => x.toLowerCase()
const SCREEN_IDS: Screen[] = ['map', 'today', 'workspaces', 'notes', 'inbox', 'calendar', 'prep', 'models']
const mm = (x: string) => x.padStart(5, '0')

// Loaded when a thread first shows: its sanitizer needs a window, and only the live app draws mail.
const MailThread = lazy(() => import('../../kit/MailThread').then((m) => ({ default: m.MailThread })))

/** The picked thread, live only. It is mounted only while the Inbox shows it, so nothing else reads mail. */
function MailBody({ d }: { d: Demo }) {
  const thread = useThread(d)
  const more = d.hub?.more
  if (!thread || !more) return null
  const counts = threadCounts(thread)
  const id = d.state.mailId
  return (
    <div className="ce-mail">
      {counts && <p className="kit-mail-note c-com">// {counts}</p>}
      <Suspense fallback={<p className="kit-mail-note" role="status">Loading the email</p>}>
        <MailThread id={id} thread={thread} original={d.view.mail.original} buttonClass="seg is-lens c-lens"
          onLink={(href) => more.openLink(href)} onRetry={() => void more.openThread(id)} />
      </Suspense>
    </div>
  )
}

/** A problem's Obsidian note as the last sync read it, read only. */
function ProblemNoteBody({ d, slug }: { d: Demo; slug: string }) {
  const n = useProblemNote(d, slug)
  if (!n || n.state === 'loading') return <div className="ce-mail c-com" role="status">// loading the note</div>
  if (n.state === 'failed' || !n.note) {
    return (
      <div className="ce-mail c-hot" role="status">
        // couldn’t load the note{' '}
        <button type="button" className="seg is-lens c-lens" onClick={() => void d.hub?.more?.openProblemNote(slug)}>▸ retry</button>
      </div>
    )
  }
  return (
    <div className="ce-mail ce-note">
      {n.note.body.split('\n').map((t, i) => <div key={i} className={t.startsWith('#') ? 'c-br b' : 'c-txt'}>{t || '\u00a0'}</div>)}
    </div>
  )
}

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
  const lnCls = ['ln', line.wrap && 'wrap', line.hang && 'hang', active && 'act', line.slot && 'slot', line.lens && 'lensln'].filter(Boolean).join(' ')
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
            <button key={i} type="button" data-act={grp.a} className={`seg${isLens ? ' is-lens' : ''}${tap ? ' tap' : ''}`} onClick={() => act(grp.a)}
              aria-label={info.label} title={info.hint} aria-pressed={info.pressed} aria-expanded={info.expanded} {...peekProps}>
              {grp.segs.map((g, j) => <SegSpan key={j} g={g} fixed={fixed} />)}
            </button>
          )
        })}
        {line.due !== undefined && <DueSign days={line.due} typed over={line.wrap} />}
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
      <textarea className="src-ta" value={text} spellCheck={false} readOnly={!!ctx.hub && (!ctx.hub.page.loaded || ctx.hub.page.state === 'conflict')} aria-label={`Edit ${fileName('notes', ctx.state)}, markdown`}
        onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

type DragEnd = { key: string; place: Place } | { win: string; box: string }
type CanvasProps = { still?: boolean; zoom: number; setZoom: (z: number) => void; place: Record<string, Place>; onDrag: (e: DragEnd) => void; hit: (cx: number, cy: number) => string | null }
type GroupProps = { doc: Doc; flex: string; ctx: Ctx; act: (a: string) => void; slots: Record<Slot, ReactNode>; onPeek: OnPeek; preview?: boolean; onSource?: (t: string) => void; canvas?: CanvasProps }

/** Drag on a character canvas: a header moves its box, a corner resizes a card, a window row drops onto a box, empty space pans. */
function useCanvas(canvas: CanvasProps | undefined, kind: Doc['canvas']) {
  const body = useRef<HTMLDivElement>(null)
  const moved = useRef(false)
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // On a small screen the page itself scrolls, and a box stays in its row.
    if (!canvas || canvas.still || e.button !== 0) return
    const el = body.current
    if (!el) return
    const a = (e.target as HTMLElement).closest('[data-act]')?.getAttribute('data-act') ?? ''
    const [k, id] = [a.split(':')[0], a.split(':').slice(1).join(':')]
    const mode = kind === 'map' ? (k === 'box' ? 'move' : a === 'hub' ? 'move' : k === 'win' ? 'win' : 'pan') : k === 'bw' ? 'move' : k === 'bsz' ? 'size' : k === 'win' ? 'win' : 'pan'
    const key = kind === 'board' ? `b:${id}` : a === 'hub' ? 'hub' : id
    // With the files one under the other, the page itself scrolls down.
    const down = el.closest('.groups.stack') ?? el
    const start = { x: e.clientX, y: e.clientY, sl: el.scrollLeft, st: down.scrollTop }
    const base = canvas.place[key] ?? { x: 0, y: 0 }
    const fontPx = parseFloat(getComputedStyle(el).fontSize) || 13
    const cw = fontPx * CH * (canvas.zoom / 100)
    const first = el.querySelector<HTMLElement>('.ln:not([data-id="stale"])')
    const ch = (first?.getBoundingClientRect().height ?? fontPx * 1.54)
    moved.current = false
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.x
      const dy = ev.clientY - start.y
      if (Math.abs(dx) + Math.abs(dy) > 4) moved.current = true
      if (!moved.current) return
      if (mode === 'pan') {
        el.scrollLeft = start.sl - dx
        down.scrollTop = start.st - dy
      } else if (mode === 'move') canvas.onDrag({ key, place: { ...base, x: Math.round(base.x + dx / cw), y: Math.round(base.y + dy / ch) } })
      else if (mode === 'size') canvas.onDrag({ key, place: { ...base, w: Math.round((base.w ?? 0) + dx / cw), h: Math.round((base.h ?? 0) + dy / ch) } })
    }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      hold(false)
      if (ev.type !== 'pointercancel' && mode === 'win' && moved.current) {
        const origin = el.querySelector<HTMLElement>('.ln:not([data-id="stale"]) .lc')?.getBoundingClientRect()
        const row0 = first?.getBoundingClientRect()
        if (origin && row0) {
          const box = canvas.hit((ev.clientX - origin.left) / cw, (ev.clientY - row0.top) / ch)
          if (box) canvas.onDrag({ win: id, box })
        }
      }
      window.setTimeout(() => (moved.current = false), 0)
    }
    hold(true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  const onClickCapture = (e: React.MouseEvent) => {
    if (moved.current) {
      e.stopPropagation()
      e.preventDefault()
    }
  }
  return { body, onPointerDown, onClickCapture }
}

function Group({ doc, flex, ctx, act, slots, onPeek, preview, onSource, canvas }: GroupProps) {
  const cols = doc.fit ? Math.max(...doc.lines.filter((l) => !l.wrap && !l.lens).map(lineWidth)) + GUTTER - 2 : 0
  const lead = doc.source ? doc.lines.filter((l, i) => l.lens && i === 0) : []
  const body = doc.source ? doc.lines.slice(lead.length) : doc.lines
  const nums: (number | null)[] = []
  let k = 0
  for (const l of body) nums.push(l.lens ? null : ++k)
  const cv = useCanvas(canvas, doc.canvas)
  const lines = (
    <>
      {doc.source && onSource ? (
        <>
          {lead.map((l, i) => <CodeLine key={`l${i}`} line={l} n={null} ctx={ctx} act={act} onPeek={onPeek} />)}
          <NoteSource lines={body} text={ctx.ui.noteText} onChange={onSource} ctx={ctx} act={act} onPeek={onPeek} />
        </>
      ) : (
        body.map((l, i) => <CodeLine key={i} line={l} n={nums[i]} ctx={ctx} act={act} slot={l.slot ? slots[l.slot] : undefined} onPeek={onPeek} />)
      )}
    </>
  )
  return (
    <section className="grp" style={{ flex }} aria-label={doc.file}>
      <nav className="crumbs chrome" aria-label={`${doc.file} path`}>
        {doc.crumbs.map((c, i) => (
          <Fragment key={i}>
            {i > 0 && <span className="sep" aria-hidden="true">›</span>}
            {c.a ? <button type="button" onClick={() => act(c.a!)}>{c.t}</button> : <span className={i === doc.crumbs.length - 1 ? 'cur' : ''}>{c.t}</span>}
          </Fragment>
        ))}
        {canvas && (
          <span className="canvasbar">
            <button type="button" aria-label="Zoom out" onClick={() => canvas.setZoom(Math.max(25, canvas.zoom - 25))}>[−]</button>
            <span aria-live="polite">{canvas.zoom}%</span>
            <button type="button" aria-label="Zoom in" onClick={() => canvas.setZoom(Math.min(200, canvas.zoom + 25))}>[+]</button>
            <button type="button" aria-label="Fit" onClick={() => { canvas.setZoom(100); cv.body.current?.scrollTo(0, 0) }}>[FIT]</button>
          </span>
        )}
      </nav>
      <div ref={cv.body} className={['body', doc.fit && 'fit', preview && 'preview', canvas && 'canvas'].filter(Boolean).join(' ')} style={doc.fit ? ({ '--cols': cols } as CSSProperties) : undefined}
        onPointerDown={cv.onPointerDown} onClickCapture={cv.onClickCapture}>
        {canvas ? <div className="zoomwrap" style={{ zoom: canvas.zoom / 100 }}>{lines}</div> : lines}
      </div>
    </section>
  )
}

export default function CodeEditor(props: VariantProps) {
  const remembered = (() => {
    try { const r = window.localStorage.getItem('ce-last-page'); return (SCREEN_IDS as string[]).includes(r ?? '') ? (r as Screen) : undefined } catch { return undefined }
  })()
  const d = (props.useData ?? useDemo)(props.initialScreen ?? remembered ?? 'map')
  return d.live && d.hub ? <LiveEditor {...props} d={d} /> : <Editor {...props} d={d} />
}

/** The hub's actions are used on real data only; the gallery keeps its own session state and never calls it. */
function LiveEditor(props: VariantProps & { d: Demo }) {
  const { d } = props
  const hub = useHub(d)
  const { screen } = d.state
  const committedAt = useCommitTime(d, screen === 'notes' ? hub.page.path : '', hub.page.edited)
  const sheet = useSheet(d, screen === 'workspaces' && d.view.workspace.id === 'internships')
  return <Editor {...props} hub={hub} committed={committedAt === null ? null : daysAgo(committedAt, d.state.data.now)} sheetLinked={sheet ? !!sheet.linked : null} />
}

type EditorProps = VariantProps & { d: Demo; hub?: Hub; committed?: string | null; sheetLinked?: boolean | null }

/** What Settings saves for Notes, read when the editor opens and again when Settings closes. */
const notesSaved = () => ({ treeView: readTreeView(), newPageDate: readAutoDate() })

function Editor({ d, hub, committed, sheetLinked, theme: themeProp, onTheme, style }: EditorProps) {
  const data = d.state.data
  const wsLinksOf = (id: WorkspaceId) => data.wsLinks[id] ?? []
  const setTheme = (id: string) => (onTheme ? onTheme(id) : cz.set('theme', id as never))
  const [ex, setEx] = useState<Extra>(() => ({ ...defaultExtra(), ...notesSaved() }))
  const px = (p: Partial<Extra>) => setEx((o) => ({ ...o, ...p }))
  /** The first click asks, the second does it; the question goes away by itself. */
  const sure = (key: string, yes: () => void) => {
    if (ex.delAsk !== key) return px({ delAsk: key })
    px({ delAsk: null })
    yes()
  }
  const asking = ex.delAsk
  useEffect(() => {
    if (!asking) return
    const t = window.setTimeout(() => setEx((o) => (o.delAsk === asking ? { ...o, delAsk: null } : o)), ASK_MS)
    return () => window.clearTimeout(t)
  }, [asking, setEx])
  const [palBox, setPalBox] = useState<WorkspaceId | null>(null)
  const [texts, setTexts] = useState({ edit: '', newWs: '', rename: '', sheet: '', newNote: '', page: '', linkT: '', linkU: '' })
  const setText = (k: keyof typeof texts, v: string) => setTexts((o) => ({ ...o, [k]: v }))
  const keyedRef = useRef<(k: string) => boolean>(() => false)
  const cz = useCustomize('code-editor', DEFAULTS)
  const rootRef = useRef<HTMLDivElement>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const termInput = useRef<HTMLInputElement>(null)
  const slotRefs = useRef<Partial<Record<Slot, HTMLInputElement | HTMLTextAreaElement | null>>>({})
  const width = useWidth(rootRef)
  const narrow = width > 0 && width < 720
  const compact = !narrow && width > 0 && width < 1360
  // The status bar is full up to here, so the last message gets a line of its own.
  const tight = width > 0 && width < 1700
  // Below this the bar drops what the explorer and the control panel already show: the song and the theme.
  const roomy = width === 0 || width >= 1080

  const theme = THEMES[(themeProp ?? cz.values.theme) as ThemeId] ?? THEMES.orbital
  const size = SIZES.includes(cz.values.size) ? cz.values.size : 13
  const { split, terminal, glow, scanlines } = cz.values
  const panels: Panels = { stats: cz.values.pStats, tokens: cz.values.pTokens, playing: cz.values.pPlaying, status: cz.values.pStatus, log: cz.values.pLog }

  const closed = useMemo(() => cz.values.closed.split('|').filter(Boolean), [cz.values.closed])
  /** Opens the part of Today called `name`, or turns it over. */
  const setPart = (name: string, open = closed.includes(name)) => {
    if (open === !closed.includes(name)) return
    cz.set('closed', (open ? closed.filter((x) => x !== name) : [...closed, name]).join('|'))
  }

  const nav = useNav(d, hub ? hub.mail.filter((m) => hub.unread(m.id)).length : data.mail.filter((m) => m.unread !== false).length)
  const [wasOver, setWasOver] = useState(nav.over)
  if (wasOver !== nav.over) {
    setWasOver(nav.over)
    if (!nav.over) px(notesSaved())
  }
  const [open, setOpen] = useState({ workspaces: true, notes: d.state.screen === 'notes' })
  const [drawer, setDrawer] = useState(false)
  const [termTab, setTermTab] = useState<TermTab>('terminal')
  const [hello, setHello] = useState(true) // the icon and name at the top of the transcript, until it is cleared
  const [cmd, setCmd] = useState('')
  const [items, setItems] = useState<Item[]>(() => [...d.state.log].reverse().map((e) => ({ kind: 'log', e })))
  const seenHead = useRef<LogEntry | undefined>(d.state.log[0])
  const [todoText, setTodoText] = useTodoDraft()
  const [wsTodoText, setWsTodoText] = useBoxLine(d, 'task', d.view.workspace.id)
  const [weekText, setWeekText] = useKept(useState(''))
  const problemText = d.state.prepUrl
  const setProblemText = d.setPrepUrl
  const [closeText, setCloseText] = useBoxLine(d, 'close', d.view.workspace.id)
  const [folds, setFolds] = useState<WorkspaceId[]>([])
  const [tree, setTree] = useState<Record<string, boolean>>({})
  const [noteMode, setNoteMode] = useState<Ui['noteMode']>(d.live ? 'preview' : 'edit')
  const [noteTexts, setNoteTexts] = useState<Record<string, string>>({})
  const [savedAt, setSavedAt] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const saveTimer = useRef<number | undefined>(undefined)
  const [closing, setClosing] = useState(false)
  const [peekAt, setPeekAt] = useState<PeekAt | null>(null)
  const [reveal, setReveal] = useState<string | null>(null)
  const [editErr, setEditErr] = useState<string | null>(null)
  // Live: what is typed in a page and not yet handed to the store, with the rev the edit started from.
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null)
  const draftRef = useRef<{ id: string; text: string; rev: number } | null>(null)
  const draftTimer = useRef<number | undefined>(undefined)
  const hubRef = useRef(hub)
  useEffect(() => {
    hubRef.current = hub
  })
  const [dropDraft] = useState(() => () => {
    window.clearTimeout(draftTimer.current)
    draftRef.current = null
    setDraft(null)
  })
  const [flushDraft] = useState(() => () => {
    const x = draftRef.current
    if (!x) return
    dropDraft()
    hubRef.current?.savePage(x.id, x.text, x.rev)
  })

  const onPage = hub?.page
  setPages(hub ? hub.pages.map((p) => ({ id: p.id, title: p.title, path: p.path, size: p.loaded ? p.md.length : null })) : ex.pages)
  const pageNote = ex.openPage ? ex.pages.find((p) => p.id === ex.openPage) ?? null : null
  const st = onPage?.id ? { ...d.state, noteId: onPage.id } : pageNote ? { ...d.state, noteId: pageNote.id } : d.state
  const screen = st.screen
  const v = useMemo(() => {
    const fix = <T extends { id: string; text: string }>(l: T[]) => l.filter((y) => !ex.todoGone[y.id]).map((y) => (ex.todoText[y.id] ? { ...y, text: ex.todoText[y.id] } : y))
    const base = d.view
    return {
      ...base,
      todos: fix(base.todos),
      workspaces: base.workspaces.map((w) => ({ ...w, todos: fix(w.todos) })),
      workspace: { ...base.workspace, todos: fix(base.workspace.todos) },
      note: onPage?.id ? { id: onPage.id, title: onPage.title, folder: onPage.folder, edited: onPage.edited, blocks: data.notes.find((n) => n.id === onPage.id)?.blocks ?? [] } : pageNote ? { id: pageNote.id, title: pageNote.title, folder: 'New', edited: 'now', blocks: [] } : base.note,
    }
  }, [d.view, ex.todoGone, ex.todoText, pageNote, onPage?.id, onPage?.title, onPage?.folder, onPage?.edited]) // eslint-disable-line react-hooks/exhaustive-deps
  const note = v.note
  const seed = useMemo(() => seedText(note), [note.id, note.title]) // eslint-disable-line react-hooks/exhaustive-deps
  // Live: the file's own text, or what is being typed over it.
  const liveText = onPage ? (draft && draft.id === onPage.id ? draft.text : onPage.md.replace(/\r\n/g, '\n')) : null
  const ui: Ui = {
    folds, panels, noteMode, tree, closing, closed, x: ex,
    noteText: liveText ?? noteTexts[note.id] ?? seed, noteSeed: liveText ?? seed, noteDirty: onPage ? draft?.id === onPage.id : dirty, noteSavedAt: onPage ? null : savedAt[note.id] ?? null,
  }
  const { tips } = usePrefs()
  const ctx: Ctx = {
    view: v, state: st, narrow, ui, live: d.live, more: !!d.hub?.more,
    load: (g) => loadOf(d, g), stale: (g) => staleOf(d, g)?.text ?? null,
    hub, committed, sheetLinked, tips,
  }
  const fs = size
  const share = narrow || !width ? null : splitOf(screen, width - (compact ? 210 : 250) - 1, fs, split)
  const pg = page(screen, share ? { ...ctx, cols: share.cols } : ctx)
  // Problems read every file; recompute only when the state or the ui changes.
  const uiKey = JSON.stringify([folds, closed, panels, noteMode, tree, closing, noteTexts[note.id] ?? null, narrow, ex, draft, onPage?.id, onPage?.state, onPage?.rev])
  const probs = useMemo(() => findProblems(ctx), [d.state, d.loads, d.fresh, uiKey]) // eslint-disable-line react-hooks/exhaustive-deps
  // notes.md: the hub's page, or the sample's own text in the gallery.
  const blankOn = screen === 'notes' && !nav.oldOpen
  const blankNow = nowOf(data)
  const blankText = noteTexts[BLANK] ?? data.blank ?? ''
  const blank: BlankFrom = hub
    ? { page: hub.blank, now: hub.v.now, save: hub.savePage, flush: hub.flushNotes, reload: () => hub.reloadPage(BLANK), keep: () => hub.keepMine(BLANK) }
    : {
        page: { id: BLANK, path: BLANK, title: BLANK, folder: '', edited: savedAt[BLANK] ?? '', blocks: [], md: blankText, rev: 0, loaded: true, state: 'saved' },
        now: blankNow, flush: async () => {}, reload: () => {}, keep: () => {},
        save: (_id, md) => (setNoteTexts((m) => ({ ...m, [BLANK]: md })), setSavedAt((m) => ({ ...m, [BLANK]: blankNow.time }))),
      }
  const go = (s: Screen) => {
    nav.leave()
    setDrawer(false)
    setPeekAt(null)
    if (s === 'notes') setOpen((o) => ({ ...o, notes: true }))
    d.go(s)
  }
  const openWs = (i: number) => {
    nav.leave()
    setDrawer(false)
    if (i !== d.state.wsIndex) setClosing(false)
    px({ extraSel: null, renaming: false, deleting: false })
    d.openWorkspace(i)
  }
  const openExtra = (id: string) => {
    const i = hub ? data.workspaces.findIndex((w) => w.id === id) : -1
    if (i >= 0) return openWs(i)
    px({ extraSel: id, renaming: false, deleting: false })
    go('workspaces')
  }
  const openNote = (id: string) => {
    if (hub) {
      hub.openPage(id)
      px({ noteDelete: false })
    } else if (openOld(true), data.notes.some((n) => n.id === id)) {
      d.selectNote(id)
      px({ openPage: null, noteDelete: false })
    } else px({ openPage: id, noteDelete: false })
    go('notes')
  }
  /** A new page: top level, in a workspace folder (auto-dated), or an Academic week. */
  const makePage = (title: string, dir: string | null, dated: boolean) => {
    const t = title.trim()
    if (!t) return
    const slug = t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (hub) {
      if (!slug) return
      const date = dated ? `${nowOf(data).iso} ` : ''
      const name = data.workspaces.find((w) => dir === `workspaces/${w.id}`)?.name ?? ''
      hub.addPage(`${date}${t}`, name, `${dir ? `${dir}/` : ''}${date}${slug}.md`)
      return go('notes')
    }
    const id = `p${ex.pages.length + 1}`
    const path = `${dir ? `${dir}/` : ''}${dated ? `${nowOf(data).iso} ` : ''}${slug}.md`
    openOld(true)
    px({ pages: [...ex.pages, { id, title: t, path }], openPage: id })
    d.doAct('Made', 'a page')
    go('notes')
  }
  /** A year or month page, whose name is its folder's. */
  const addPage = (title: string, path: string) => {
    if (hub) hub.addPage(title, '', path)
    else {
      const id = `p${ex.pages.length + 1}`
      openOld(true)
      px({ pages: [...ex.pages, { id, title, path }], openPage: id })
      d.doAct('Made', 'a page')
    }
    go('notes')
  }
  const curWs = (): WorkspaceId => noteWs(note, data.notePaths) ?? (data.noteWs[note.folder] as WorkspaceId | undefined) ?? 'research'
  // The Calendar's picker opens under the word that was clicked.
  const [calPick, setCalPick] = useState<{ x: number; y: number } | null>(null)
  const hit = useRef({ x: 200, y: 120 })
  // The press that lands on that word again has just closed it.
  const calShut = useRef(0)
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const b = (e.target as Element).closest?.('button')?.getBoundingClientRect()
      if (b) hit.current = { x: Math.max(8, Math.min(b.left, window.innerWidth - 296)), y: b.bottom + 4 }
    }
    window.addEventListener('click', on, true)
    return () => window.removeEventListener('click', on, true)
  }, [])
  const goDate = (day: number, month: number) => {
    const clock = nowOf(data)
    const target = new Date(clock.year, clock.month + month, day)
    const weeks = Math.floor((target.getTime() - clock.monday.getTime()) / (7 * 86400000))
    const by = weeks - d.state.weekOffset
    for (let i = 0; i < Math.abs(by); i++) (by > 0 ? d.nextWeek : d.prevWeek)()
    d.setCalView('week')
    px({ pickDay: (target.getDay() + 6) % 7 })
  }
  const editNote = (text: string) => {
    if (d.live) {
      if (!onPage?.id || !onPage.loaded || onPage.state === 'conflict') return
      const rev = draftRef.current?.id === onPage.id ? draftRef.current.rev : onPage.rev
      draftRef.current = { id: onPage.id, text, rev }
      setDraft({ id: onPage.id, text })
      window.clearTimeout(draftTimer.current)
      draftTimer.current = window.setTimeout(flushDraft, 1000)
      return
    }
    setNoteTexts((m) => ({ ...m, [note.id]: text }))
    setDirty(true)
    window.clearTimeout(saveTimer.current)
    const id = note.id
    saveTimer.current = window.setTimeout(() => {
      setDirty(false)
      setSavedAt((m) => ({ ...m, [id]: nowOf(data).time }))
    }, 1000)
  }
  useEffect(() => () => window.clearTimeout(saveTimer.current), [])
  // Leaving the page, the editor or the design hands over what was typed.
  useEffect(() => () => flushDraft(), [screen, onPage?.id, noteMode, flushDraft])
  // Typed a moment before the window hides: saved at once.
  useEffect(() => flusher.on(() => (flushDraft(), hubRef.current?.flushNotes())), [flushDraft])

  const hubWin = (ws: string, key: string): Win | undefined => hub?.workspaces.find((w) => w.id === ws)?.windows.find((w) => w.key === key)
  const onWin = (ws: string, key: string, f: (w: Win) => void) => {
    const w = hubWin(ws, key)
    if (w) f(w)
  }
  const hubWs = () => hub?.workspaces.find((w) => w.id === d.view.workspace.id)
  /** The workspace rename and delete work on. */
  const namedWs = () => ex.extraSel ?? (hub && !v.workspaceList.find((w) => w.id === v.workspace.id)?.fixed ? v.workspace.id : null)
  const linkRows = (ws: string) => hub?.linksOf(ws) ?? []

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
      case 'parkPrep':
        d.selectWorkspace(data.workspaces.findIndex((w) => w.id === 'prep'))
        return d.park()
      case 'fold': return setFolds((f) => (f.includes(x as WorkspaceId) ? f.filter((w) => w !== x) : [...f, x as WorkspaceId]))
      case 'sec': return setPart(rest)
      case 'openAll': {
        const w = hubWs()
        return hub && w ? hub.openAll(w) : d.openAll()
      }
      case 'park': return d.park()
      case 'fileHere': return d.fileHere()
      case 'saveTabs': return d.saveTabs()
      case 'addLast': return d.addLastWindow()
      case 'closeWs': return setClosing((c) => !c)
      case 'flip': return d.flipWindow(x as WorkspaceId, Number(y))
      case 'tab': return d.setTabMode(x as WorkspaceId, Number(y), z as TabMode)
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
      case 'retry': return void d.reload?.([rest as DataGroup])
      case 'openSync': return nav.openSync()
      case 'filter': return d.setMailFilter(x as MailFilter)
      case 'week': return x === '0' ? d.thisWeek(d.state.weekOffset) : x.startsWith('-') ? d.prevWeek() : d.nextWeek()
      case 'review': return d.review(rest)
      case 'prepTimer': return d.togglePrepTimer()
      case 'note': return openNote(x)
      case 'mode': return setNoteMode(x as Ui['noteMode'])
      case 'chk':
        if (!d.live) return editNote(toggleCheck(ui.noteText, Number(x)))
        if (!hub || !onPage?.loaded || onPage.state === 'conflict') return
        flushDraft()
        return hub.savePage(onPage.id, toggleCheck(ui.noteText, Number(x)), onPage.rev)
      case 'tree': return setTree((t) => ({ ...t, [x]: rest.endsWith(':1') }))
      case 'treeview': return (saveTreeView(x as Extra['treeView']), px({ treeView: x as Extra['treeView'] }))
      case 'treeadd': {
        const made = treeOf(ctx).find((r) => r.path === rest)?.add?.make('')
        return made && addPage(made.title, made.path)
      }
      case 'pickm': return px({ modelPick: ex.modelPick === rest ? null : rest })
      case 'mset':
        px({ modelPick: null })
        return data.modelChoices[Number(x)] ? d.pickModel(y, data.modelChoices[Number(x)]) : undefined
      case 'test': return d.testAccount(rest)
      case 'testcall': return d.callAccount(rest)
      case 'capDown': return d.capDown()
      case 'capUp': return d.capUp()
      case 'box':
        setPalBox(rest as WorkspaceId)
        return d.openSwitcher()
      case 'hub': return go('today')
      case 'win': {
        if (d.live) return onWin(x, y, (w) => hub?.openWindow(w))
        const w = winRows(ctx, x as WorkspaceId).find((r) => r.i === Number(y))
        if (!w) return
        if (w.status === 'CLOSED') {
          px({ closedWin: { ...ex.closedWin, [`${x}:${y}`]: false } })
          return d.doAct('Reopened', `${w.app} window`)
        }
        if (w.status === 'HIDDEN') return d.flipWindow(x as WorkspaceId, Number(y))
        return d.doAct('Jumped to', `${w.app} window`)
      }
      case 'reopen':
        if (d.live) return onWin(x, y, (w) => hub?.openWindow(w))
        px({ closedWin: { ...ex.closedWin, [`${x}:${y}`]: false } })
        return d.doAct('Reopened', 'a window')
      case 'wflip': return onWin(x, y, (w) => hub?.flip(w))
      case 'wclose': return onWin(x, y, (w) => !w.locked && hub?.closeWindow(w))
      case 'wlock': return onWin(x, y, (w) => hub?.lockWindow(w))
      case 'wforget': return onWin(x, y, (w) => !w.locked && hub?.forgetWindow(w))
      case 'wpick': return px({ winFile: ex.winFile === y ? null : y })
      case 'wfile':
        hub?.fileWindow(x, y)
        return px({ winFile: null })
      case 'tday': {
        const t = v.todos.find((q) => q.id === rest)
        return t ? hub?.todoToday(t) : undefined
      }
      case 'panel': return cz.set(PANEL_KEY[x] as never, false as never)
      case 'tokrange': return px({ tokRange: Number(x) as 7 | 14 | 30, tokDay: null })
      case 'tokday': return px({ tokDay: ex.tokDay === Number(x) ? null : Number(x) })
      case 'spotify':
        px({ spotify: 'on' })
        return d.openSpotify()
      case 'spotifyOn': return px({ spotify: 'on' })
      case 'spotifyIdle': return px({ spotify: 'idle' })
      case 'spotifyOff': return px({ spotify: 'off' })
      case 'sweep': return d.live ? d.hub?.more?.sweep() : d.doAct('Refreshed', 'the window list')
      case 'edit': {
        const t = v.todos.find((y2) => y2.id === rest)
        setText('edit', t ? (hub ? toLine(t) : t.text) : '')
        setEditErr(null)
        px({ editTodo: rest, delAsk: null })
        return window.requestAnimationFrame(() => slotRefs.current.editTodo?.focus())
      }
      case 'del':
        return sure(rest, () => {
          if (d.live) {
            const t = v.todos.find((q) => q.id === rest)
            return hub && t ? hub.deleteTodo(t) : undefined
          }
          px({ todoGone: { ...ex.todoGone, [rest]: true } })
          return d.doAct('Deleted', 'a to do')
        })
      case 'lcopen': {
        if (!d.live) return d.doAct('Opened', 'a problem on LeetCode')
        const slug = slugOf(data, rest)
        return slug ? d.hub?.more?.openProblem(slug) : undefined
      }
      case 'markdone': {
        const slug = slugOf(data, rest)
        return slug ? void d.hub?.more?.markDone(slug) : undefined
      }
      case 'ev': {
        d.pickEvent(rest)
        setReveal('picked')
        const all = [...data.week, ...d.state.addedEvents, ...Object.values(data.otherWeeks ?? {}).flatMap((w) => w.events)]
        const found = all.find((e) => eventKey(e) === rest)
        return found ? px({ pickDay: found.day }) : undefined
      }
      case 'evdone': return d.toggleEventDone(rest)
      case 'due': {
        const page = hub ? rest : Object.keys(data.notePaths).find((k) => data.notePaths[k] === rest)
        return page && openNote(page)
      }
      case 'evrm': {
        const weeks = Object.values(data.otherWeeks ?? {})
        const e = [...data.week, ...(data.allDay ?? []), ...weeks.flatMap((w) => [...w.events, ...w.allDay])].find((q) => refOf(q) === rest)
        if (e) setReveal('removing')
        return e && d.removeEvent(e)
      }
      case 'evrmgo': return d.state.removing ? d.removeEvent(d.state.removing, rest === 'all') : undefined
      case 'evkeep': return d.keepEvent()
      case 'evback': return d.putBackEvent(rest)
      case 'wx': return openExtra(rest)
      case 'tabopen': return d.live ? d.hub?.more?.openLink(d.state.wsTabs[x]?.[Number(y)]?.url) : d.doAct('Opened', 'a saved tab')
      case 'tabforget': return sure(`tab:${rest}`, () => d.forgetTab(x, Number(y)))
      case 'wsrename':
        px({ renaming: !ex.renaming, deleting: false })
        return window.requestAnimationFrame(() => slotRefs.current.renameWs?.focus())
      case 'wsdelete': {
        if (z === undefined && y === undefined && rest === '') return px({ deleting: !ex.deleting, renaming: false })
        const doomed = namedWs()
        if (x === 'yes' && doomed) {
          d.deleteWorkspace(doomed)
          return px({ extraSel: null, deleting: false })
        }
        return px({ deleting: false })
      }
      case 'bw': {
        const i = data.workspaces.findIndex((w) => w.id === rest)
        if (i >= 0) {
          px({ extraSel: null, renaming: false, deleting: false })
          if (i !== d.state.wsIndex) setClosing(false)
          return d.selectWorkspace(i)
        }
        return px({ extraSel: rest, renaming: false, deleting: false })
      }
      case 'bz': return px({ bzoom: x === 'fit' ? 100 : Math.max(25, Math.min(200, ex.bzoom + (x === '+' ? 25 : -25))) })
      case 'images':
        px({ images: true })
        return d.doAct('Loaded', 'images in this email')
      case 'maillink': return d.doAct('Opened', 'a link in the browser')
      case 'calview': return turner(d).view(x as 'week' | 'month')
      case 'calpick': return calPick || Date.now() - calShut.current < 300 ? setCalPick(null) : setCalPick(hit.current)
      case 'calnav':
        if (d.state.calView === 'month') return x === '0' ? d.moveMiniMonth(-d.state.miniMonth) : d.moveMiniMonth(Number(x))
        return x === '0' ? d.thisWeek(d.state.weekOffset) : x.startsWith('-') ? d.prevWeek() : d.nextWeek()
      case 'gcal': return d.hub?.more ? d.hub.more.openLink('https://calendar.google.com/') : d.doAct('Opened', 'Google Calendar in Chrome')
      case 'cday': return px({ pickDay: Number(x) })
      case 'cdate': return goDate(Number(x), d.state.miniMonth)
      case 'mini': return d.moveMiniMonth(Number(x))
      case 'mday': return goDate(Number(x), d.state.miniMonth)
      case 'wb':
        if (x === 'yes') {
          px({ writeAsk: false })
          return d.setWriteBack(true)
        }
        if (x === 'no') return px({ writeAsk: false })
        return d.state.writeBack ? d.setWriteBack(false) : px({ writeAsk: true })
      case 'addv': return px({ addVerdict: rest as Extra['addVerdict'] })
      case 'addc': return px({ addConf: Number(x) })
      case 'rvopen': return px({ reviewOpen: ex.reviewOpen === rest ? null : rest, verdict: 'Accepted', conf: 3 })
      case 'rvv': return px({ verdict: rest as Extra['verdict'] })
      case 'rvc': return px({ conf: Number(x) })
      case 'rvcancel': return px({ reviewOpen: null })
      case 'rvsave':
        d.reviewResult(rest, ex.verdict === 'Not accepted' ? 'Wrong answer' : ex.verdict, ex.conf)
        return px({ reviewOpen: null })
      case 'pnote': return px({ noteView: rest || null })
      case 'pat': {
        const cur = v.reviews.find((r) => r.problem === rest)?.pattern ?? ATTEMPT_META[rest]?.patterns ?? 'Not set'
        const choices = patternChoices(data.patterns)
        const next = choices[(choices.indexOf(cur) + 1) % Math.max(1, choices.length)] ?? cur
        return d.editPatterns(rest, next)
      }
      case 'ndel':
        if (!ex.noteDelete) return px({ noteDelete: true })
        if (hub) {
          flushDraft()
          px({ noteDelete: false })
          return hub.page.id ? hub.deletePage(hub.page) : undefined
        }
        {
          const keep = data.notes.find((n) => n.id !== note.id && !ex.goneNotes[n.id])
          px({ goneNotes: { ...ex.goneNotes, [note.id]: true }, noteDelete: false, openPage: null })
          if (keep) d.selectNote(keep.id)
          return d.doAct('Deleted', 'a page')
        }
      case 'outside':
        if (hub && onPage) {
          if (x === 'reload') {
            dropDraft()
            return hub.reloadPage(onPage.id)
          }
          flushDraft()
          return hub.keepMine(onPage.id)
        }
        if (x === 'reload') setNoteTexts((m) => ({ ...m, [note.id]: seed }))
        return px({ outside: false })
      case 'autodate': return px({ newPageDate: !ex.newPageDate })
      case 'addweek': {
        if (hub) {
          const week = weekPage(hub.pages, nowOf(data).iso, texts.page.trim() || 'agenda')
          hub.addPage(week.title, data.workspaces.find((w) => w.id === 'academic')?.name ?? 'Academic', week.path)
          setText('page', '')
          return go('notes')
        }
        const n = ex.pages.filter((p) => p.path.includes('/weeks/')).length + 1
        const id = `p${ex.pages.length + 1}`
        px({ pages: [...ex.pages, { id, title: `Week ${n}`, path: `workspaces/academic/weeks/2027-w${n}-jan1-week-${n}.md` }], openPage: id })
        d.doAct('Added', `week ${n} to Academic`)
        return go('notes')
      }
      case 'ntab': return d.setNotesTab(x as never)
      case 'lopen': return d.live ? d.hub?.more?.openLink(linkRows(curWs())[Number(x)]?.url) : d.doAct('Opened', 'a link in the browser')
      case 'ledit': {
        const l = (hub ? linkRows(curWs()) : ex.links[curWs()] ?? wsLinksOf(curWs()))[Number(x)]
        setText('linkT', l?.label ?? '')
        setText('linkU', l?.url ?? '')
        return px({ linkEdit: Number(x), linkAdd: false })
      }
      case 'ldel': {
        const ws = curWs()
        return sure(`link:${x}`, () => {
          if (hub) return hub.setLinks(ws, linkRows(ws).filter((_l, i) => i !== Number(x)), 'Deleted', 'a link')
          px({ links: { ...ex.links, [ws]: (ex.links[ws] ?? wsLinksOf(ws)).filter((_l, i) => i !== Number(x)) } })
          return d.doAct('Deleted', 'a link')
        })
      }
      case 'ladd':
        setText('linkT', '')
        setText('linkU', '')
        return px({ linkAdd: true, linkEdit: null })
      case 'goto': return setReveal(`h:${y}`)
      case 'mk':
        if (hub && onPage) {
          const slug = rest.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
          return slug ? hub.addPage(rest, onPage.folder, `${onPage.path.replace(/[^/]+$/, '')}${slug}.md`) : undefined
        }
        return makePage(rest, noteWs(note, data.notePaths) ? `workspaces/${noteWs(note, data.notePaths)}` : null, false)
      case 'acct': return px({ acctOpen: ex.acctOpen === rest ? null : rest })
      case 'keyrm': return sure('key', d.removeKey)
      case 'jobopen': return px({ jobOpen: ex.jobOpen === rest ? null : rest })
      case 'jbackup': return d.jobBackup(rest)
      case 'jreset': return d.jobReset(rest)
      case 'jup': return d.jobUp(x, Number(y))
      case 'jrm': return sure(`model:${rest}`, () => d.jobRemove(x, Number(y)))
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
    const c = parseCommand(text, data)
    setCmd('')
    if (c.kind === 'empty') return
    const echo: Item = { kind: 'out', t: `❯ ${text.trim()}`, c: 'txt' }
    let cleared = false
    const out: Out[] = execute(c, {
      d, go, openWs, problems: probs,
      setTheme,
      showProblems: () => window.requestAnimationFrame(() => setTermTab('problems')),
      clear: () => { cleared = true },
    })
    if (cleared) {
      setItems([])
      setHello(false)
    } else setItems((xs) => [...xs, echo, ...out.map((o): Item => ({ kind: 'out', ...o }))].slice(-80))
  }

  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [items, termTab, terminal])

  // ---- keys: Ctrl ` opens the terminal; A focuses the page's add field; Esc closes the drawer and the peek

  const slotFor: Partial<Record<Screen, Slot>> = { today: 'addTodo', prep: 'addProblem', workspaces: ex.extraSel ? 'newWs' : 'addWsTodo', notes: nav.oldOpen && note.id === data.notes[0]?.id ? 'weekTodo' : undefined }
  const aSlot = slotFor[screen]
  /** Page keys: calendar W M and arrows; inbox O P and arrows; notes 1 to 6. True when the key was used. */
  const keyed = (k: string): boolean => {
    if (screen === 'calendar') {
      if (k === 'w' || k === 'm') turner(d).view(k === 'w' ? 'week' : 'month')
      else if (k === 'ArrowLeft' || k === 'ArrowRight') act(`calnav:${k === 'ArrowLeft' ? -1 : 1}`)
      else return false
      return true
    }
    if (screen === 'inbox') {
      const i = v.mails.findIndex((m) => m.id === v.mail.id)
      if (k === 'o') d.openInGmail()
      else if (k === 'p') d.togglePriority(v.mail.id)
      else if ((k === 'ArrowDown' || k === 'ArrowUp') && v.mails.length) d.selectMail(v.mails[(i + (k === 'ArrowDown' ? 1 : -1) + v.mails.length) % v.mails.length].id)
      else return false
      return true
    }
    if (screen === 'notes' && nav.oldOpen && /^[1-6]$/.test(k)) {
      d.setNotesTab((['links', 'outline', 'both', 'recent', 'history', 'stats'] as const)[Number(k) - 1])
      return true
    }
    return false
  }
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
        if (typing) (t as HTMLElement).blur()
        else if (!d.state.switcherOpen && !nav.dock.open) px({ noteView: null, reviewOpen: null, editTodo: null, writeAsk: false, noteDelete: false, linkAdd: false, linkEdit: null })
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && screen === 'notes') {
        e.preventDefault()
        if (d.live) return flushDraft()
        window.clearTimeout(saveTimer.current)
        setDirty(false)
        setSavedAt((m) => ({ ...m, [note.id]: nowOf(data).time }))
      } else if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && !d.state.switcherOpen && !nav.dock.open && keyedRef.current(e.key)) {
        e.preventDefault()
      } else if ((e.key === 'a' || e.key === 'A') && !e.metaKey && !e.ctrlKey && !e.altKey && !typing && !d.state.switcherOpen && !nav.dock.open && aSlot) {
        if (screen === 'today') setPart('to do', true)
        e.preventDefault()
        // A closed part opens first.
        window.requestAnimationFrame(() => slotRefs.current[aSlot]?.focus())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [terminal, drawer, cz, aSlot, d.state.switcherOpen, nav.dock.open, screen, ex, note.id])

  keyedRef.current = keyed
  useEffect(() => {
    try { window.localStorage.setItem('ce-last-page', d.state.screen) } catch { /* private mode */ }
  }, [d.state.screen])
  useEffect(() => {
    if (!d.state.switcherOpen) setPalBox(null)
  }, [d.state.switcherOpen])
  useEffect(() => {
    if (closing) window.requestAnimationFrame(() => slotRefs.current.closeNote?.focus())
  }, [closing])

  // Jump to a line (a problem, the picked event): scroll it into view and flash it once.
  useEffect(() => {
    if (!reveal) return
    const id = reveal
    const raf = window.requestAnimationFrame(() => {
      const el = [...(rootRef.current?.querySelectorAll<HTMLElement>('.groups [data-id]') ?? [])].find((x) => x.dataset.id === id)
      if (el) {
        // An event moves the page only as far as its details need, so the week stays in view.
        const event = id === 'picked' || id === 'removing'
        el.scrollIntoView({ block: event ? 'nearest' : 'center' })
        if (event) return setReveal(null)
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

  const model: ControlModel = {
    style: 'code_editor', theme: theme.id, pick: style?.pick ?? ((_, t) => t && setTheme(t as ThemeId)),
    panels: PANEL_ROWS.map(([k, label]) => item(Object.keys(PANEL_KEY).find((x) => PANEL_KEY[x] === k) ?? k, label, !!cz.values[k], (on) => cz.set(k, on))),
    allPanels: (on: boolean) => PANEL_ROWS.forEach(([k]) => cz.set(k, on)),
    screen: [
      item('wordmark', 'full wordmark', cz.values.wordmark === 'full', (on) => cz.set('wordmark', on ? 'full' : 'w')),
      item('timer', 'focus timer', cz.values.timer, (on) => cz.set('timer', on)),
      item('split', 'split editor', split, (on) => cz.set('split', on)),
      item('terminal', 'terminal', terminal, (on) => cz.set('terminal', on)),
      item('glow', 'glow', glow, (on) => cz.set('glow', on)),
      item('scanlines', 'scanlines', scanlines, (on) => cz.set('scanlines', on)),
      item('motion', 'motion', cz.values.motion, (on) => cz.set('motion', on)),
    ],
    choices: [{ id: 'size', label: 'text size', hint: 'letters only, in px', value: String(size), of: SIZES.map((n) => ({ id: String(n), label: String(n) })), pick: (n: string) => cz.set('size', Number(n)) }],
    isDefault: cz.isDefault, reset: cz.reset,
    moved: Object.keys(ex.place).length > 0, putBack: () => px({ place: {} }),
  }

  // ---- inline inputs inside the files

  const ws = v.workspace
  function saveApiKey() {
    const input = slotRefs.current.apiKey
    if (!input?.value.trim()) return
    d.saveKey(input.value.trim())
    input.value = ''
  }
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
    const p = parseTask(t, boxesOf(data), nowOf(data).iso)
    d.addTodo(p.ok && p.task.due === null ? `${t} sun` : t)
    setWeekText('')
  }
  const saveLink = () => {
    const title = texts.linkT.trim()
    const url = texts.linkU.trim()
    if (!title || !url) return
    const w = curWs()
    if (hub) {
      const rows = linkRows(w)
      const row = { label: title, url }
      hub.setLinks(w, ex.linkEdit !== null ? rows.map((l, i) => (i === ex.linkEdit ? row : l)) : [...rows, row], ex.linkEdit !== null ? 'Edited' : 'Added', 'a link')
      return px({ linkAdd: false, linkEdit: null })
    }
    const list = ex.links[w] ?? wsLinksOf(w)
    const item = { label: title, url, site: url.split('/')[0] }
    px({ links: { ...ex.links, [w]: ex.linkEdit !== null ? list.map((l, i) => (i === ex.linkEdit ? item : l)) : [...list, item] }, linkAdd: false, linkEdit: null })
    d.doAct(ex.linkEdit !== null ? 'Edited' : 'Added', 'a link')
  }
  const closeWith = (text: string) => {
    const w = hubWs()
    if (hub && w) hub.closeAll(w, text)
    else d.closeWorkspace(text)
  }
  const saveSheet = () => {
    const link = texts.sheet.trim()
    if (!link) return
    if (hub) {
      hub.setSheet(link)
      return setText('sheet', '')
    }
    px({ sheet: link })
    d.doAct('Linked', 'the Sheet')
  }
  const hint = parseHint(todoText, data)
  const noteSlug = ex.noteView ? slugOf(data, ex.noteView) : undefined
  const slots: Record<Slot, ReactNode> = {
    mailBody: d.hub?.more ? <MailBody d={d} /> : null,
    problemNote: d.hub?.more && noteSlug ? <ProblemNoteBody d={d} slug={noteSlug} /> : null,
    addTodo: (
      <>
        <input ref={ref('addTodo')} className="slot-in" value={todoText} onChange={(e) => setTodoText(e.target.value)} aria-label="Add a to do: title #research fri 90m !"
          placeholder={tips ? 'add a to do: title #research fri 90m !' : 'add a to do'} spellCheck={false}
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
            d.addProblem(problemText, ex.addVerdict === 'Not accepted' ? 'Wrong answer' : ex.addVerdict, ex.addConf)
            if (!d.live && problemTitle(problemText)) setProblemText('')
          }} />
        <span className="tk c-str">"</span><span className="tk c-punc">)</span>
        {problemTitle(problemText) && <span className="inlay c-com" aria-live="polite">  → {problemTitle(problemText)?.toLowerCase()} · {ex.addVerdict.toLowerCase()} · confidence {ex.addConf}</span>}
        <button type="button" className="seg is-lens slot-btn" onClick={() => {
          d.addProblem(problemText, ex.addVerdict === 'Not accepted' ? 'Wrong answer' : ex.addVerdict, ex.addConf)
          if (!d.live && problemTitle(problemText)) setProblemText('')
        }}><span className="tk c-lens">▸ add</span></button>
      </>
    ),
    closeNote: (
      <>
        <input ref={ref('closeNote')} className="slot-in short" value={closeText} onChange={(e) => setCloseText(e.target.value)} aria-label={`Close ${ws.name}: a one-line note`}
          placeholder="where you stopped, one line" spellCheck={false}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              closeWith(closeText)
              setCloseText('')
              setClosing(false)
            } else if (e.key === 'Escape') setClosing(false)
          }} />
        <button type="button" className="seg is-lens slot-btn" onClick={() => {
          closeWith(closeText)
          setCloseText('')
          setClosing(false)
        }}><span className="tk c-lens">▸ close</span></button>
        <button type="button" className="seg is-lens slot-btn" onClick={() => setClosing(false)}><span className="tk c-lens">▸ cancel</span></button>
      </>
    ),
    editTodo: (
      <>
        <input ref={ref('editTodo')} className="slot-in" value={texts.edit} onChange={(e) => { setText('edit', e.target.value); setEditErr(null) }} aria-label="Edit the to do"
          spellCheck={false} onKeyDown={(e) => {
            if (e.key === 'Enter' && ex.editTodo && texts.edit.trim()) {
              if (hub) {
                const t = v.todos.find((q) => q.id === ex.editTodo)
                const error = t ? hub.editTodo(t, texts.edit.trim()) : null
                if (error) return setEditErr(error)
                return px({ editTodo: null })
              }
              px({ todoText: { ...ex.todoText, [ex.editTodo]: texts.edit.trim() }, editTodo: null })
              d.doAct('Edited', 'a to do')
            } else if (e.key === 'Escape') px({ editTodo: null })
          }} />
        {editErr && <span className="inlay c-hot" role="alert">{editErr}</span>}
      </>
    ),
    newWs: (
      <input ref={ref('newWs')} className="slot-in short" value={texts.newWs} onChange={(e) => setText('newWs', e.target.value)} aria-label="New workspace name"
        placeholder="new workspace, then Enter" spellCheck={false} onKeyDown={(e) => {
          if (e.key === 'Enter' && texts.newWs.trim()) {
            d.addWorkspace(texts.newWs)
            setText('newWs', '')
          } else if (e.key === 'Escape') setText('newWs', '')
        }} />
    ),
    renameWs: (
      <input ref={ref('renameWs')} className="slot-in short" value={texts.rename} onChange={(e) => setText('rename', e.target.value)} aria-label="Rename the workspace"
        placeholder="new name, then Enter" spellCheck={false} onKeyDown={(e) => {
          const named = namedWs()
          if (e.key === 'Enter' && texts.rename.trim() && named) {
            d.renameWorkspace(named, texts.rename)
            setText('rename', '')
            px({ renaming: false })
          } else if (e.key === 'Escape') px({ renaming: false })
        }} />
    ),
    sheet: (
      <>
        <input ref={ref('sheet')} className="slot-in short" value={texts.sheet} onChange={(e) => setText('sheet', e.target.value)} aria-label="Google Sheet link"
          placeholder="paste the sheet link" spellCheck={false} onKeyDown={(e) => {
            if (e.key === 'Enter') saveSheet()
          }} />
        <button type="button" className="seg is-lens slot-btn" onClick={saveSheet}><span className="tk c-lens">▸ save link</span></button>
      </>
    ),
    apiKey: (
      <>
        <input ref={ref('apiKey')} type="password" className="slot-in short" aria-label="Anthropic API key, never shown"
          placeholder="paste the key" autoComplete="off" spellCheck={false} onKeyDown={(e) => {
            if (e.key === 'Enter') saveApiKey()
          }} />
        <button type="button" className="seg is-lens slot-btn" onClick={saveApiKey}><span className="tk c-lens">▸ save</span></button>
      </>
    ),
    newNote: (
      <input ref={ref('newNote')} className="slot-in short" value={texts.newNote} onChange={(e) => setText('newNote', e.target.value)} aria-label={`New note in ${ws.name}, by title`}
        placeholder="new note title" spellCheck={false} onKeyDown={(e) => {
          if (e.key === 'Enter') {
            makePage(texts.newNote, `workspaces/${ws.id}`, false)
            setText('newNote', '')
          }
        }} />
    ),
    newPage: (
      <input ref={ref('newPage')} className="slot-in short" value={texts.page} onChange={(e) => setText('page', e.target.value)} aria-label="New page title"
        placeholder="new page title" spellCheck={false} onKeyDown={(e) => {
          if (e.key === 'Enter') {
            const w = noteWs(note, data.notePaths)
            if (ex.treeView === 'dates') makePage(texts.page, 'week', true)
            else makePage(texts.page, w ? `workspaces/${w}` : null, !!w && ex.newPageDate)
            setText('page', '')
          }
        }} />
    ),
    linkAdd: (
      <>
        <input className="slot-in tiny" value={texts.linkT} onChange={(e) => setText('linkT', e.target.value)} aria-label="Link title" placeholder="title" spellCheck={false} />
        <input className="slot-in tiny" value={texts.linkU} onChange={(e) => setText('linkU', e.target.value)} aria-label="Link address" placeholder="address" spellCheck={false}
          onKeyDown={(e) => { if (e.key === 'Enter') saveLink() }} />
        <button type="button" className="seg is-lens slot-btn" onClick={saveLink}><span className="tk c-lens">▸ save</span></button>
      </>
    ),
  }

  // ---- canvases (map and board): zoom, moving, filing a window

  const onCanvasDrag = (e: DragEnd) => {
    if ('key' in e) return px({ place: { ...ex.place, [e.key]: e.place } })
    if (d.live) {
      const [from, id] = e.win.split(':')
      if (from !== e.box) hub?.fileWindow(id, e.box)
      return
    }
    const w = data.workspaces.flatMap((y) => winRows(ctx, y.id)).find((r) => `${r.ws}:${r.i}` === e.win)
    if (!w) return
    px({ movedWin: { ...ex.movedWin, [e.win]: e.box as WorkspaceId } })
    d.doAct('Filed', `${w.app} window in ${data.workspaces.find((y) => y.id === e.box)?.name ?? 'a box'}`)
  }
  const canvasFor = (kind: Doc['canvas']): CanvasProps | undefined => {
    if (kind === 'map') {
      const hit = (cx: number, cy: number) => {
        const lay = mapLayout(data.workspaces.map((w) => w.id), folds, ex.place, winCounts(ctx))
        const f = (Object.entries(lay.pos) as [WorkspaceId, [number, number]][]).find(([id, [bx, by]]) => cx >= bx && cx < bx + 38 && cy >= by && cy < by + lay.h(id))
        return f ? f[0] : null
      }
      return { still: narrow, zoom: ex.zoom, setZoom: (z) => px({ zoom: z }), place: ex.place, onDrag: onCanvasDrag, hit }
    }
    if (kind === 'board') {
      const hit = (cx: number, cy: number) => {
        const cards = boardLayout(v.workspaceList.map((w) => w.id), ex.place, share?.cols.side)
        const lead = 3
        const f = cards.find((c) => cx >= c.x && cx < c.x + c.w && cy - lead >= c.y && cy - lead < c.y + c.h)
        return f && data.workspaces.some((w) => w.id === f.id) ? f.id : null
      }
      return { zoom: ex.bzoom, setZoom: (z) => px({ bzoom: z }), place: ex.place, onDrag: onCanvasDrag, hit }
    }
    return undefined
  }

  // ---- layout

  const np = v.nowPlaying
  const waiting = repliesWaiting(ctx)
  const errors = probs.filter((p) => p.sev === 'error').length
  const warnings = probs.filter((p) => p.sev === 'warning').length
  const rootCls = [
    'v-code-editor', `theme-${theme.id}`, theme.hotFill && 'hotfill', glow && 'glow', narrow && 'narrow', compact && 'compact', tight && 'tight', drawer && 'drawer-open',
  ].filter(Boolean).join(' ')
  const { moves, attrs } = useMotion(cz.values.motion)
  const look = useMemo(() => ({ on: moves, look: theme.id }), [moves, theme.id])
  const groups = usePageIn<HTMLDivElement>(nav.over ?? screen, moves)
  const rootStyle = { ...themeVars(theme), '--fs': `${fs}px` } as CSSProperties
  const showG2 = !!pg.g2 && split
  const status = d.state.status
  // Always there, empty or not, so a screen reader hears each new message.
  const message = <span className={`sb sb-status${tight ? ' chrome' : ''}`} role="status" title={status ?? undefined}>{status && `› ${lc(status)}`}</span>
  const prep = v.prep
  const focusName = v.focus.running && v.focus.what ? lc(v.focus.what) : null

  const toggle = (k: keyof typeof open) => setOpen((o) => ({ ...o, [k]: !o[k] }))
  /** A page in the explorer: a file, or a folder whose arrow opens it here and whose name opens the page. */
  const pageRow = (id: Screen | 'settings' | 'sync' | 'oldnotes', file: string, icon: string, isOpen?: boolean, turn?: () => void) => {
    const on = id === 'settings' ? nav.settings || (!nav.sync && screen === 'models') : id === 'sync' ? nav.sync : !nav.over && screen === (id === 'oldnotes' ? 'notes' : id) && (screen !== 'notes' || nav.oldOpen === (id === 'oldnotes'))
    const n = id === 'settings' || id === 'sync' || id === 'oldnotes' ? 0 : nav.counts[id] ?? 0
    const [word, ext] = [file.replace(/[./].*$/, ''), file.replace(/^[^./]+/, '')]
    return (
      <div className={`exrow page${on ? ' on' : ''}`}>
        {turn ? <button type="button" className="ic" aria-expanded={isOpen} aria-label={`${isOpen ? 'Close' : 'Open'} the ${word} folder`} onClick={turn}>{isOpen ? '▾' : '▸'}</button> : <span className={`ic of-${id}`} aria-hidden="true">{icon}</span>}
        <button type="button" className="nm nv-item" data-page={id} aria-current={on ? 'page' : undefined} onClick={() => {
          setDrawer(false)
          if (id === 'settings') nav.openSettings()
          else if (id === 'sync') nav.openSync()
          else if (id === 'oldnotes') nav.openOldNotes()
          else if (id === 'notes') nav.go('notes')
          else go(id)
        }}>
          {word}<span className="xt">{ext}</span>
          {n > 0 && <span className="cnt" aria-label={`${n} waiting`}>{n}</span>}
        </button>
      </div>
    )
  }
  const showTerm = () => {
    if (!terminal) cz.set('terminal', true)
  }

  return (
    <Moves value={look}>
    <div ref={rootRef} className={rootCls} style={rootStyle} {...attrs}>
      <header className="hd chrome">
        {narrow && (
          <button type="button" className="hd-menu" aria-expanded={drawer} aria-label="Explorer" onClick={() => setDrawer((o) => !o)}>☰</button>
        )}
        <button type="button" className="hd-wm glw c-hot" aria-label="Waypoint, open Today" title="Open Today" onClick={() => nav.go('today')}>
          <MarkPixels />
          {cz.values.wordmark !== 'w' && <NamePixels />}
        </button>
        <span className="hd-path">{narrow ? '' : '~/waypoint'}</span>
        {!d.live && <span className="hd-build" aria-label="Build and signed-in user">{narrow ? '' : 'build 0.9 · tim@gmail'}</span>}
        <span className="sp" />
        <button type="button" className="hd-search" onClick={() => { setPalBox(null); d.openSwitcher() }} aria-keyshortcuts="Control+K Meta+K">
          <span>&gt; search{narrow ? '' : ' or run a command'}</span>
          <span className="kbd">⌘K</span>
        </button>
        <span className="sp" />
        <button className="hd-cp" title="Control · design, color and size" {...nav.dock.triggerProps}>{narrow ? '[+]' : 'Control [+]'}</button>
        <span className="hd-mem" title={`Tracked windows / memory budget. ${GUESS_NOTE}.`}>
          {about(data.workspaces.flatMap((w) => w.windows))}{data.stats.memoryGb.toFixed(1)}G / {data.memBudgetGb}G
        </span>
      </header>

      <aside className="ex chrome" aria-label="Explorer">
        <nav className="ex-tree" aria-label="Pages">
          <div className="ex-home">~/waypoint</div>
          {pageRow('today', 'today.md', '#')}
          {pageRow('map', 'map.wp', '◇')}
          {pageRow('workspaces', 'workspaces/', '', open.workspaces, () => toggle('workspaces'))}
          {open.workspaces && v.workspaces.map((w, i) => {
            const on = screen === 'workspaces' && d.state.wsIndex === i && !ex.extraSel
            return (
              <button type="button" key={w.id} className={`exrow${on ? ' on' : ''}`} aria-current={on || undefined} onClick={() => openWs(i)}
                aria-label={`${w.name}, ${lc(w.state)}, ${w.windows.length} windows`}>
                <span className="ic dot" style={{ color: `var(--w-${w.id}, var(--dim))` }}>{stateGlyph(w)}</span>
                <span className="nm">{w.id}/</span>
                <span className="cnt">{w.windows.length}</span>
              </button>
            )
          })}
          {open.workspaces && v.workspaceList.filter((w) => !w.fixed && !(hub && data.workspaces.some((y) => y.id === w.id))).map((w) => (
            <button type="button" key={w.id} className={`exrow${screen === 'workspaces' && ex.extraSel === w.id ? ' on' : ''}`} onClick={() => openExtra(w.id)}>
              <span className="ic dot">{w.word === 'EMPTY' ? '·' : '◐'}</span>
              <span className="nm">{lc(w.name)}/</span>
              <span className="cnt">{w.tabs.length}</span>
            </button>
          ))}
          {pageRow('notes', 'notes.md', '¶')}
          {nav.hasOld && pageRow('oldnotes', 'old-notes/', '', open.notes, () => toggle('notes'))}
          {nav.hasOld && open.notes && treeOf({ state: st, ui }).map((r) => {
            const pad = { paddingLeft: `${34 + r.depth * 14}px` }
            if (r.folder) {
              return (
                <button type="button" key={r.path} className="exrow" style={pad} aria-expanded={r.open} onClick={() => setTree((t) => ({ ...t, [r.path]: r.open }))}>
                  <span className="ic">{r.open ? '▾' : '▸'}</span>
                  <span className="nm c-dim">{r.name}/</span>
                </button>
              )
            }
            const on = screen === 'notes' && nav.oldOpen && st.noteId === r.id
            return (
              <button type="button" key={r.path} className={`exrow${on ? ' on' : ''}`} style={pad} aria-current={on || undefined} onClick={() => openNote(r.id!)}>
                <span className="ic">{on ? '▸' : ''}</span>
                <span className="nm">{r.name}</span>
              </button>
            )
          })}
          {pageRow('inbox', 'inbox.mbox', '@')}
          {pageRow('calendar', 'week.ics', '▦')}
          {pageRow('prep', 'prep.test.py', 'λ')}
          {pageRow('sync', 'sync.yml', '⟳')}
          {pageRow('settings', 'settings.json', '≡')}
        </nav>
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
      </aside>

      <main className="main">
        <div ref={groups} className={`groups${share?.stack && !nav.over ? ' stack' : ''}`}>
          {nav.over ? (
            <section className="grp set" style={{ flex: '1 1 0' }} aria-label={nav.sync ? 'sync.yml' : 'settings.json'}>
              <nav className="crumbs chrome" aria-label={nav.sync ? 'sync.yml path' : 'settings.json path'}>
                <button type="button" onClick={() => go('map')}>waypoint</button>
                <span className="sep" aria-hidden="true">›</span>
                <span className="cur">{nav.sync ? 'sync.yml' : 'settings.json'}</span>
              </nav>
              {nav.sync ? <SyncPage skin="code" theme={model.theme} d={d} nav={nav} /> : <SettingsPage m={model} skin="code" d={d} nav={nav} />}
            </section>
          ) : (
            <>
              {blankOn ? <BlankNotes from={blank} theme={theme.id} wait={loadOf(d, 'notes') === 'failed' ? '// could not load it' : '// loading'} onHome={() => go('map')} /> : <Group doc={pg.g1} flex={showG2 ? `${share?.flex[0] ?? pg.ratio} 1 0` : '1 1 0'} ctx={ctx} act={act} slots={slots} onPeek={onPeek} canvas={canvasFor(pg.g1.canvas)}
                preview={screen === 'notes' && noteMode === 'preview'} onSource={editNote} />}
              {!blankOn && showG2 && pg.g2 && <Group doc={pg.g2} flex={`${share?.flex[1] ?? 1} 1 0`} ctx={ctx} act={act} slots={slots} onPeek={onPeek} canvas={canvasFor(pg.g2.canvas)} />}
            </>
          )}
        </div>

        {terminal && (
          <section className="term" aria-label="Terminal">
            <div className="term-tabs chrome" role="tablist" aria-label="Panel">
              {(['terminal', 'output', 'problems'] as TermTab[]).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={termTab === t} className={termTab === t ? 'on' : ''} onClick={() => setTermTab(t)}>
                  {t}{t === 'problems' && <span className={errors ? 'c-hot' : 'c-num'}> {probs.length}</span>}
                </button>
              ))}
              <span className="sp" />
              <button type="button" onClick={() => { setItems([]); setHello(false) }}>clear</button>
              <button type="button" aria-label="Hide terminal" onClick={() => cz.set('terminal', false)}>✕</button>
            </div>
            <div className="term-log" ref={logRef} role="tabpanel" aria-label={termTab}>
              {termTab === 'terminal' && hello && !narrow && (
                <div className="hello">
                  <MarkChars size="large" />
                  <NameChars />
                </div>
              )}
              {termTab === 'terminal' && items.map((it, i) => it.kind === 'log' ? (
                <div className="tl" key={i}>
                  <span className="c-dim">{lc(it.e.time).padStart(8)}</span>  <span className="c-key">{lc(it.e.verb).padEnd(8)}</span> <span className="c-txt">{lc(it.e.what)}</span>
                </div>
              ) : <div className={`tl c-${it.c}`} key={i}>{it.t}</div>)}
              {termTab === 'output' && (
                <>
                  <div className="tl c-com">// model runs today, from runs.log</div>
                  {data.runs.map((r) => (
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
                      if (p.id.startsWith('todo:')) setPart('to do', true)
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
              <span className="glw c-br">{d.live ? 'waypoint' : 'tim@waypoint'} ~ ❯</span>
              <input ref={termInput} value={cmd} onChange={(e) => setCmd(e.target.value)} spellCheck={false} autoComplete="off"
                aria-label="Command" placeholder={!tips ? '' : narrow ? 'help · today · ws research' : 'type a command: today · inbox · ws research · focus · help'}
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

      {tight && message}
      <footer className="sbar chrome">
        <span className="sb sb-root">◆ Waypoint</span>
        {ex.down && <button type="button" className="sb c-hot" onClick={() => go('map')}>✗ backend down</button>}
        <button type="button" className="sb wide" onClick={() => { showTerm(); setTermTab('problems') }} title="Open Problems" aria-label={`${errors} urgent, ${warnings} waiting: open Problems`}>
          <span><span className={errors ? 'c-hot' : ''}>{errors} urgent</span>, <span className={warnings ? 'c-num' : ''}>{warnings} waiting</span></span>
        </button>
        <button type="button" className="sb" onClick={() => go('inbox')}><span className="c-hot">✉ {waiting}</span>{narrow ? '' : ' need a reply'}</button>
        {cz.values.timer && (
          <>
            <button type="button" className="sb" onClick={d.toggleFocus} aria-pressed={v.focus.running}>
              <span className="c-br">⏱ {mm(v.focus.left)}</span> {d.state.focus.paused ? 'resume' : v.focus.running ? (focusName && !narrow ? `${focusName.length > 22 ? focusName.slice(0, 21) + '…' : focusName} · pause` : 'pause') : 'start'}
            </button>
            {(v.focus.running || d.state.focus.paused) && <button type="button" className="sb" onClick={d.resetFocus}>reset</button>}
          </>
        )}
        {prep.running && (
          <button type="button" className="sb" onClick={d.togglePrepTimer} aria-label={`Practice ${prep.run}, stop and log`}><span className="c-str">▶ {prep.run}</span>{narrow ? '' : ' practice · stop'}</button>
        )}
        {roomy && <button type="button" className="sb wide" onClick={d.togglePlay} aria-label={`${np.playing ? 'Pause' : 'Play'} ${np.title}`}>♪ {lc(np.title)} {mm(np.pos)}</button>}
        {!tight && message}
        {!ex.down && <button type="button" className="sb wide" onClick={() => go('inbox')}>⟳ google {d.live ? '' : 'synced '}{lc(data.status.find((y) => y.name === 'Google sync')?.detail ?? '')}</button>}
        <span className="sp" />
        <ZoomNow className="sb" />
        <button type="button" className="sb wide" onClick={() => go('models')}>tokens {data.stats.tokensToday} / {d.state.capK}K</button>
        {roomy && <button type="button" className="sb wide" onClick={() => nav.dock.setOpen(true)}>colors: {theme.label}</button>}
        <span className="sb wide c-fg">{lc(nowOf(data).dateShort)}  {lc(nowOf(data).time)}</span>
      </footer>

      <Quick m={model} skin="code" nav={nav} page={SCREENS.find((s) => s.id === screen)?.label} />

      {pk && peekAt && (
        <div className={`peek chrome${peekAt.up ? ' up' : ''}`} role="tooltip" style={{ left: peekAt.x, top: peekAt.y }}>
          <div className="peek-h">{pk.title}</div>
          {pk.lines.map((l, i) => (
            <div className="peek-l" key={i}>{l.s.map((g, j) => <span key={j} className={cls(g.c)}>{g.t}</span>)}</div>
          ))}
        </div>
      )}
      {d.state.switcherOpen && <Palette env={{ d, ctx, px, go, openWs, openExtra, openNote, setTheme, runText, box: palBox }} init={palBox} />}
      {calPick && screen === 'calendar' && <WeekPop d={d} onClose={() => ((calShut.current = Date.now()), setCalPick(null))} style={{ left: calPick.x, top: calPick.y }} />}
      {narrow && drawer && <div className="ex-dim" aria-hidden="true" onClick={() => setDrawer(false)} />}
      {scanlines && <div className="crt" aria-hidden="true" />}
    </div>
    </Moves>
  )
}


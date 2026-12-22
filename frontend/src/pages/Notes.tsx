import { useRememberSelection } from '../styles/selections'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  createNote,
  createTask,
  deleteNote,
  ensureWeek,
  getNodes,
  getNote,
  getNotes,
  getSettings,
  putSetting,
  getTasks,
  NoteChanged,
  saveNote,
  updateTask,
  type NodeRow,
  type NoteDoc,
  type NotesIndex,
  type Task,
} from '../api'
import { isoDate } from '../calendar/week'
import { flusher } from '../flush'
import { inField, isComposing } from '../keys'
import { wikiTarget } from '../notes/links'
import { pagePath, weekBounds, weekProgress, weekTasks } from '../notes/week'
import { DueLine } from '../tasks/DueLine'
import { parseTask } from '../tasks/parse'
import { clock } from '../time'
import { emit, onUi } from '../ui'
import { useNow } from '../useNow'
import NotePreview from './NotePreview'
import NotesLinks from './NotesLinks'
import { isNotesTab, NOTES_TABS, type NotesTab } from '../panels/notesTabs'
import { outline } from '../panels/sidepanels'
import NotesPanels from './NotesPanels'
import NotesTree from './NotesTree'
import { VRULE } from './rules'
import { SectionHead } from './SectionHead'
import './notes.css'

/** A save waits this long after typing stops. */
const SAVE_AFTER_MS = 1000
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

type SaveState = 'saved' | 'dirty' | 'saving' | 'changed' | 'failed'

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function say(text: string): void {
  emit({ type: 'status', text })
}

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number)
  return [y, m, d]
}

/** "Nov 30 – Dec 6". */
function weekLabel(start: string, end: string): string {
  const [, m1, d1] = parts(start)
  const [, m2, d2] = parts(end)
  return `${MON[m1 - 1]} ${d1} – ${MON[m2 - 1]} ${d2}`
}

type Props = {
  /** Notes is the page shown and the palette is closed. */
  active: boolean
  /** Changes on each show of Waypoint. */
  shown: number
}

/**
 * I1: Notes. Left: 01 This week (to dos due Monday to Sunday, an add field, progress) and 02 Pages (the tree,
 * a new page field). Center: 03 the open page, Edit or Preview; it saves a second after typing stops and on ⌘S,
 * and never over a file changed outside Waypoint. It opens on this week's page. Right (V7-N1): 04 Links, the
 * workspace's links; backlinks are a line beside Edit and Preview. The footer says only when git last committed.
 */
export default function Notes({ active, shown }: Props) {
  const now = useNow()
  const today = isoDate(now)
  const bounds = useMemo(() => weekBounds(today), [today])

  const [index, setIndex] = useState<NotesIndex | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [nodes, setNodes] = useState<NodeRow[]>([])
  const [wk, setWk] = useState('')
  const [newName, setNewName] = useState('')

  const [path, setPath] = useState<string | null>(null)
  useRememberSelection(active, 'notes', path)
  const [text, setText] = useState('')
  const [mode, setMode] = useState<'edit' | 'preview'>('edit')
  const [state, setState] = useState<SaveState>('saved')
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [links, setLinks] = useState<string[]>([])
  const [tab, setTabState] = useState<NotesTab>('links')
  const taRef = useRef<HTMLTextAreaElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

  // The page as the editor holds it, as last saved, and the file version that save matches.
  const pathRef = useRef<string | null>(null)
  const textRef = useRef('')
  const savedRef = useRef('')
  const baseRef = useRef('')
  const outsideRef = useRef('')
  const timer = useRef<number | undefined>(undefined)
  const saving = useRef<Promise<boolean> | null>(null)
  const started = useRef(false)
  // P10: a page asked for from the search; the first show opens it instead of this week's page.
  const wanted = useRef<string | null>(null)
  const wkRef = useRef<HTMLInputElement>(null)

  const loadIndex = useCallback(() => {
    getNotes()
      .then((i) => {
        setIndex(i)
        setFailed(null)
      })
      .catch((e: unknown) => setFailed(errorText(e)))
  }, [])

  const loadTasks = useCallback(() => {
    getTasks('all')
      .then(setTasks)
      .catch(() => {})
    getNodes()
      .then(setNodes)
      .catch(() => {})
  }, [])

  /** Saves what the editor holds; false when the file changed outside Waypoint or the save failed. */
  const save = useCallback(async (): Promise<boolean> => {
    window.clearTimeout(timer.current)
    if (saving.current) await saving.current
    const p = pathRef.current
    const body = textRef.current
    if (p === null || body === savedRef.current) return true
    setState('saving')
    const run = saveNote(p, body, baseRef.current).then(
      (r) => {
        if (pathRef.current !== p) return true
        baseRef.current = r.version
        savedRef.current = body
        setSavedAt(Date.now())
        setState(textRef.current === body ? 'saved' : 'dirty')
        return true
      },
      (e: unknown) => {
        if (e instanceof NoteChanged) {
          outsideRef.current = e.version
          setState('changed')
        } else {
          setState('failed')
          say(errorText(e))
        }
        return false
      },
    )
    saving.current = run
    const ok = await run
    saving.current = null
    if (ok) loadIndex()
    return ok
  }, [loadIndex])

  const show = useCallback((d: NoteDoc) => {
    pathRef.current = d.path
    textRef.current = d.text
    savedRef.current = d.text
    baseRef.current = d.version
    setPath(d.path)
    setText(d.text)
    setLinks(d.backlinks)
    setState('saved')
    setSavedAt(null)
    setConfirmDelete(false)
  }, [])

  /** Opens a page once the open one is saved; stays when it can't be. */
  const open = useCallback(
    async (p: string) => {
      if (p !== pathRef.current && !(await save())) {
        say('This page changed outside Waypoint: Reload or Keep mine first')
        return
      }
      try {
        show(await getNote(p))
      } catch (e) {
        say(errorText(e))
      }
    },
    [save, show],
  )

  // Each time Notes shows: this week's page exists (a new one each Monday), the list and to dos reload, and
  // the open page reloads when it changed on disk and holds nothing unsaved. Leaving saves at once.
  useEffect(() => {
    if (!active) {
      void save()
      return
    }
    const first = !started.current
    started.current = true
    ensureWeek()
      .then((w) => {
        loadIndex()
        if (first && pathRef.current === null && wanted.current === null) return open(w.path)
        const p = pathRef.current
        if (p === null || textRef.current !== savedRef.current) return
        return getNote(p).then((d) => {
          if (pathRef.current !== p) return
          setLinks(d.backlinks)
          if (textRef.current === savedRef.current && d.version !== baseRef.current) show(d)
        })
      })
      .catch((e: unknown) => setFailed(errorText(e)))
    loadTasks()
  }, [active, shown, loadIndex, loadTasks, open, save, show])

  // P10: a page found in the search opens here.
  useEffect(
    () =>
      onUi((ev) => {
        if (ev.type !== 'page' || ev.page !== 'notes' || !ev.path) return
        wanted.current = ev.path
        void open(ev.path)
      }),
    [open],
  )

  useEffect(() => {
    getSettings()
      .then((s) => {
        if (isNotesTab(s.notes_tab)) setTabState(s.notes_tab)
      })
      .catch(() => {})
  }, [])
  const setTab = useCallback((t: NotesTab) => {
    setTabState(t)
    putSetting('notes_tab', t).catch(() => {})
  }, [])

  // A focuses the This week field (not while typing in a field).
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e) || inField(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'a' || e.key === 'A') {
        e.preventDefault()
        wkRef.current?.focus()
      } else if (e.key >= '1' && e.key <= '6') {
        e.preventDefault()
        setTab(NOTES_TABS[Number(e.key) - 1].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, setTab])

  useEffect(() => () => window.clearTimeout(timer.current), [])
  // The window hiding, the page unloading, or Waypoint.app quitting saves now, not after the timer.
  useEffect(() => flusher.on(save), [save])

  const onText = (v: string) => {
    textRef.current = v
    setText(v)
    setState((s) => (s === 'changed' ? s : 'dirty'))
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void save(), SAVE_AFTER_MS)
  }

  const onEditorKey = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      void save()
    }
  }

  // After a refused save: take the file as it is now, or save mine over it.
  const reload = () => {
    const p = pathRef.current
    if (p)
      getNote(p).then(
        (d) => show(d),
        (e: unknown) => say(errorText(e)),
      )
  }
  const keepMine = () => {
    baseRef.current = outsideRef.current
    setState('dirty')
    void save()
  }

  const remove = () => {
    const p = pathRef.current
    if (!p) return
    if (!confirmDelete) return setConfirmDelete(true)
    window.clearTimeout(timer.current)
    deleteNote(p)
      .then(() => {
        pathRef.current = null
        setPath(null)
        say('Page deleted')
        loadIndex()
        return ensureWeek().then((w) => open(w.path))
      })
      .catch((e: unknown) => say(errorText(e)))
  }

  /** Makes the page (or finds it made) and opens it; a name the backend would refuse gets a status instead. */
  const createPath = (p: string, done?: () => void): void => {
    createNote(p).then(
      () => {
        done?.()
        loadIndex()
        void open(p)
      },
      (e: unknown) => {
        if (errorText(e) !== 'exists') return say(errorText(e))
        done?.()
        void open(p)
      },
    )
  }
  const createAndOpen = (name: string, done?: () => void): void => {
    const p = pagePath(name)
    if (p === null) return say('A page name is letters, digits, space, _ . - and up to two folders: research/glimpse')
    createPath(p, done)
  }

  const addPage = () => createAndOpen(newName, () => setNewName(''))

  // I2: a [[name]] in Preview opens its page, or makes it when there is none.
  const onWiki = (name: string) => {
    const target = wikiTarget(name, index?.pages ?? [])
    if (target) void open(target)
    else createAndOpen(name)
  }

  // SP-N2: Outline click. The heading is found again in the text as it is now (the list lags typing by
  // 300 ms). Edit: the caret goes to its line start and the browser scrolls it in; Preview: it scrolls in.
  const goHeading = (title: string, line: number) => {
    const fresh = outline(text).filter((h) => h.title === title)
    if (fresh.length === 0) return
    let k = 0
    fresh.forEach((h, i) => {
      if (Math.abs(h.line - line) < Math.abs(fresh[k].line - line)) k = i
    })
    const ta = taRef.current
    if (mode === 'edit' && ta) {
      const at = text.split('\n').slice(0, fresh[k].line).reduce((a, l) => a + l.length + 1, 0)
      ta.focus()
      ta.setSelectionRange(at, at)
    } else {
      const hits = Array.from(bodyRef.current?.querySelectorAll('[data-t]') ?? []).filter(
        (el) => (el.getAttribute('data-t') ?? '').trim() === title,
      )
      hits[Math.min(k, hits.length - 1)]?.scrollIntoView({ block: 'start' })
    }
  }

  const week = useMemo(() => weekTasks(tasks, bounds.start, bounds.end), [tasks, bounds])
  const progress = weekProgress(week)

  const addWeek = () => {
    const r = parseTask(wk, nodes, today)
    if (!r.ok) return say(r.error)
    // No day named: due this Sunday, so it lands in this week's list.
    const t = r.task.due === null ? { ...r.task, due: bounds.end } : r.task
    createTask(t)
      .then(() => {
        setWk('')
        loadTasks()
        emit({ type: 'tasks' })
      })
      .catch((e: unknown) => say(errorText(e)))
  }

  const toggle = (t: Task) => {
    updateTask(t.id, { status: t.status === 'done' ? 'open' : 'done' })
      .then(() => {
        loadTasks()
        emit({ type: 'tasks' })
      })
      .catch((e: unknown) => say(errorText(e)))
  }


  const git = index?.git
  const gitLine = !git
    ? ''
    : !git.ok
      ? 'not in git'
      : git.last_commit_ms === null
        ? 'no commit yet'
        : `last commit ${clock(new Date(git.last_commit_ms))}`
  const meta =
    state === 'saving'
      ? 'saving'
      : state === 'dirty'
        ? 'unsaved'
        : state === 'failed'
          ? 'save failed'
          : savedAt !== null
            ? `saved ${clock(new Date(savedAt))}`
            : 'saved'

  return (
    <>
      <div className="pane nt-left">
        <SectionHead ix="01" title="This week" meta={weekLabel(bounds.start, bounds.end)} />
        <label className="nt-field">
          <span className="v">+</span>
          <input
            ref={wkRef}
            value={wk}
            placeholder="Add a to do for this week"
            aria-label="Add a to do for this week"
            onChange={(e) => setWk(e.target.value)}
            onKeyDown={(e) => {
              if (isComposing(e.nativeEvent)) return
              if (e.key === 'Enter') {
                e.preventDefault()
                addWeek()
              } else if (e.key === 'Escape') setWk('')
            }}
          />
        </label>
        <div className="sb nt-week">
          {week.length === 0 ? <div className="k">Nothing due this week</div> : null}
          {week.map((t) => (
            <div key={t.id} className="tr nt-wrow">
              <button
                className="v"
                aria-label={`${t.status === 'done' ? 'Reopen' : 'Done'}: ${t.title}`}
                onClick={() => toggle(t)}
              >
                {t.status === 'done' ? '[X]' : '[ ]'}
              </button>
              <span className={t.status === 'done' ? 'k nt-wtitle' : 'nt-wtitle'}>
                <DueLine title={t.title} due={t.due} />
              </span>
            </div>
          ))}
          <div className="bar nt-bar">
            {progress.bar} {progress.done}/{progress.total}
          </div>
        </div>
        <SectionHead ix="02" title="Pages" meta={index ? `${index.pages.length} pages` : undefined} />
        <div className="sb nt-tree">
          {failed ? <div className="k">Couldn't read the notes: {failed}</div> : null}
          {index === null && !failed ? <div className="k">Loading</div> : null}
          <NotesTree
            pages={index?.pages ?? []}
            nodes={nodes}
            path={path}
            open={(p) => void open(p)}
            create={createPath}
            del={(label) => (
              <button
                className={confirmDelete ? 'nt-del on' : 'nt-del'}
                aria-label={confirmDelete ? `Delete ${label} now` : `Delete ${label}`}
                onClick={remove}
                onBlur={() => setConfirmDelete(false)}
              >
                {confirmDelete ? 'Delete?' : '✕'}
              </button>
            )}
          />
        </div>
        <label className="nt-field">
          <span className="v">+</span>
          <input
            value={newName}
            placeholder="New page, then Enter"
            aria-label="New page name"
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (isComposing(e.nativeEvent)) return
              if (e.key === 'Enter') {
                e.preventDefault()
                addPage()
              } else if (e.key === 'Escape') setNewName('')
            }}
          />
        </label>
        <div style={{ flex: 1 }} />
        <div className="note" style={{ padding: '8px 12px 10px' }}>
          {gitLine}
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane nt-center">
        <SectionHead
          ix="03"
          title={path ? path.replace(/\.md$/, '') : 'No page'}
          meta={state === 'changed' ? 'not saved' : path ? meta : undefined}
        />
        <div className="sb nt-modes">
          {(['edit', 'preview'] as const).map((m) => (
            <button key={m} className={mode === m ? 'chip on' : 'chip'} onClick={() => setMode(m)}>
              {m === 'edit' ? 'Edit' : 'Preview'}
            </button>
          ))}
          {state === 'changed' ? (
            <span className="nt-changed">
              <span className="k">Changed outside Waypoint</span>
              <button className="chip" onClick={reload}>
                Reload
              </button>
              <button className="chip" onClick={keepMine}>
                Keep mine
              </button>
            </span>
          ) : null}
          {path && links.length > 0 ? (
            <span className="k nt-back" title={links.join(', ')}>
              ← {links.length} {links.length === 1 ? 'page links' : 'pages link'} here
            </span>
          ) : null}
        </div>
        <div className="nt-body" ref={bodyRef}>
          {path === null ? (
            <div className="k">Pick a page, or type a name under Pages</div>
          ) : mode === 'edit' ? (
            <textarea
              className="ta"
              value={text}
              spellCheck={false}
              aria-label="Page text"
              ref={taRef}
              onChange={(e) => onText(e.target.value)}
              onKeyDown={onEditorKey}
            />
          ) : (
            <div className="nt-scroll">
              <NotePreview text={text} onWiki={onWiki} />
            </div>
          )}
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane nt-right">
        <NotesPanels
          tab={tab}
          setTab={setTab}
          path={path}
          text={text}
          index={index}
          backlinks={links}
          savedAt={savedAt}
          now={now.getTime()}
          open={(p) => void open(p)}
          create={createAndOpen}
          goHeading={goHeading}
          linksPanel={<NotesLinks path={path} nodes={nodes} />}
        />
      </div>
    </>
  )
}

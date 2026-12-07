import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  createNote,
  createTask,
  deleteNote,
  ensureWeek,
  getNodes,
  getNote,
  getNotes,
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
import { noteLink, todoLines, wikiTarget } from '../notes/links'
import { tree } from '../notes/tree'
import { pagePath, weekBounds, weekProgress, weekTasks } from '../notes/week'
import { DueLine } from '../tasks/DueLine'
import { parseTask } from '../tasks/parse'
import { clock } from '../time'
import { emit, onUi } from '../ui'
import { useNow } from '../useNow'
import NotePreview from './NotePreview'
import { VRULE } from './rules'
import { SectionHead } from './SectionHead'
import './notes.css'

/** A save waits this long after typing stops. */
const SAVE_AFTER_MS = 1000
/** The backend's longest to do title. */
const MAX_TITLE = 200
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
 * and never over a file changed outside Waypoint. It opens on this week's page. Right (I2): 04 Backlinks, the
 * pages with a [[link]] here, and 05 Linked to dos, this page's open to dos and its - [ ] lines to make into one.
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
  const [text, setText] = useState('')
  const [mode, setMode] = useState<'edit' | 'preview'>('edit')
  const [state, setState] = useState<SaveState>('saved')
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [links, setLinks] = useState<string[]>([])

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

  // A focuses the This week field (not while typing in a field).
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e) || inField(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'a' || e.key === 'A') {
        e.preventDefault()
        wkRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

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
  const createAndOpen = (name: string, done?: () => void): void => {
    const p = pagePath(name)
    if (p === null) return say('A page name is letters, digits, space, _ . - and up to two folders: research/glimpse')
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

  const addPage = () => createAndOpen(newName, () => setNewName(''))

  // I2: a [[name]] in Preview opens its page, or makes it when there is none.
  const onWiki = (name: string) => {
    const target = wikiTarget(name, index?.pages ?? [])
    if (target) void open(target)
    else createAndOpen(name)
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

  const rows = useMemo(() => (index ? tree(index.pages) : []), [index])

  // I2: open to dos linked to this page, then its unchecked lines not yet made into one.
  const link = path ? noteLink(path) : null
  const linked = tasks.filter((t) => t.link !== null && t.link === link)
  const known = new Set(linked.map((t) => t.title.toLowerCase()))
  const lines = path ? todoLines(text).filter((l) => !known.has(l.slice(0, MAX_TITLE).toLowerCase())) : []

  const lineToTask = (line: string) => {
    if (!link) return
    createTask({ title: line.slice(0, MAX_TITLE), link })
      .then(() => {
        loadTasks()
        emit({ type: 'tasks' })
        say('Added to do')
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
          {rows.map((r) =>
            r.kind === 'folder' ? (
              <div key={`d:${r.dir}`} className="tr nt-node k">
                <span>▾ {r.label}</span>
              </div>
            ) : (
              <div key={r.path} className={r.path === path ? 'nt-prow on' : 'nt-prow'}>
                <button
                  className={r.path === path ? 'tr nt-node on' : 'tr nt-node'}
                  aria-current={r.path === path ? 'page' : undefined}
                  onClick={() => void open(r.path)}
                >
                  <span className="nt-name">
                    {r.depth ? '   ' : ''}
                    {r.label}
                  </span>
                  <span className="k">{r.bytes}B</span>
                </button>
                {r.path === path ? (
                  <button
                    className={confirmDelete ? 'nt-del on' : 'nt-del'}
                    aria-label={confirmDelete ? `Delete ${r.label} now` : `Delete ${r.label}`}
                    onClick={remove}
                    onBlur={() => setConfirmDelete(false)}
                  >
                    {confirmDelete ? 'Delete?' : '✕'}
                  </button>
                ) : null}
              </div>
            ),
          )}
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
          Markdown files in git · a new week page starts each Monday{gitLine ? ` · ${gitLine}` : ''}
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
        </div>
        <div className="nt-body">
          {path === null ? (
            <div className="k">Pick a page, or type a name under Pages</div>
          ) : mode === 'edit' ? (
            <textarea
              className="ta"
              value={text}
              spellCheck={false}
              aria-label="Page text"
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
        <SectionHead ix="04" title="Backlinks" meta={path ? String(links.length) : undefined} />
        <div className="sb">
          {path && links.length === 0 ? <div className="k">No pages link here</div> : null}
          {links.map((p) => (
            <button key={p} className="tr nt-node" onClick={() => void open(p)}>
              <span className="nt-name">← {p.replace(/\.md$/, '')}</span>
            </button>
          ))}
        </div>
        <SectionHead
          ix="05"
          title="Linked to dos"
          meta={path ? String(linked.filter((t) => t.status === 'open').length) : undefined}
        />
        <div className="sb nt-linked">
          {path && linked.length === 0 && lines.length === 0 ? (
            <div className="k">No to dos link here. A - [ ] line can become one.</div>
          ) : null}
          {linked
            .filter((t) => t.status === 'open')
            .map((t) => (
              <div key={t.id} className="tr nt-wrow">
                <button className="v" aria-label={`Done: ${t.title}`} onClick={() => toggle(t)}>
                  [ ]
                </button>
                <span className="nt-wtitle">{t.title}</span>
                <span className="k">TO DO</span>
              </div>
            ))}
          {lines.map((l, i) => (
            <div key={`${i}:${l}`} className="tr nt-wrow nt-line">
              <span className="nt-mark">·</span>
              <span className="nt-wtitle">{l}</span>
              <button className="chip" aria-label={`Make a to do: ${l}`} onClick={() => lineToTask(l)}>
                + To do
              </button>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

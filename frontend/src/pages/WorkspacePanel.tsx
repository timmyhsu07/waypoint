import { useWorkspaceLine } from '../styles/drafts'
import { useEffect, useState } from 'react'
import {
  closeWorkspace,
  createNote,
  createTask,
  deleteNode,
  fileFrontWindow,
  getNotes,
  openWorkspace,
  removeWorkspaceItem,
  renameNode,
  saveWorkspaceTabs,
  setParkMode,
  type NotePage,
  type Task,
  type Workspace,
  type WorkspaceItem,
} from '../api'
import { openUrl, post } from '../shell'
import { DueLine } from '../tasks/DueLine'
import { taskMeta } from '../tasks/labels'
import { parseTask } from '../tasks/parse'
import { inWorkspace, workspaceDir, workspacePage } from '../notes/workspace'
import { mailTime } from '../time'
import { noteFileName } from '../workspaces/board'
import { fieldKeys, plural } from '../workspaces/fieldKeys'
import {
  afterClose,
  afterOpen,
  closeSummary,
  host,
  nextPark,
  openSummary,
  parkHint,
  parkLabel,
} from '../workspaces/labels'
import { emit } from '../ui'
import { SectionHead } from './SectionHead'
import { StoryCheck } from './StoryCheck'

/** Runs a request, then says what it did (or why it failed) and reloads the board. */
export type Act = <T>(p: Promise<T>, done: (r: T) => string) => void

type Props = {
  cur: Workspace
  /** DEC3: a fixed workspace can't be renamed or deleted. */
  fixed: boolean
  /** Every workspace, for the to do parser's #box. */
  spaces: Workspace[]
  /** This workspace's open to dos. */
  tasks: Task[]
  today: string
  /** Its saved tabs; null while they load. */
  items: WorkspaceItem[] | null
  now: Date
  /** Changes on each show and after each change, so the story check reloads. */
  shown: number
  act: Act
  onDone: (t: Task) => void
  onDeleted: () => void
}

/**
 * N1, L1-L4, L10, L11, N6: the selected workspace beside the board. Open all brings its Chrome window back (or
 * opens its saved tabs), reopens its Closed windows and launches ChatGPT and Claude; Close… takes a "where I left
 * off" note, parks each tab by its mode, closes its other windows and quits ChatGPT and Claude; Save tabs takes the
 * Chrome window used last; Add last window files the window used just before Waypoint; Rename and Delete.
 */
export function WorkspacePanel({ cur, fixed, spaces, tasks, today, items, now, shown, act, onDone, onDeleted }: Props) {
  const [closing, setClosing] = useState(false)
  const [closeNote, setCloseNote] = useWorkspaceLine('close', cur.id)
  const [naming, setNaming] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [draft, setDraft] = useWorkspaceLine('task', cur.id)
  const [notes, setNotes] = useState<NotePage[] | null>(null)
  const [titling, setTitling] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    getNotes()
      .then((n) => live && setNotes(n.pages.filter((pg) => inWorkspace(pg.path, cur.name))))
      .catch(() => live && setNotes([]))
    return () => {
      live = false
    }
  }, [cur.name, shown])

  const addTodo = () => {
    const r = parseTask(draft, spaces, today)
    if (!r.ok) return emit({ type: 'status', text: r.error })
    act(createTask({ ...r.task, node_id: r.task.node_id ?? cur.id }), () => {
      setDraft('')
      emit({ type: 'tasks' })
      return 'Added to do'
    })
  }

  const newNote = () => {
    const title = titling?.trim() ?? ''
    if (title === '') return setTitling(null)
    const dir = workspaceDir(cur.name)
    const taken = new Set((notes ?? []).map((n) => n.path))
    const stem = noteFileName(title)
    // Never overwrite: the server answers 409 for a path that exists, so a clash tries " 2", " 3"...
    const make = async (): Promise<{ path: string }> => {
      for (let n = 1; n <= 50; n++) {
        const suffix = n === 1 ? '' : ` ${n}`
        const path = `${dir}/${stem.slice(0, 57 - suffix.length).trimEnd()}${suffix}.md`
        if (taken.has(path)) continue
        try {
          return await createNote(path, `# ${title}\n`)
        } catch (e) {
          if (!(e instanceof Error) || !/exists/i.test(e.message)) throw e
        }
      }
      throw new Error('Too many notes with that title')
    }
    act(make(), (r) => {
      setTitling(null)
      emit({ type: 'page', page: 'notes', path: r.path })
      return 'Note made'
    })
  }

  const openAll = () =>
    act(openWorkspace(cur.id), (r) => {
      for (const m of afterOpen(r)) post(m)
      return openSummary(r)
    })

  const closeAll = () => {
    if (!closing) return
    act(closeWorkspace(cur.id, closeNote), (r) => {
      for (const m of afterClose(r)) post(m)
      setClosing(false)
      setCloseNote('')
      return closeSummary(cur.name, r)
    })
  }

  const rename = () => {
    const name = naming?.trim() ?? ''
    if (name === '' || name === cur.name) return setNaming(null)
    act(renameNode(cur.id, name), (n) => {
      setNaming(null)
      return `Renamed to ${n.name}`
    })
  }

  const remove = () =>
    act(deleteNode(cur.id), (r) => {
      setDeleting(false)
      onDeleted()
      return `Deleted ${cur.name}` + (r.moved ? ` · ${plural(r.moved, 'window')} moved to Unsorted` : '')
    })

  // G7: the box named Internships has the zero2sudo story check.
  const story = cur.name.trim().toLowerCase() === 'internships'
  const ix = (n: number) => String(n + (story ? 1 : 0)).padStart(2, '0')
  const tabs = items ?? []
  return (
    <>
      <SectionHead ix="02" title={cur.name} meta={cur.state} />
      <div className="sb">
        <div className="ws-actions">
          <button className="chip on" onClick={openAll}>
            Open all
          </button>
          <button
            className={!closing ? 'chip' : 'chip on'}
            onClick={() => setClosing(!closing)}
          >
            Close…
          </button>
          <button
            className="chip"
            onClick={() => act(saveWorkspaceTabs(cur.id), (r) => `Saved ${plural(r.saved, 'tab')}`)}
          >
            Save tabs
          </button>
          <button
            className="chip"
            title="Adds the window you used just before Waypoint to this workspace"
            onClick={() => act(fileFrontWindow(cur.id), (w) => `Added a ${w.app} window to ${cur.name}`)}
          >
            Add last window
          </button>
        </div>
        {closing ? (
          <label className="todo-add ws-note-field">
            <span className="v">✎</span>
            <input
              autoFocus
              value={closeNote}
              maxLength={200}
              placeholder="Where you left off · Enter closes, Esc cancels"
              onChange={(e) => setCloseNote(e.target.value)}
              onKeyDown={fieldKeys(closeAll, () => { setClosing(false); setCloseNote('') })}
              aria-label="Where you left off"
            />
          </label>
        ) : null}
        {cur.note ? (
          <div className="ws-note">
            <span className="k">LEFT OFF</span> {cur.note}
            {cur.last_closed_ms !== null ? <span className="k"> · {mailTime(cur.last_closed_ms, now)}</span> : null}
          </div>
        ) : null}
        {fixed ? null : (
          <>
            <div className="ws-actions">
              {naming === null ? (
                <button className="chip" onClick={() => setNaming(cur.name)}>
                  Rename
                </button>
              ) : (
                <label className="todo-add ws-rename">
                  <span className="v">✎</span>
                  <input
                    autoFocus
                    value={naming}
                    maxLength={60}
                    onChange={(e) => setNaming(e.target.value)}
                    onKeyDown={fieldKeys(rename, () => setNaming(null))}
                    aria-label="New name"
                  />
                </label>
              )}
              {deleting ? (
                <>
                  <button className="chip on ws-danger" onClick={remove}>
                    Delete {cur.name}
                  </button>
                  <button className="chip" onClick={() => setDeleting(false)}>
                    Keep it
                  </button>
                </>
              ) : (
                <button className="chip" onClick={() => setDeleting(true)} title="Its windows and to dos go to Unsorted">
                  Delete…
                </button>
              )}
            </div>
            {deleting ? (
              <div className="k ws-note">Its windows and to dos move to Unsorted; its Notes page stays.</div>
            ) : null}
          </>
        )}
      </div>
      {story ? <StoryCheck ix="03" shown={shown} /> : null}
      <SectionHead ix={ix(3)} title="Tabs" meta={items ? `${tabs.length} saved` : undefined} />
      <div className="sb ws-scroll">
        {tabs.map((i) => (
          <div key={i.id} className="tr ws-tab">
            <button className="ws-name ws-link" onClick={() => openUrl(i.url)} title={i.url}>
              {i.title || i.url}
            </button>
            <span className="k ws-host">{host(i.url)}</span>
            <button
              className={i.park_mode === 'close' ? 'chip' : 'chip on'}
              title={`On close: ${parkLabel(i.park_mode)}, ${parkHint(i.park_mode)}. Click for Close, Sleep or Live`}
              onClick={() =>
                act(
                  setParkMode(cur.id, i.id, nextPark(i.park_mode)),
                  (r) => `On close: ${parkLabel(r.park_mode)}, ${parkHint(r.park_mode)}`,
                )
              }
            >
              {parkLabel(i.park_mode)}
            </button>
            <button
              className="k ws-x"
              aria-label={`Forget ${i.title || 'this tab'}`}
              onClick={() => act(removeWorkspaceItem(cur.id, i.id), () => 'Tab forgotten')}
            >
              ✕
            </button>
          </div>
        ))}
        {items && tabs.length === 0 ? (
          <div className="k">No tabs saved. Save tabs takes the Chrome window you used last.</div>
        ) : null}
      </div>
      <SectionHead ix={ix(4)} title="To do" meta={String(tasks.length)} />
      <div className="sb ws-scroll">
        {tasks.map((t) => (
          <div key={t.id} className="tr wb-todo">
            <button className="k ws-x" aria-label={`Done: ${t.title}`} onClick={() => onDone(t)}>
              ○
            </button>
            <span className="ws-name">
              <DueLine title={t.title} due={t.due} />
            </span>
            <span className="k">{taskMeta({ box: null, minutes: t.minutes })}</span>
          </div>
        ))}
        <label className="todo-add">
          <span className="v">+</span>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={fieldKeys(addTodo, () => setDraft(''))}
            aria-label={`Add a to do to ${cur.name}`}
          />
        </label>
      </div>
      <SectionHead ix={ix(5)} title="Notes" meta={notes ? String(notes.length) : undefined} />
      <div className="sb ws-scroll">
        {[...(notes ?? [])]
          .sort((a, b) => b.mtime_ms - a.mtime_ms)
          .map((n) => (
            <div key={n.path} className="tr ws-tab">
              <button
                className="ws-name ws-link"
                onClick={() => emit({ type: 'page', page: 'notes', path: n.path })}
                title={n.path}
              >
                {n.path === workspacePage(cur.name) ? cur.name : (n.path.split('/').pop() ?? n.path).replace(/\.md$/, '')}
              </button>
              <span className="k">{mailTime(n.mtime_ms, now)}</span>
            </div>
          ))}
        {titling === null ? (
          <button className="chip" onClick={() => setTitling('')}>
            + New note
          </button>
        ) : (
          <label className="todo-add">
            <span className="v">+</span>
            <input
              autoFocus
              value={titling}
              maxLength={60}
              placeholder="Title"
              onChange={(e) => setTitling(e.target.value)}
              onKeyDown={fieldKeys(newNote, () => setTitling(null))}
              aria-label="New note title"
            />
          </label>
        )}
      </div>
      <SectionHead ix={ix(6)} title="Last" />
      <div className="sb">
        <div className="tr ws-group">
          <span className="k">OPENED</span>
          <span>{cur.last_opened_ms === null ? 'never' : mailTime(cur.last_opened_ms, now)}</span>
        </div>
        <div className="tr ws-group">
          <span className="k">CLOSED</span>
          <span>{cur.last_closed_ms === null ? 'never' : mailTime(cur.last_closed_ms, now)}</span>
        </div>
        <div className="tr ws-group">
          <span className="k">CHROME</span>
          <span>{cur.window_open ? 'window open' : 'no window'}</span>
        </div>
      </div>
      <div className="note" style={{ padding: '8px 12px 10px', marginTop: 'auto' }}>
        On close, Chrome sleeps in its window, VS Code and Obsidian reopen on their folder or note, ChatGPT and Claude
        quit · 0 tokens
      </div>
    </>
  )
}

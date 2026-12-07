import { useState } from 'react'
import {
  closeWorkspace,
  deleteNode,
  fileFrontWindow,
  openWorkspace,
  removeWorkspaceItem,
  renameNode,
  saveWorkspaceTabs,
  setParkMode,
  type Workspace,
  type WorkspaceItem,
} from '../api'
import { openUrl, post } from '../shell'
import { mailTime } from '../time'
import { fieldKeys, plural } from '../workspaces/fieldKeys'
import { afterClose, afterOpen, host, nextPark, parkLabel } from '../workspaces/labels'
import { Pipeline } from './Pipeline'
import { SectionHead } from './SectionHead'

/** Runs a request, then says what it did (or why it failed) and reloads the board. */
export type Act = <T>(p: Promise<T>, done: (r: T) => string) => void

type Props = {
  cur: Workspace
  /** Its saved tabs; null while they load. */
  items: WorkspaceItem[] | null
  now: Date
  /** Changes on each show and after each change, so the pipeline reloads. */
  shown: number
  act: Act
  onDeleted: () => void
}

/**
 * N1, L1-L4, L10: the selected workspace beside the board. Open all opens its saved tabs and reopens its Closed
 * windows; Close… takes a "where I left off" note and parks each tab by its mode; Save tabs takes the Chrome
 * window used last; Add last window files the window used just before Waypoint; Rename and Delete.
 */
export function WorkspacePanel({ cur, items, now, shown, act, onDeleted }: Props) {
  const [closing, setClosing] = useState<string | null>(null)
  const [naming, setNaming] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const openAll = () =>
    act(openWorkspace(cur.id), (r) => {
      for (const m of afterOpen(r)) post(m)
      const parts = [r.window_id !== null && r.opened + r.reused === 0 ? 'Chrome window focused' : '']
      if (r.opened + r.reused > 0) parts.push(`Opened ${plural(r.opened + r.reused, 'tab')}`)
      if (r.reopen.length > 0) parts.push(`reopened ${plural(r.reopen.length, 'window')}`)
      const did = parts.filter((s) => s !== '').join(', ') || 'Nothing to open'
      return r.note ? `${did} · Left off: ${r.note}` : did
    })

  const closeAll = () => {
    if (closing === null) return
    act(closeWorkspace(cur.id, closing), (r) => {
      for (const m of afterClose(r)) post(m)
      setClosing(null)
      const tabs = [
        r.closed ? `${r.closed} closed` : '',
        r.slept ? `${r.slept} asleep` : '',
        r.live ? `${r.live} kept live` : '',
      ].filter((s) => s !== '')
      const parts = [
        tabs.length ? `Tabs: ${tabs.join(', ')}` : '',
        r.close_wids.length ? plural(r.close_wids.length, 'window') + ' closed' : '',
      ].filter((s) => s !== '')
      return `Closed ${cur.name}` + (parts.length ? ` · ${parts.join(' · ')}` : '')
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

  // G1: the box named Internships shows the application pipeline.
  const pipeline = cur.name.trim().toLowerCase() === 'internships'
  const ix = (n: number) => String(n + (pipeline ? 1 : 0)).padStart(2, '0')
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
            className={closing === null ? 'chip' : 'chip on'}
            onClick={() => setClosing(closing === null ? '' : null)}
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
        {closing !== null ? (
          <label className="todo-add ws-note-field">
            <span className="v">✎</span>
            <input
              autoFocus
              value={closing}
              maxLength={200}
              placeholder="Where you left off · Enter closes, Esc cancels"
              onChange={(e) => setClosing(e.target.value)}
              onKeyDown={fieldKeys(closeAll, () => setClosing(null))}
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
      </div>
      {pipeline ? <Pipeline ix="03" shown={shown} /> : null}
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
              title="On close: Close, Sleep or Keep live"
              onClick={() =>
                act(setParkMode(cur.id, i.id, nextPark(i.park_mode)), (r) => `On close: ${parkLabel(r.park_mode)}`)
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
      <SectionHead ix={ix(4)} title="Last" />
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
        Saves pointers, not app state · 0 tokens
      </div>
    </>
  )
}

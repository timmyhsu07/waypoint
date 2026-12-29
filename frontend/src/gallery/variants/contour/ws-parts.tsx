// Contour: the pieces of a workspace that the Summit view and the Board's cards share: New workspace, Rename and
// Delete (with a confirm), Close with a note, the left-off note, saved tabs, the workspace's notes, its Chrome
// facts, the Internships check and the Sheet link.

import { useBoxLine } from '../../../styles/drafts'
import { useState } from 'react'
import type { TabMode } from '../../sample'
import type { Demo } from '../../useDemo'
import { FOLDER_WS } from './helpers'
import { Label } from './parts'
import { useX } from './xstate'
import { emit } from '../../../ui'

const MODE_WORD: Record<TabMode, string> = { close: 'Close', sleep: 'Sleep', live: 'Live' }

/** Run an action on a workspace: select it first when it is one of the five fixed ones, else say what it did. */
export function onWs(d: Demo, id: string, run: () => void, fallback: [string, string]) {
  const i = d.view.workspaces.findIndex((w) => w.id === id)
  if (i >= 0) {
    d.selectWorkspace(i)
    run()
  } else d.doAct(fallback[0], fallback[1])
}

export function NewWorkspace({ d }: { d: Demo }) {
  const [name, setName] = useState('')
  return (
    <form
      className="ct-add"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        d.addWorkspace(name)
        setName('')
      }}
    >
      <label className="ct-add-row">
        <span className="ct-sr">New workspace name</span>
        <span className="ct-add-prompt" aria-hidden="true">+</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New workspace" autoComplete="off" />
      </label>
    </form>
  )
}

export function RenameDelete({ d, id, name, fixed }: { d: Demo; id: string; name: string; fixed: boolean }) {
  const [mode, setMode] = useState<'idle' | 'rename' | 'delete'>('idle')
  const [text, setText] = useState(name)
  if (mode === 'rename')
    return (
      <form className="ct-actions" onSubmit={(e) => { e.preventDefault(); d.renameWorkspace(id, text); setMode('idle') }}>
        <label className="ct-field">
          <span className="ct-sr">New name</span>
          <input autoFocus value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <button type="submit" className="ct-btn is-small is-primary">Save name</button>
        <button type="button" className="ct-btn is-small" onClick={() => setMode('idle')}>Cancel</button>
      </form>
    )
  if (mode === 'delete')
    return (
      <div className="ct-actions" role="alertdialog" aria-label={`Delete ${name}`}>
        <span className="ct-meta">Delete {name}? Its windows stay open.</span>
        <button type="button" className="ct-btn is-small is-stop" onClick={() => { d.deleteWorkspace(id); setMode('idle') }}>Delete</button>
        <button type="button" className="ct-btn is-small" onClick={() => setMode('idle')}>Cancel</button>
      </div>
    )
  return (
    <div className="ct-actions">
      <button type="button" className="ct-btn is-small" disabled={fixed} title={fixed ? 'A fixed workspace cannot be renamed' : undefined} onClick={() => { setText(name); setMode('rename') }}>
        Rename
      </button>
      <button type="button" className="ct-btn is-small" disabled={fixed} title={fixed ? 'A fixed workspace cannot be deleted' : undefined} onClick={() => setMode('delete')}>
        Delete…
      </button>
    </div>
  )
}

export function CloseForm({ d, id, name, onDone }: { d: Demo; id: string; name: string; onDone: () => void }) {
  const [note, setNote] = useBoxLine(d, 'close', id)
  return (
    <form
      className="ct-close"
      onSubmit={(e) => {
        e.preventDefault()
        d.closeWorkspace(id, note)
        setNote('')
        onDone()
      }}
    >
      <label className="ct-field">
        <span className="ct-meta">Where you left off, one line</span>
        <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="Seed 2 drifts after epoch 40" autoComplete="off" />
      </label>
      <div className="ct-actions">
        <button type="submit" className="ct-btn is-primary is-small">Close {name}</button>
        <button type="button" className="ct-btn is-small" onClick={onDone}>Cancel</button>
      </div>
    </form>
  )
}

export function LeftOff({ d, id }: { d: Demo; id: string }) {
  const { x } = useX()
  const note = d.state.wsLeftOff[id]
  if (!note) return <p className="ct-quiet">No note yet.</p>
  return (
    <p className="ct-lastnote">
      <span className="ct-meta">Left off {d.live ? '' : x.leftAt[id] ?? 'just now'}</span> <span className="ct-serif-inline">“{note}”</span>
    </p>
  )
}

export function ChromeFacts({ id }: { id: string }) {
  const { x } = useX()
  if (!x.seeded) return null
  return (
    <dl className="ct-kv ct-chrome">
      <div>
        <dt>Last opened</dt>
        <dd className="ct-num">{x.openedAt[id] ?? 'Never'}</dd>
      </div>
      <div>
        <dt>Last closed</dt>
        <dd className="ct-num">{x.leftAt[id] ?? 'Never'}</dd>
      </div>
      <div>
        <dt>Chrome window</dt>
        <dd>{x.chrome[id] ? 'Open' : 'Not open'}</dd>
      </div>
    </dl>
  )
}

export function SavedTabs({ d, id }: { d: Demo; id: string }) {
  const tabs = d.view.workspaceList.find((w) => w.id === id)?.tabs ?? []
  return (
    <>
      <Label as="h3" aside={`${tabs.length} saved`}>
        Saved tabs
      </Label>
      {tabs.length ? (
        <ul className="ct-tabs">
          {tabs.map((t, i) => (
            <li key={`${t.title}-${i}`} className="ct-tab" data-mode={t.mode}>
              {d.live ? <span className="ct-tab-title">{t.title}</span> : <button type="button" className="ct-tab-title ct-link" onClick={() => d.doAct('Opened', `tab ${t.title}`)}>
                {t.title}
              </button>}
              <span className="ct-tab-site">{t.site}</span>
              <span className="ct-actions">
                <button type="button" className="ct-btn is-small" aria-label={`Mode for ${t.title}: ${MODE_WORD[t.mode]}. Change`} onClick={() => d.cycleTabMode(id, i)}>
                  {MODE_WORD[t.mode]}
                </button>
                <button type="button" className="ct-btn is-small" onClick={() => d.forgetTab(id, i)} aria-label={`Forget ${t.title}`}>
                  Forget
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ct-quiet">No saved tabs.</p>
      )}
    </>
  )
}

export function WsNotes({ d, id }: { d: Demo; id: string }) {
  const [title, setTitle] = useState('')
  const notes = d.state.data.notes.filter((n) => (d.state.data.noteWs[n.id] ?? FOLDER_WS[n.folder]) === id)
  return (
    <>
      <Label as="h3" aside={notes.length}>
        Notes
      </Label>
      <ul className="ct-rows">
        {notes.map((n) => (
          <li key={n.id}>
            <button type="button" className="ct-row ct-row-btn" onClick={() => { d.selectNote(n.id); d.go('notes') }}>
              <span className="ct-row-main">{n.title}</span>
              <span className="ct-row-meta">{n.edited}</span>
            </button>
          </li>
        ))}
      </ul>
      {!d.live && <form
        className="ct-add"
        onSubmit={(e) => {
          e.preventDefault()
          if (!title.trim()) return
          d.doAct('Created', `note ${title.trim()}`)
          setTitle('')
        }}
      >
        <label className="ct-add-row">
          <span className="ct-sr">New note title</span>
          <span className="ct-add-prompt" aria-hidden="true">+</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New note" autoComplete="off" />
        </label>
      </form>}
    </>
  )
}

export function Internships({ d }: { d: Demo }) {
  const { x, set } = useX()
  const [link, setLink] = useState(x.sheetLink)
  const STORY_CHECK = d.state.data.storyCheck
  return (
    <>
      <Label as="h3">zero2sudo</Label>
      <p className="ct-hint">
        Last check {STORY_CHECK.last}: {STORY_CHECK.frames} frames, {STORY_CHECK.found} internships found.
      </p>
      <button type="button" className="ct-btn is-small" onClick={() => emit({ type: 'page', page: 'sync' })}>
        Sync
      </button>
      <Label as="h3" aside={`${d.view.suggestions.filter((s) => !s.state).length} waiting`}>
        Suggested
      </Label>
      <ul className="ct-sugg">
        {d.view.suggestions.map((s) => (
          <li key={s.company} data-state={s.state ?? undefined}>
            <span className="ct-sugg-co">{s.company}</span>
            <span className="ct-t2">{s.role}</span>
            <span className="ct-meta">
              {!d.live && `${s.place}, `}deadline {s.deadline}
            </span>
            {s.state ? (
              <span className="ct-sugg-done">{s.state === 'added' ? 'Added to the Sheet' : 'Skipped'}</span>
            ) : (
              <span className="ct-sugg-btns">
                <button type="button" className="ct-btn is-small" onClick={() => d.addSuggestion(s.index)} aria-label={`Add ${s.company} to the Sheet`}>Add</button>
                <button type="button" className="ct-btn is-small" onClick={() => d.skipSuggestion(s.index)} aria-label={`Skip ${s.company}`}>Skip</button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {!d.live && <form className="ct-add" onSubmit={(e) => { e.preventDefault(); set({ sheetLink: link }); d.doAct('Linked', link.trim() ? 'the Sheet' : 'no Sheet') }}>
        <label className="ct-add-row">
          <span className="ct-sr">Sheet link</span>
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Sheet link" autoComplete="off" spellCheck={false} />
        </label>
        <button type="submit" className="ct-btn is-small">Save link</button>
      </form>}
    </>
  )
}

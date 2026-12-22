// Abstract, white on black: Workspaces. A board of cards on a canvas (pan, zoom, fit); the selected one's
// controls (Open all, Close, Save tabs, rename, saved tabs) sit at the left, its to dos, notes and the
// Internships tools at the right.

import { useBoxLine } from '../../../styles/drafts'
import { useRef, useState } from 'react'
import type { Demo } from '../../useDemo'
import { Canvas, dragProps, useZoom, wasDragged } from './canvas'
import { WS_LAST, windowRows, type WinRow } from './data'
import { liveMemGb } from './helpers'
import { Head, TodoList, useKeys } from './parts'
import { useLocal } from './store'

const EXTENT = { w: 1100, h: 760 }
const snap = (n: number) => Math.round(n / 25) * 25
const TAB_WORD = { close: 'Close', sleep: 'Sleep', live: 'Live' } as const

type Card = Demo['view']['workspaceList'][number]

export function WorkspacesScreen({ d }: { d: Demo }) {
  const v = d.view
  const { s } = useLocal()
  const fieldRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const list = v.workspaceList
  // Live actions resolve their target from wsIndex, including before the first click.
  const selectedId = d.live ? d.state.data.workspaces[d.state.wsIndex]?.id : s.sel
  const sel = list.find((w) => w.id === selectedId) ?? list[0]
  useKeys({ a: () => (sel ? fieldRefs.current[sel.id]?.focus() : undefined) })

  const wins = windowRows(v.workspaces, s.closed, d.live)

  return (
    <div className="ad-screen">
      {sel ? <Detail d={d} card={sel} wins={wins.filter((w) => (s.boxOf[w.key] ?? w.ws) === sel.id)} /> : <section className="ad-side" aria-label="No workspace" />}

      <section className="ad-center is-canvas" aria-label="Workspace board">
        <div className="ad-wsbar">
          {adding ? (
            <form
              className="ad-inline"
              onSubmit={(e) => {
                e.preventDefault()
                if (!newName.trim()) return
                d.addWorkspace(newName)
                setNewName('')
                setAdding(false)
              }}
            >
              <input
                className="ad-input"
                autoFocus
                aria-label="Name of the new workspace"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation()
                    setAdding(false)
                    setNewName('')
                  }
                }}
                placeholder="Workspace name"
              />
              <button type="submit" className="ad-btn is-primary">
                Create
              </button>
            </form>
          ) : (
            <button type="button" className="ad-btn" onClick={() => setAdding(true)}>
              + New workspace
            </button>
          )}
          <span className="ad-meta">{list.length} workspaces</span>
        </div>
        <Canvas id="board" extent={{ ...EXTENT, h: Math.max(EXTENT.h, Math.ceil(list.length / 3) * 360 + 40) }} label="Workspace board">
          {list.map((w, i) => (
            <BoardCard
              key={w.id}
              d={d}
              card={w}
              index={i}
              wins={wins.filter((x) => (s.boxOf[x.key] ?? x.ws) === w.id)}
              selected={w.id === sel?.id}
              registerField={(el) => (fieldRefs.current[w.id] = el)}
            />
          ))}
        </Canvas>
      </section>

      {sel ? <Right d={d} card={sel} /> : <section className="ad-side" aria-label="No workspace" />}
    </div>
  )
}

function BoardCard({ d, card, index, wins, selected, registerField }: { d: Demo; card: Card; index: number; wins: WinRow[]; selected: boolean; registerField: (el: HTMLInputElement | null) => void }) {
  const { s, up } = useLocal()
  const z = useZoom()
  const def = { x: 20 + (index % 3) * 350, y: 20 + Math.floor(index / 3) * 360, w: 325, h: 330 }
  const pos = s.places[`board:${card.id}`] ?? def
  const todos = d.view.todos.filter((t) => t.ws === card.id)
  const open = todos.filter((t) => !t.done)
  const [text, setText] = useBoxLine(d, 'task', card.id)
  const set = (patch: Partial<typeof pos>) => up((c) => ({ places: { ...c.places, [`board:${card.id}`]: { ...pos, ...patch } } }))
  const select = () => {
    up({ sel: card.id })
    const i = d.state.data.workspaces.findIndex((w) => w.id === card.id)
    if (i >= 0) d.selectWorkspace(i)
  }
  const head = dragProps(() => pos, (x, y) => set({ x, y }), z)
  const size = dragProps(() => ({ x: pos.w, y: pos.h }), (x, y) => set({ w: Math.max(250, snap(x)), h: Math.max(225, snap(y)) }), z)
  const show = (r: WinRow) => {
    if (d.live && r.index !== null) return d.flipWindow(r.ws, r.index)
    if (r.state === 'CLOSED') {
      up({ closed: { ...s.closed, [r.key]: false } })
      d.doAct('Reopened', r.title)
    } else if (r.state === 'HIDDEN' && r.index !== null) d.flipWindow(r.ws, r.index)
    else d.doAct('Showed', r.title)
  }
  const fixedWs = d.state.data.workspaces.some((w) => w.id === card.id)
  return (
    <article className={`ad-card${selected ? ' is-sel' : ''}`} style={{ left: pos.x, top: pos.y, width: pos.w, height: pos.h }} aria-label={card.name}>
      <button
        type="button"
        className="ad-box-head"
        {...head}
        onClick={() => {
          if (!wasDragged()) select()
        }}
        aria-pressed={selected}
        aria-label={`${card.name}, ${card.word}. Drag to move, click to select`}
      >
        <span className="ad-box-name">{card.name}</span>
        <span className="ad-meta">
          {card.word} · {wins.length} windows, {open.length} to dos, {card.tabs.length} tabs
        </span>
      </button>
      <div className="ad-card-body">
        <ul className="ad-rows">
          {wins.map((r) => (
            <li key={r.key}>
              <button type="button" className={`ad-winrow is-${r.state.toLowerCase()}`} title={d.live ? r.state === 'OPEN' ? 'Hide window' : 'Show window' : undefined} onClick={() => show(r)}>
                <span className="ad-winrow-t">
                  {r.app}, {r.title}
                </span>
                <span className="ad-meta">{r.state}</span>
              </button>
            </li>
          ))}
        </ul>
        <ul className="ad-rows">
          {(d.live ? open : open.slice(0, 3)).map((t) => (
            <li key={t.id}>
              <button type="button" className="ad-todo ad-todo-sm" aria-pressed={t.done} onClick={() => d.toggleTodo(t.id)}>
                <span className="ad-check" aria-hidden="true" />
                <span className="ad-todo-text">{t.text}</span>
              </button>
            </li>
          ))}
        </ul>
        <form
          className="ad-inline"
          onSubmit={(e) => {
            e.preventDefault()
            if (!text.trim()) return
            d.addTodo(fixedWs ? `${text} #${card.name.toLowerCase()}` : text)
            setText('')
          }}
        >
          <input
            ref={registerField}
            className="ad-input"
            aria-label={`Add a to do to ${card.name}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setText('')
            }}
            placeholder="Add a to do"
            autoComplete="off"
          />
        </form>
      </div>
      <span className="ad-resize" {...size} aria-hidden="true" />
    </article>
  )
}

function Detail({ d, card, wins }: { d: Demo; card: Card; wins: WinRow[] }) {
  const { s, up } = useLocal()
  const fixedIndex = d.state.data.workspaces.findIndex((w) => w.id === card.id)
  const view = d.view.workspaces.find((w) => w.id === card.id)
  const [closing, setClosing] = useState(false)
  const [note, setNote] = useBoxLine(d, 'close', card.id)
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState('')
  const [confirm, setConfirm] = useState(false)
  const live = view ? liveMemGb(view.windows) : 0
  const last = d.live ? undefined : WS_LAST[card.id]
  const chrome = wins.some((w) => w.app === 'Chrome' && w.state !== 'CLOSED')
  const leftAt = s.leftAt[card.id] ?? last?.closed ?? 'Never'
  const fixedNote = card.fixed ? 'Fixed workspace' : undefined
  const onTabs = d.state.wsTabs[card.id] ?? []

  const act = (verb: string, what: string) => d.doAct(verb, what)
  return (
    <section className="ad-side" aria-label={`${card.name} controls`}>
      <div>
        <Head aside={card.word}>{card.name}</Head>
        <p className="ad-serif" style={{ fontSize: 18 }}>
          {view?.sub ?? 'A workspace you made'}
        </p>
        <p className="ad-meta" style={{ marginTop: 8 }}>
          {view ? `${view.memGb.toFixed(1)} of ${d.state.data.memBudgetGb} GB, ${live.toFixed(2)} GB live` : 'No windows yet'}
        </p>
      </div>

      <div className="ad-actions">
        <button type="button" className="ad-btn is-primary" onClick={() => (fixedIndex >= 0 ? d.openAll() : act('Opened', `all of ${card.name}`))}>
          Open all
        </button>
        <button type="button" className="ad-btn" aria-expanded={closing} onClick={() => setClosing((c) => !c)}>
          Close…
        </button>
        <button type="button" className="ad-btn" onClick={() => (fixedIndex >= 0 ? d.saveTabs() : act('Saved', `tabs to ${card.name}`))}>
          Save tabs
        </button>
        <button type="button" className="ad-btn" onClick={() => (fixedIndex >= 0 ? d.addLastWindow() : act('Added', `last window to ${card.name}`))}>
          Add last window
        </button>
      </div>

      {closing ? (
        <form
          className="ad-field"
          onSubmit={(e) => {
            e.preventDefault()
            d.closeWorkspace(card.id, note)
            if (!d.live) up({ leftAt: { ...s.leftAt, [card.id]: 'Today, 5:20 PM' } })
            setClosing(false)
            setNote('')
          }}
        >
          <label className="ad-meta" htmlFor="ad-close-note">
            Where you left off
          </label>
          <input
            id="ad-close-note"
            className="ad-input"
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setClosing(false)
              }
            }}
            placeholder="One line"
            autoComplete="off"
          />
        </form>
      ) : null}

      <ul className="ad-rows">
        <li className="ad-kv">
          <span>Left off</span>
          <span>{d.state.wsLeftOff[card.id] || 'No note'}</span>
        </li>
        {!d.live && <><li className="ad-kv">
          <span>Written</span>
          <span>{leftAt}</span>
        </li>
        <li className="ad-kv">
          <span>Last opened</span>
          <span>{last?.opened ?? 'Never'}</span>
        </li>
        <li className="ad-kv">
          <span>Last closed</span>
          <span>{last?.closed ?? 'Never'}</span>
        </li></>}
        <li className="ad-kv">
          <span>Chrome window</span>
          <span>{chrome ? 'Open' : 'Not open'}</span>
        </li>
      </ul>

      <div>
        <Head aside={fixedNote}>Name</Head>
        {renaming ? (
          <form
            className="ad-inline"
            onSubmit={(e) => {
              e.preventDefault()
              d.renameWorkspace(card.id, name)
              setRenaming(false)
            }}
          >
            <input
              className="ad-input"
              autoFocus
              aria-label="New name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setRenaming(false)
                }
              }}
            />
            <button type="submit" className="ad-btn">
              Save
            </button>
          </form>
        ) : (
          <div className="ad-actions">
            <button type="button" className="ad-btn" disabled={card.fixed} title={fixedNote} onClick={() => { setName(card.name); setRenaming(true) }}>
              Rename
            </button>
            {confirm ? (
              <>
                <button type="button" className="ad-btn is-primary" onClick={() => { d.deleteWorkspace(card.id); setConfirm(false); up({ sel: 'research' }) }}>
                  Delete {card.name}?
                </button>
                <button type="button" className="ad-btn" onClick={() => setConfirm(false)}>
                  Keep
                </button>
              </>
            ) : (
              <button type="button" className="ad-btn" disabled={card.fixed} title={fixedNote} onClick={() => setConfirm(true)}>
                Delete…
              </button>
            )}
          </div>
        )}
      </div>

      <div>
        <Head aside={String(onTabs.length)}>Saved tabs</Head>
        {onTabs.length === 0 ? (
          <p className="ad-t3">No saved tabs.</p>
        ) : (
          <ul className="ad-rows">
            {onTabs.map((t, i) => (
              <li key={`${t.title}${i}`} className="ad-tabrow">
                {d.live ? <span title={t.site}>{t.title}</span> : <button type="button" className="ad-link" onClick={() => act('Opened', `tab ${t.title}`)} title={t.site}>
                  {t.title}
                </button>}
                <button type="button" className="ad-btn ad-mini" onClick={() => d.cycleTabMode(card.id, i)} aria-label={`${t.title} parks as ${TAB_WORD[t.mode]}. Change`}>
                  {TAB_WORD[t.mode]}
                </button>
                <button type="button" className="ad-link" onClick={() => d.forgetTab(card.id, i)} aria-label={`Forget ${t.title}`}>
                  Forget
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function Right({ d, card }: { d: Demo; card: Card }) {
  const { s, up } = useLocal()
  const [title, setTitle] = useState('')
  const [sheet, setSheet] = useState('')
  const todos = d.view.todos.filter((t) => t.ws === card.id)
  const { notes: NOTES, noteWs: NOTE_WS, storyCheck: STORY_CHECK } = d.state.data
  const folder = (n: (typeof NOTES)[number]) => NOTE_WS[n.folder] === card.id && n.folder !== 'This week'
  const notes = [...NOTES.filter(folder), ...s.pages.filter((p) => p.folder === card.name).map((p) => ({ id: p.id, title: p.title }))]
  return (
    <section className="ad-side" aria-label={`${card.name} to dos and notes`}>
      <div>
        <Head aside={`${todos.filter((t) => !t.done).length} open`}>To dos</Head>
        <TodoList todos={todos} d={d} />
      </div>

      <div>
        <Head aside={String(notes.length)}>Notes</Head>
        <ul className="ad-rows">
          {notes.map((n) => (
            <li key={n.id}>
              <button type="button" className="ad-pick" style={{ paddingLeft: 0 }} onClick={() => { const extra = s.pages.some((p) => p.id === n.id); up({ openExtra: extra ? n.id : null }); if (!extra) d.selectNote(n.id); d.go('notes') }}>
                <span>{n.title}</span>
              </button>
            </li>
          ))}
        </ul>
        {!d.live && <form
          className="ad-inline"
          onSubmit={(e) => {
            e.preventDefault()
            const t = title.trim()
            if (!t) return
            const slug = t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
            const id = `n-${slug}-${s.pages.length}`
            up((c) => ({
              pages: [...c.pages, { id, title: t, folder: card.name, path: `workspaces/${card.id}/${slug}.md` }],
              texts: { ...c.texts, [id]: `## ${t}\n` },
            }))
            d.doAct('Added', `note ${t}`)
            setTitle('')
          }}
        >
          <input className="ad-input" aria-label="New note title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="+ New note" autoComplete="off" />
        </form>}
      </div>

      {card.id === 'internships' ? (
        <div>
          <Head aside={STORY_CHECK.last}>Internships</Head>
          <button type="button" className="ad-btn" onClick={d.checkStory}>
            Check zero2sudo
          </button>
          <p className="ad-meta" style={{ marginTop: 6 }}>
            {STORY_CHECK.frames} story frames, {STORY_CHECK.found} found
          </p>
          <h3 className="ad-label" style={{ marginTop: 14 }}>
            Suggested
          </h3>
          <ul className="ad-rows">
            {d.view.suggestions.map((x) => (
              <li key={x.index} className="ad-sug">
                <span>
                  {x.company}, {x.role}
                  <span className="ad-meta" style={{ display: 'block' }}>
                    {!d.live && `${x.place}, `}{x.deadline}
                  </span>
                </span>
                {x.state ? (
                  <span className="ad-meta">{x.state === 'added' ? 'Added' : 'Skipped'}</span>
                ) : (
                  <span className="ad-actions">
                    <button type="button" className="ad-btn ad-mini" onClick={() => d.addSuggestion(x.index)}>
                      Add
                    </button>
                    <button type="button" className="ad-btn ad-mini" onClick={() => d.skipSuggestion(x.index)}>
                      Skip
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {!d.live && <form
            className="ad-inline"
            style={{ marginTop: 10 }}
            onSubmit={(e) => {
              e.preventDefault()
              if (!sheet.trim()) return
              d.doAct('Linked', 'the Sheet')
              setSheet('')
            }}
          >
            <input className="ad-input" aria-label="Sheet link" value={sheet} onChange={(e) => setSheet(e.target.value)} placeholder="Sheet link" autoComplete="off" />
            <button type="submit" className="ad-btn">
              Link
            </button>
          </form>}
        </div>
      ) : null}
    </section>
  )
}

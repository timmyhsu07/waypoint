// Contour: Workspaces (one summit from above: a band of rings per window, saved tabs as dotted rings outside)
// and Notes (plain: a tree, the page, and its links).

import { useEffect, useRef, useState } from 'react'
import { BACKLINKS, MEM_BUDGET_GB, NOTES, NOTE_PATHS, STORY_CHECK, WS_LINKS, type TabMode } from '../../sample'
import { FOLDER_WS, dueThisWeek, linkedTodos, liveGb } from './helpers'
import { places } from './layout'
import { parseMarkdown, splitLinks, toMarkdown } from './markdown'
import { Choice, Gauge, Label, TodoRow } from './parts'
import { SummitRings } from './profiles'
import type { ScreenProps } from './screens'

const TAB_MODES: [TabMode, string][] = [
  ['close', 'Close'],
  ['sleep', 'Sleep'],
  ['live', 'Keep live'],
]

export function WorkspacesScreen({ d, o }: ScreenProps) {
  const v = d.view
  const w = v.workspace
  const live = liveGb(w.windows)
  const asleep = Math.round((w.windows.reduce((s, x) => s + x.memGb, 0) - live) * 100) / 100
  const [closing, setClosing] = useState(false)
  const [note, setNote] = useState('')
  const noteRef = useRef<HTMLInputElement | null>(null)
  const lastNote = d.state.wsLeftOff[w.id]
  const seed = places(false).find((p) => p.id === w.id)?.seed ?? 1

  useEffect(() => {
    if (closing) noteRef.current?.focus()
  }, [closing])

  const tabsLive = v.tabs.filter((t) => t.mode === 'live').length
  const tabsSleep = v.tabs.filter((t) => t.mode === 'sleep').length
  const tabsClose = v.tabs.filter((t) => t.mode === 'close').length

  return (
    <div className="ct-cols ct-ws">
      <aside className="ct-side ct-left" aria-label="Workspaces and saved tabs">
        <Label as="h2" aside={`${v.workspaces.filter((x) => x.state !== 'Asleep').length} of 5 awake`}>
          Workspaces
        </Label>
        <ul className="ct-wslist" aria-label="Workspaces">
          {v.workspaces.map((x, i) => (
            <li key={x.id}>
              <button type="button" className="ct-wsrow" aria-current={x.id === w.id ? 'true' : undefined} data-ws={x.id} onClick={() => d.selectWorkspace(i)}>
                <span className="ct-wsrow-name">{x.name}</span>
                <span className="ct-state" data-state={x.state}>
                  {x.state}
                </span>
                <span className="ct-wsrow-meta ct-num">
                  {x.live} of {x.windows.length} live, {x.memGb.toFixed(1)} GB
                </span>
              </button>
            </li>
          ))}
        </ul>

        <Label as="h2" aside={`${v.tabs.length} saved`}>
          Saved tabs
        </Label>
        <p className="ct-hint">What Close does with each tab.</p>
        <ul className="ct-tabs">
          {v.tabs.map((t) => (
            <li key={t.title} className="ct-tab" data-mode={t.mode}>
              <span className="ct-tab-title">{t.title}</span>
              <span className="ct-tab-site">{t.site}</span>
              <Choice<TabMode> label={`When closing, ${t.title}`} value={t.mode} options={TAB_MODES} onChange={(m) => d.setTabMode(w.id, t.index, m)} />
            </li>
          ))}
        </ul>
      </aside>

      <section className="ct-center ct-ws-center" aria-label={w.name}>
        {o.narrow ? (
          <div className="ct-ws-pick" role="group" aria-label="Workspace">
            {v.workspaces.map((x, i) => (
              <button key={x.id} type="button" aria-pressed={x.id === w.id} data-ws={x.id} onClick={() => d.selectWorkspace(i)}>
                {x.name}
              </button>
            ))}
          </div>
        ) : null}
        <div className="ct-ws-head">
          <h2 className="ct-display ct-ws-name" data-ws={w.id}>
            {w.name}
          </h2>
          <p className="ct-serif">{w.sub}</p>
          <p className="ct-meta">
            <span className="ct-state" data-state={w.state}>
              {w.state}
            </span>
            : {w.live} of {w.windows.length} windows live
          </p>
        </div>

        <SummitRings windows={w.windows} tabs={v.tabs} interval={o.interval} seed={seed} narrow={o.narrow} liveGb={live} onFlip={(i) => d.flipWindow(w.id, i)} />
        <p className="ct-legend-line ct-meta">
          Each band is a window, as wide as its memory; solid is live, dashed asleep. Dotted rings: {tabsLive} tab{tabsLive === 1 ? '' : 's'} kept live, {tabsSleep} to sleep, {tabsClose} to close.
        </p>

        {o.narrow ? (
          <ul className="ct-winlist" aria-label="Windows">
            {w.windows.map((win) => (
              <li key={win.title}>
                <button type="button" className="ct-winrow" aria-pressed={win.mode === 'live'} onClick={() => d.flipWindow(w.id, win.index)}>
                  <span className="ct-dot" aria-hidden="true" />
                  <span className="ct-winrow-name">{win.title}</span>
                  <span className="ct-meta">
                    {win.app}, {win.memGb.toFixed(2)} GB
                  </span>
                  <span className="ct-state">{win.mode === 'live' ? 'Live' : 'Asleep'}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="ct-mem">
          <Gauge
            value={live}
            outline={asleep}
            max={MEM_BUDGET_GB}
            cells={20}
            label={`Memory: ${live.toFixed(2)} GB live of the ${MEM_BUDGET_GB} GB budget`}
            ticks={[0, 0.5, 1, 1.5, 2].map((g) => ({ at: g, text: g === 2 ? '2 GB' : String(g) }))}
          />
          <p className="ct-mem-text">
            <span className="ct-stat">{live.toFixed(2)} GB</span> live, <span className="ct-num">{asleep.toFixed(2)} GB</span> asleep, of the 2 GB budget
          </p>
        </div>

        <div className="ct-actions">
          <button type="button" className="ct-btn is-primary" onClick={d.openAll}>
            Open all
          </button>
          <button type="button" className="ct-btn" aria-expanded={closing} onClick={() => setClosing((c) => !c)}>
            Close…
          </button>
          <button type="button" className="ct-btn" onClick={d.saveTabs}>
            Save tabs
          </button>
          <button type="button" className="ct-btn" onClick={d.addLastWindow}>
            Add last window
          </button>
          <button type="button" className="ct-btn" onClick={d.fileHere}>
            File front window here
          </button>
        </div>
        {closing ? (
          <form
            className="ct-close"
            onSubmit={(e) => {
              e.preventDefault()
              d.closeWorkspace(note)
              setNote('')
              setClosing(false)
            }}
          >
            <label className="ct-field">
              <span className="ct-meta">One line on where you stopped</span>
              <input ref={noteRef} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Seed 2 drifts after epoch 40" autoComplete="off" />
            </label>
            <p className="ct-hint">
              Saves the Chrome window, then closes {tabsClose}, sleeps {tabsSleep} and keeps {tabsLive} of its tabs live, and sleeps its windows.
            </p>
            <div className="ct-actions">
              <button type="submit" className="ct-btn is-primary">
                Close {w.name}
              </button>
              <button type="button" className="ct-btn" onClick={() => setClosing(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : null}
        {lastNote ? (
          <p className="ct-lastnote">
            <span className="ct-meta">Closed with</span> <span className="ct-serif-inline">“{lastNote}”</span>
          </p>
        ) : null}
      </section>

      <aside className="ct-side ct-right" aria-label={`${w.name} to dos and links`}>
        <Label as="h2" aside={`${w.todos.filter((t) => !t.done).length} open`}>
          To do here
        </Label>
        {w.todos.length ? (
          <ul className="ct-todos">
            {w.todos.map((t) => (
              <TodoRow key={t.id} t={t} d={d} showWs={false} />
            ))}
          </ul>
        ) : (
          <p className="ct-quiet">Nothing to do here.</p>
        )}
        <Label as="h2">Links</Label>
        <ul className="ct-rows">
          {WS_LINKS[w.id].map((l) => (
            <li key={l.label} className="ct-row">
              <span className="ct-row-main">{l.label}</span>
              <span className="ct-row-meta">{l.site}</span>
            </li>
          ))}
        </ul>
        {w.id === 'internships' ? <StoryCheck d={d} /> : null}
      </aside>
    </div>
  )
}

function StoryCheck({ d }: { d: ScreenProps['d'] }) {
  return (
    <>
      <Label as="h2">zero2sudo</Label>
      <p className="ct-hint">
        Last check {STORY_CHECK.last}: {STORY_CHECK.frames} frames, {STORY_CHECK.found} internships found.
      </p>
      <button type="button" className="ct-btn" onClick={d.checkStory}>
        Check zero2sudo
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
              {s.place}, deadline {s.deadline}
            </span>
            {s.state ? (
              <span className="ct-sugg-done">{s.state === 'added' ? 'Added to the Sheet' : 'Skipped'}</span>
            ) : (
              <span className="ct-sugg-btns">
                <button type="button" className="ct-btn is-small" onClick={() => d.addSuggestion(s.index)} aria-label={`Add ${s.company} to the Sheet`}>
                  Add
                </button>
                <button type="button" className="ct-btn is-small" onClick={() => d.skipSuggestion(s.index)} aria-label={`Skip ${s.company}`}>
                  Skip
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

// ---- Notes

const FOLDERS = [...new Set(NOTES.map((n) => n.folder))]

export function NotesScreen({ d }: ScreenProps) {
  const v = d.view
  const note = v.note
  const [folded, setFolded] = useState<Record<string, boolean>>({})
  const [mode, setMode] = useState<'preview' | 'edit'>('preview')
  const [texts, setTexts] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState<'saved' | 'saving' | null>(null)
  const timer = useRef<number | null>(null)
  const text = texts[note.id] ?? toMarkdown(note.blocks)
  const blocks = texts[note.id] !== undefined ? parseMarkdown(text) : note.blocks
  const isWeek = note.folder === 'This week'
  const ws = FOLDER_WS[note.folder]
  const backlinks = BACKLINKS.filter((t) => t !== note.title)
  const linked = linkedTodos(note, v.todos)
  const week = dueThisWeek(v.todos)

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current)
  }, [])

  const edit = (value: string) => {
    setTexts((t) => ({ ...t, [note.id]: value }))
    setSaved('saving')
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setSaved('saved'), 1000)
  }

  const open = (title: string) => {
    const n = NOTES.find((x) => x.title.toLowerCase() === title.toLowerCase())
    if (n) {
      d.selectNote(n.id)
      setSaved(null)
    }
  }

  return (
    <div className="ct-cols ct-notes">
      <aside className="ct-side ct-left" aria-label="Pages">
        <Label as="h2" aside={`${NOTES.length} pages`}>
          Notes
        </Label>
        <ul className="ct-tree">
          {FOLDERS.map((f) => {
            const items = NOTES.filter((n) => n.folder === f)
            const isOpen = !folded[f]
            return (
              <li key={f}>
                <button type="button" className="ct-folder" aria-expanded={isOpen} onClick={() => setFolded((x) => ({ ...x, [f]: isOpen }))}>
                  <span className="ct-chev" aria-hidden="true" />
                  <span>{f}</span>
                  <span className="ct-meta">{items.length}</span>
                </button>
                {isOpen ? (
                  <ul>
                    {items.map((n) => (
                      <li key={n.id}>
                        <button
                          type="button"
                          className="ct-page-btn"
                          aria-current={n.id === note.id ? 'page' : undefined}
                          onClick={() => {
                            d.selectNote(n.id)
                            setSaved(null)
                          }}
                        >
                          <span>{n.title}</span>
                          <span className="ct-meta">{n.edited}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            )
          })}
        </ul>
      </aside>

      <section className="ct-center ct-reading" aria-label={note.title}>
        <p className="ct-path ct-meta">
          {NOTE_PATHS[note.id]} <span aria-hidden="true">·</span> edited {note.edited}
        </p>
        <h2 className="ct-note-title">{note.title}</h2>
        <div className="ct-note-bar">
          <Choice label="Mode" value={mode} options={[['edit', 'Edit'], ['preview', 'Preview']]} onChange={setMode} />
          <span className="ct-meta">
            {backlinks.length} backlink{backlinks.length === 1 ? '' : 's'}
          </span>
          <span className="ct-meta ct-saved" role="status">
            {saved === 'saving' ? 'Saving…' : saved === 'saved' ? 'Saved' : ''}
          </span>
        </div>
        {mode === 'edit' ? (
          <label className="ct-editor">
            <span className="ct-sr">Edit {note.title} as markdown</span>
            <textarea value={text} onChange={(e) => edit(e.target.value)} spellCheck={false} />
            <span className="ct-hint">
              <code>## </code> heading, <code>- [ ] </code> checklist, <code>[[name]]</code> links a page. Saves 1 s after typing.
            </span>
          </label>
        ) : (
          <div className="ct-note-body">
            {blocks.map((b, i) =>
              b.kind === 'h' ? (
                <h3 key={i}>{b.text}</h3>
              ) : b.kind === 'check' ? (
                <p key={i} className="ct-check-line" data-done={b.done || undefined}>
                  <span className="ct-checkmark" aria-hidden="true" />
                  <span className="ct-sr">{b.done ? 'Done: ' : 'Open: '}</span>
                  <Inline text={b.text} open={open} />
                </p>
              ) : (
                <p key={i}>
                  <Inline text={b.text} open={open} />
                </p>
              ),
            )}
          </div>
        )}
      </section>

      <aside className="ct-side ct-right" aria-label="Links">
        {isWeek ? (
          <>
            <Label as="h2" aside={`${week.filter((t) => !t.done).length} open`}>
              This week
            </Label>
            <p className="ct-hint">To dos due Monday to Sunday.</p>
            <ul className="ct-todos">
              {week.map((t) => (
                <TodoRow key={t.id} t={t} d={d} />
              ))}
            </ul>
          </>
        ) : ws ? (
          <>
            <Label as="h2" aside={note.folder}>
              Links
            </Label>
            <ul className="ct-rows">
              {WS_LINKS[ws].map((l) => (
                <li key={l.label} className="ct-row">
                  <span className="ct-row-main">{l.label}</span>
                  <span className="ct-row-meta">{l.site}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <Label as="h2" aside={backlinks.length}>
          Backlinks
        </Label>
        <ul className="ct-rows">
          {backlinks.map((t) => (
            <li key={t}>
              <button type="button" className="ct-row ct-row-btn" onClick={() => open(t)}>
                <span className="ct-row-main">{t}</span>
                <span className="ct-row-meta">links here</span>
              </button>
            </li>
          ))}
        </ul>
        {!isWeek ? (
          <>
            <Label as="h2" aside={linked.length}>
              Linked to dos
            </Label>
            {linked.length ? (
              <ul className="ct-todos">
                {linked.map((t) => (
                  <TodoRow key={t.id} t={t} d={d} showWs={false} />
                ))}
              </ul>
            ) : (
              <p className="ct-quiet">No to dos link here.</p>
            )}
          </>
        ) : null}
      </aside>
    </div>
  )
}

function Inline({ text, open }: { text: string; open: (title: string) => void }) {
  return (
    <>
      {splitLinks(text).map((p, i) =>
        p.link ? (
          NOTES.some((n) => n.title.toLowerCase() === p.text.toLowerCase()) ? (
            <button key={i} type="button" className="ct-wikilink" onClick={() => open(p.text)}>
              {p.text}
            </button>
          ) : (
            <span key={i} className="ct-wikilink is-missing" title="No page with this name yet">
              {p.text}
            </span>
          )
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  )
}

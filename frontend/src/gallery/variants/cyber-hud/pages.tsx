// Cyber HUD: the three pages. Map is the NOW panel beside a map (or cards) of the workspaces, Today is a tape of the day
// with the to dos and week load beside it, Notes is a tape library with the page in the middle.

import { useState, type FormEvent } from 'react'
import type { Demo } from '../../useDemo'
import { Tear } from './tear'
import { Field } from './field'
import { along, clock12, splitLinks, toMarkdown } from './helpers'
import { Cells, Frame, Sun, WorkspaceBody } from './parts'

const DAY_FROM = 8
const DAY_TO = 23

// ---- Map

export function MapPage({ d, view }: { d: Demo; view: string }) {
  const now = d.view.now
  const events = d.view.week.sample ? d.view.week.events.filter((e) => e.day === 0) : []
  const next = events.filter((e) => e.start > now.hour).sort((a, b) => a.start - b.start)[0]
  const dc = d.view.doneCount
  return (
    <div className={view === 'cards' ? 'ch-map' : 'ch-map ch-map-field'}>
      <Frame tag="NOW" focal className="ch-hub" label="Today">
        <div className="ch-hub-sun">
          <Sun size={120} />
        </div>
        <div className="ch-caps">{now.dateLong}</div>
        {next && (
          <p className="ch-hub-next">
            <span className="ch-caps ch-lab">Next</span>
            <span className="ch-hub-next-title ch-glow">{next.title}</span>
            <span className="ch-num">{clock12(next.start)}</span>
          </p>
        )}
        <p className="ch-hub-free">{d.view.freeTime.text}</p>
        <div className="ch-hub-clock ch-glow">{now.time}</div>
        <p className="ch-hub-line">
          To dos done <Tear value={dc.done} className="ch-num">{dc.done}</Tear> of {dc.total}
        </p>
        <button type="button" className="ch-pill ch-pill-strong" onClick={() => d.go('today')}>
          Open Today
        </button>
      </Frame>
      {view === 'cards' ? (
        <div className="ch-decks">
          {d.view.workspaces.map((ws, i) => (
            <Frame key={ws.id} tag={ws.short} focal={d.state.wsIndex === i} className="ch-ws" label={ws.name}>
              <WorkspaceBody d={d} ws={ws} />
            </Frame>
          ))}
        </div>
      ) : (
        <Field d={d} />
      )}
    </div>
  )
}

// ---- Today

function Tape({ d }: { d: Demo }) {
  const now = d.view.now
  const events = d.view.week.sample ? d.view.week.events.filter((e) => e.day === 0) : []
  const hours = Array.from({ length: (DAY_TO - DAY_FROM) / 3 + 1 }, (_, i) => DAY_FROM + i * 3)
  const nowX = along(now.hour, DAY_FROM, DAY_TO) * 100
  const next = events.filter((e) => e.start > now.hour).sort((a, b) => a.start - b.start)[0]
  return (
    <div className="ch-tape" role="list" aria-label="Today's events">
      <div className="ch-tape-track">
        {events.map((e) => {
          const past = e.end <= now.hour
          const isNext = e === next
          return (
            <div
              key={`${e.start}${e.title}`}
              role="listitem"
              aria-current={isNext ? 'true' : undefined}
              className={`ch-ev${past ? ' ch-ev-past' : ''}${isNext ? ' ch-ev-next' : ''}`}
              style={{ left: `${along(e.start, DAY_FROM, DAY_TO) * 100}%`, width: `${(along(e.end, DAY_FROM, DAY_TO) - along(e.start, DAY_FROM, DAY_TO)) * 100}%` }}
            >
              <span className="ch-ev-title">{e.title}</span>
              <span className="ch-ev-time">
                {clock12(e.start)} to {clock12(e.end)}
              </span>
            </div>
          )
        })}
        <div className="ch-now" style={{ left: `${nowX}%` }}>
          <span className="ch-now-label">NOW {now.time}</span>
        </div>
      </div>
      <div className="ch-tape-scale" aria-hidden>
        {hours.map((h) => (
          <span key={h} style={{ left: `${along(h, DAY_FROM, DAY_TO) * 100}%` }}>
            {clock12(h).replace(':00', '')}
          </span>
        ))}
      </div>
    </div>
  )
}

function AddTodo({ d }: { d: Demo }) {
  const [text, setText] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    d.addTodo(text)
    setText('')
  }
  return (
    <form className="ch-add" onSubmit={submit}>
      <label className="ch-caps" htmlFor="ch-add-input">New to do</label>
      <input id="ch-add-input" className="ch-input" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="ch-pill" disabled={!text.trim()}>
        Add
      </button>
    </form>
  )
}

export function TodayPage({ d }: { d: Demo }) {
  const now = d.view.now
  const np = d.view.nowPlaying
  const dc = d.view.doneCount
  const maxH = Math.max(8, ...d.view.weekLoad.map((x) => x.hours))
  return (
    <div className="ch-today">
      <Frame tag="TODAY" focal className="ch-day" label="The day">
        <div className="ch-day-head">
          <div>
            <h1 className="ch-h1 ch-x">{now.dateLong}</h1>
            <div className="ch-caps">
              {now.weekLabel} · {now.weekRange}
            </div>
          </div>
          <div className="ch-day-free">
            <span className="ch-big ch-glow">{now.time}</span>
            <span>{d.view.freeTime.text}</span>
          </div>
        </div>
        <Tape d={d} />
      </Frame>
      <Frame tag="TO DO" className="ch-todos" label="To dos">
        <div className="ch-frame-title">
          <h2 className="ch-h2 ch-glow">To dos</h2>
          <span className="ch-caps">
            Done <Tear value={dc.done} className="ch-num">{dc.done}</Tear> of {dc.total}
          </span>
        </div>
        <AddTodo d={d} />
        <ul className="ch-list">
          {d.view.todos.map((t) => (
            <li key={t.id} className={`ch-todo${t.done ? ' ch-todo-done' : ''}`}>
              <button type="button" className="ch-check" role="checkbox" aria-checked={t.done} aria-label={`Done: ${t.text}`} onClick={() => d.toggleTodo(t.id)}>
                {t.done ? '✓' : ''}
              </button>
              <span className="ch-todo-text">{t.text}</span>
              <span className="ch-dim">{t.wsName}</span>
              <span className="ch-num ch-dim">{t.length}</span>
              <span className={t.urgent && !t.done ? 'ch-due' : 'ch-when'}>{t.when}</span>
              <button type="button" className="ch-mini" disabled={t.done} aria-label={`Start focus timer on ${t.text}`} onClick={() => d.startTodo(t.id)}>
                ▶
              </button>
            </li>
          ))}
        </ul>
      </Frame>
      <div className="ch-today-side">
        <Frame tag="WEEK" className="ch-load" label="Week load">
          <h2 className="ch-h2 ch-glow">Week load</h2>
          <ul className="ch-list">
            {d.view.weekLoad.map((x, i) => (
              <li key={x.label} className={`ch-load-row${i === 0 ? ' ch-load-today' : ''}`}>
                <span className="ch-caps">{x.label}</span>
                <Cells share={x.hours / maxH} cells={16} quiet={i !== 0} />
                <span className={`ch-num${x.hot ? ' ch-due' : ''}`}>{x.text}</span>
              </li>
            ))}
          </ul>
        </Frame>
        <Frame tag="AUDIO" className="ch-play" label="Now playing">
          <div className="ch-osd ch-play-state">{np.playing ? 'PLAY ▶' : 'PAUSE ❚❚'}</div>
          <div className="ch-play-title">{np.title}</div>
          <div className="ch-dim">
            {np.artist}, {np.album}
          </div>
          <div className="ch-play-bar" aria-hidden>
            <i style={{ width: `${np.progress * 100}%` }} />
          </div>
          <div className="ch-play-row">
            <span className="ch-num">
              {np.pos} / {np.length}
            </span>
            <span className="ch-row">
              <button type="button" className="ch-mini" aria-label="Previous track" onClick={d.prevTrack}>
                ◀◀
              </button>
              <button type="button" className="ch-mini" aria-label={np.playing ? 'Pause' : 'Play'} onClick={d.togglePlay}>
                {np.playing ? '❚❚' : '▶'}
              </button>
              <button type="button" className="ch-mini" aria-label="Next track" onClick={d.nextTrack}>
                ▶▶
              </button>
            </span>
          </div>
        </Frame>
      </div>
    </div>
  )
}

// ---- Notes

export function NotesPage({ d }: { d: Demo }) {
  const n = d.view.note
  const p = d.view.notePanels
  const notes = d.view.notes
  const folders = [...new Set(notes.map((x) => x.folder))]
  const open = (title: string) => {
    const t = notes.find((x) => x.title === title)
    if (t) d.selectNote(t.id)
  }
  return (
    <div className="ch-notes">
      <Frame tag="LIBRARY" className="ch-tree" label="Pages">
        {folders.map((f) => (
          <div key={f} className="ch-folder">
            <div className="ch-caps ch-lab">{f}</div>
            <ul className="ch-list">
              {notes
                .filter((x) => x.folder === f)
                .map((x) => (
                  <li key={x.id}>
                    <button type="button" className="ch-tree-row" aria-current={x.id === n.id ? 'page' : undefined} onClick={() => d.selectNote(x.id)}>
                      <span>{x.title}</span>
                      <span className="ch-dim">{x.edited}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </Frame>
      <Frame tag={n.folder.toUpperCase()} focal className="ch-page" label={n.title}>
        <div className="ch-frame-title">
          <div>
            <h1 className="ch-h1 ch-x">{n.title}</h1>
            <div className="ch-caps">Edited {n.edited}</div>
          </div>
          <div className="ch-seg" role="radiogroup" aria-label="Mode">
            {(['edit', 'preview'] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={d.state.noteMode === m} onClick={() => d.setNoteMode(m)}>
                {m === 'edit' ? 'Edit' : 'Preview'}
              </button>
            ))}
          </div>
        </div>
        {d.state.noteMode === 'edit' ? (
          <>
            <div className="ch-caps ch-src-note">Markdown source, read only in this draft</div>
            <pre className="ch-src" tabIndex={0} aria-label="Markdown source">
              {toMarkdown(n.title, n.blocks)}
            </pre>
          </>
        ) : (
          <div className="ch-prose">
            {n.blocks.map((b, i) =>
              b.kind === 'h' ? (
                <h2 key={i} className="ch-h2 ch-glow">
                  {b.text}
                </h2>
              ) : b.kind === 'check' ? (
                <div key={i} className={`ch-pcheck${b.done ? ' ch-todo-done' : ''}`}>
                  <span aria-hidden className="ch-pbox">
                    {b.done ? '✓' : ''}
                  </span>
                  <span>
                    {b.done ? 'Done: ' : ''}
                    {b.text}
                  </span>
                </div>
              ) : (
                <p key={i}>
                  {splitLinks(b.text).map((part, j) =>
                    part.link ? (
                      <button key={j} type="button" className="ch-wiki" onClick={() => open(part.text)}>
                        {part.text}
                      </button>
                    ) : (
                      <span key={j}>{part.text}</span>
                    ),
                  )}
                </p>
              ),
            )}
          </div>
        )}
      </Frame>
      <div className="ch-notes-side">
        <Frame tag="INDEX" className="ch-meta" label="This page">
          <div className="ch-caps ch-lab">Outline</div>
          <ul className="ch-list">
            {p.outline.map((h) => (
              <li key={h}>{h}</li>
            ))}
            {p.outline.length === 0 && <li className="ch-dim">No headings</li>}
          </ul>
          <div className="ch-caps ch-lab">Links out</div>
          <ul className="ch-list">
            {p.linksOut.map((l) => (
              <li key={l.name}>
                {l.missing ? (
                  <span className="ch-dim">{l.name} (no page yet)</span>
                ) : (
                  <button type="button" className="ch-wiki" onClick={() => open(l.name)}>
                    {l.name}
                  </button>
                )}
              </li>
            ))}
            {p.linksOut.length === 0 && <li className="ch-dim">None</li>}
          </ul>
          <div className="ch-caps ch-lab">Backlinks</div>
          <ul className="ch-list">
            {p.backlinks.map((b) => (
              <li key={b}>
                <button type="button" className="ch-wiki" onClick={() => open(b)}>
                  {b}
                </button>
              </li>
            ))}
            {p.backlinks.length === 0 && <li className="ch-dim">None</li>}
          </ul>
          <div className="ch-stats">
            <span>
              <b className="ch-num ch-glow">{p.stats.words}</b> words
            </span>
            <span>
              <b className="ch-num ch-glow">{p.stats.open}</b> open
            </span>
            <span>
              <b className="ch-num ch-glow">{p.stats.done}</b> done
            </span>
          </div>
        </Frame>
        <Frame tag="LINKS" className="ch-meta" label="Workspace links">
          <div className="ch-caps ch-lab">Workspace links</div>
          <ul className="ch-list">
            {p.links.map((l) => (
              <li key={l.url}>
                <a className="ch-a" href={`https://${l.url}`} target="_blank" rel="noreferrer">
                  {l.label}
                </a>{' '}
                <span className="ch-dim">{l.site}</span>
              </li>
            ))}
          </ul>
          <div className="ch-caps ch-lab">History</div>
          <ul className="ch-list">
            {p.history.map((h) => (
              <li key={`${h.time}${h.note}`} className="ch-hist">
                <span className="ch-num">{h.time}</span> <span>{h.note}</span>
              </li>
            ))}
          </ul>
        </Frame>
      </div>
    </div>
  )
}

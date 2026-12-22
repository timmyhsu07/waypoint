// Contour-cyber: the three pages. Map is Contour's land (one summit per workspace, as tall as its live memory)
// with Today in the lake inside the one outlined block; Today is the day strip in that block with the to dos and
// the week's load; Notes is the tree, the page in the block and its index. White on black throughout; the accent
// only marks live values (memory, load, elevation under the pointer, the now line).

import { useCallback, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { Demo } from '../../useDemo'
import type { Lake, Summit } from './field'
import { along, clock12, footprint, gb, intervalFor, liveMem, splitLinks, toMarkdown, totalMem } from './helpers'
import { Readout } from './pulse'
import { Terrain, type Reading } from './terrain'

const DAY_FROM = 8
const DAY_TO = 23

/** The one hairline outline per page, with a vertical label in a small box on its left edge (from cyber-hud). */
function Focal({ tag, label, className, children }: { tag: string; label: string; className?: string; children: ReactNode }) {
  return (
    <section className={`cc-focal${className ? ` ${className}` : ''}`} aria-label={label}>
      <span className="cc-tag" aria-hidden>
        {tag}
      </span>
      {children}
    </section>
  )
}

function Head({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="cc-head">
      <h2 className="cc-h2">{children}</h2>
      {right && <span className="cc-dim">{right}</span>}
    </div>
  )
}

function AddTodo({ d, id }: { d: Demo; id: string }) {
  const [text, setText] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    d.addTodo(text)
    setText('')
  }
  return (
    <form className="cc-add" onSubmit={submit}>
      <label htmlFor={id} className="cc-label">
        New to do
      </label>
      <input id={id} className="cc-input" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="cc-btn" disabled={!text.trim()}>
        Add
      </button>
    </form>
  )
}

function TodoList({ d, compact }: { d: Demo; compact?: boolean }) {
  return (
    <ul className={`cc-todos${compact ? ' cc-compact' : ''}`}>
      {d.view.todos.map((t) => (
        <li key={t.id} className={`cc-todo${t.done ? ' cc-done' : ''}`}>
          <button type="button" className="cc-check" role="checkbox" aria-checked={t.done} aria-label={`Done: ${t.text}`} onClick={() => d.toggleTodo(t.id)}>
            {t.done ? '✓' : ''}
          </button>
          <span className="cc-todo-text">
            {t.text}
            {t.urgent && !t.done && <span className="cc-urgent"> ◆ Urgent</span>}
          </span>
          <span className="cc-todo-meta">
            <span className={t.urgent && !t.done ? 'cc-due' : undefined}>{t.when}</span>, {t.length}, {t.wsName}
          </span>
          <button type="button" className="cc-start" disabled={t.done} aria-label={`Start focus timer on ${t.text}`} onClick={() => d.startTodo(t.id)}>
            ▶ Start
          </button>
        </li>
      ))}
    </ul>
  )
}

// ---- Map

/** Where each summit sits, clockwise from the top, as shares of the map (Contour's ring around the lake). */
const PLACES: { id: string; x: number; y: number; seed: number; side: 'right' | 'left' }[] = [
  { id: 'research', x: 0.5, y: 0.16, seed: 11, side: 'right' },
  { id: 'academic', x: 0.86, y: 0.28, seed: 23, side: 'left' },
  { id: 'internships', x: 0.71, y: 0.8, seed: 37, side: 'right' },
  { id: 'realtorch', x: 0.29, y: 0.8, seed: 41, side: 'right' },
  { id: 'prep', x: 0.12, y: 0.3, seed: 53, side: 'right' },
]
const LAKE: Lake = { x: 0.5, y: 0.52, rx: 0.25, ry: 0.23 }

export function MapPage({ d, density }: { d: Demo; density: string }) {
  const ws = d.view.workspaces
  const now = d.view.now
  const dc = d.view.doneCount
  const [reading, setReading] = useState<Reading | null>(null)
  const onReading = useCallback((r: Reading | null) => setReading(r), [])
  const interval = intervalFor(density)
  const key = ws.map((w) => `${w.id}:${liveMem(w.windows)}:${totalMem(w.windows)}`).join('|')
  const summits: Summit[] = useMemo(
    () =>
      ws.map((w) => {
        const p = PLACES.find((x) => x.id === w.id) ?? PLACES[0]
        return { x: p.x, y: p.y, r: footprint(totalMem(w.windows)), h: liveMem(w.windows), seed: p.seed }
      }),
    // key stands for the workspaces' memory (a new array on every render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  )
  const sel = ws[d.state.wsIndex] ?? ws[0]
  const owner = reading && reading.owner !== 255 ? ws[reading.owner] : null
  const events = d.view.week.sample ? d.view.week.events.filter((e) => e.day === 0 && e.kind === 'event') : []
  const next = events.filter((e) => e.start > now.hour).sort((a, b) => a.start - b.start)[0]
  const last = d.state.log.slice(0, 4)
  const np = d.view.nowPlaying
  return (
    <div className="cc-map">
      <aside className="cc-col cc-left" aria-label="To dos">
        <Head right={`${dc.done} of ${dc.total} done`}>To do</Head>
        <TodoList d={d} compact />
      </aside>

      <div className="cc-land">
        <Terrain summits={summits} lake={LAKE} interval={interval} label={`Contour map of the five workspaces, one line per ${interval} GB of live memory`} onReading={onReading} />
        <p className="cc-legend">One line per {interval} GB of live memory, heavier every {Math.round(interval * 5 * 100) / 100} GB</p>
        {ws.map((w, i) => {
          const p = PLACES.find((x) => x.id === w.id) ?? PLACES[0]
          const on = i === d.state.wsIndex
          return (
            <div key={w.id} className={`cc-summit cc-${p.side}${on ? ' cc-on' : ''}`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}>
              <span className="cc-peak" aria-hidden>
                ▲
              </span>
              <button type="button" className="cc-summit-name" aria-pressed={on} onClick={() => d.selectWorkspace(i)}>
                {w.name}
                {w.urgent && <span className="cc-urgent"> ◆</span>}
              </button>
              <span className="cc-summit-sub">
                {gb(liveMem(w.windows))} live, {w.live} of {w.windows.length} windows
              </span>
              {w.next && <span className="cc-summit-sub">Next: {w.next}</span>}
            </div>
          )
        })}
        <Focal tag="TODAY" label="Today" className="cc-hub">
          <button type="button" className="cc-hub-title" onClick={() => d.go('today')}>
            Today
          </button>
          <div className="cc-serif">{now.dateLong}</div>
          <dl className="cc-hub-stats">
            <div>
              <dt>Free</dt>
              <dd>{d.view.freeTime.text.split(',')[0].replace(' free', '')}</dd>
            </div>
            <div>
              <dt>Done</dt>
              <dd>
                {dc.done}/{dc.total}
              </dd>
            </div>
          </dl>
          {next && (
            <p className="cc-hub-next">
              Next: {next.title}, {clock12(next.start)}
            </p>
          )}
        </Focal>
        {reading && (
          <div className="cc-probe" style={{ left: reading.px, top: reading.py }} aria-hidden>
            <span className="cc-probe-x" />
            <span className="cc-probe-val">
              <span className="cc-ro">{reading.gb < 0 ? 'Lake' : gb(Math.max(0, reading.gb))}</span>
              {owner && <span className="cc-probe-ws">{owner.name}</span>}
            </span>
          </div>
        )}
      </div>

      <aside className="cc-col cc-right" aria-label="Selected workspace and log">
        <Head right={sel.state}>{sel.name}</Head>
        <div className="cc-big-ro">
          <span className="cc-label">Height</span>
          <Readout value={liveMem(sel.windows)} className="cc-xl">
            {liveMem(sel.windows).toFixed(2)}
          </Readout>
          <span className="cc-unit">GB live</span>
        </div>
        <div className="cc-sub">{sel.sub}</div>
        <ul className="cc-wins">
          {sel.windows.map((w) => (
            <li key={w.index}>
              <button
                type="button"
                className="cc-win"
                data-mode={w.mode}
                aria-label={`${w.app}, ${w.title}: ${w.mode === 'live' ? 'open, click to sleep' : 'asleep, click to wake'}`}
                onClick={() => d.flipWindow(sel.id, w.index)}
              >
                <span className="cc-dot" aria-hidden />
                <span className="cc-win-name">
                  {w.app} <span className="cc-dim">{w.title}</span>
                </span>
                <span className="cc-win-gb">{w.memGb.toFixed(2)}</span>
                <span className="cc-win-mode">{w.mode === 'live' ? 'Open' : 'Asleep'}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="cc-rule" />
        <Head right={np.playing ? 'Playing' : 'Paused'}>Now playing</Head>
        <div className="cc-track">{np.title}</div>
        <div className="cc-dim">
          {np.artist}, {np.album}
        </div>
        <div className="cc-bar" aria-hidden>
          <i style={{ width: `${np.progress * 100}%` }} />
        </div>
        <div className="cc-row cc-between">
          <span className="cc-mono">
            {np.pos} of {np.length}
          </span>
          <span className="cc-row">
            <button type="button" className="cc-btn" onClick={d.prevTrack}>
              Prev
            </button>
            <button type="button" className="cc-btn" onClick={d.togglePlay}>
              {np.playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="cc-btn" onClick={d.nextTrack}>
              Next
            </button>
          </span>
        </div>
        <div className="cc-rule" />
        <Head>Log</Head>
        <ul className="cc-log">
          {last.map((l, i) => (
            <li key={`${l.time}${i}`}>
              <span className="cc-mono cc-dim">{l.time}</span>
              <span>
                {l.verb} {l.what}
              </span>
            </li>
          ))}
          {last.length === 0 && <li className="cc-dim">Nothing yet</li>}
        </ul>
      </aside>
    </div>
  )
}

// ---- Today

function DayStrip({ d }: { d: Demo }) {
  const now = d.view.now
  const events = d.view.week.sample ? d.view.week.events.filter((e) => e.day === 0) : []
  const hours = Array.from({ length: DAY_TO - DAY_FROM + 1 }, (_, i) => DAY_FROM + i)
  const nowX = along(now.hour, DAY_FROM, DAY_TO) * 100
  return (
    <div className="cc-strip">
      <ul className="cc-strip-track" aria-label="Today's events">
        {events.map((e, i) => {
          const past = e.end <= now.hour
          const l = along(e.start, DAY_FROM, DAY_TO) * 100
          const w = (along(e.end, DAY_FROM, DAY_TO) - along(e.start, DAY_FROM, DAY_TO)) * 100
          return (
            <li key={`${e.start}${e.title}`} className={`cc-ev${past ? ' cc-past' : ''}`} style={{ left: `${l}%`, width: `${w}%`, top: `${(i % 2) * 54}px` }}>
              <span className="cc-ev-time">
                {clock12(e.start)} to {clock12(e.end)}
              </span>
              <span className="cc-ev-title">{e.title}</span>
            </li>
          )
        })}
      </ul>
      <div className="cc-now" style={{ left: `${nowX}%` }}>
        <span className="cc-ro cc-now-label">Now {now.time}</span>
      </div>
      <div className="cc-scale" aria-hidden>
        {hours.map((h) => (
          <span key={h} className={(h - DAY_FROM) % 3 === 0 ? 'cc-major' : undefined} style={{ left: `${along(h, DAY_FROM, DAY_TO) * 100}%` }}>
            {(h - DAY_FROM) % 3 === 0 ? clock12(h).replace(':00', '') : ''}
          </span>
        ))}
      </div>
    </div>
  )
}

export function TodayPage({ d }: { d: Demo }) {
  const now = d.view.now
  const dc = d.view.doneCount
  const load = d.view.weekLoad
  const maxH = Math.max(8, ...load.map((x) => x.hours))
  const np = d.view.nowPlaying
  return (
    <div className="cc-today">
      <Focal tag="TODAY" label="The day" className="cc-day">
        <div className="cc-day-head">
          <div>
            <h1 className="cc-h1">Today</h1>
            <div className="cc-serif">{now.dateLong}</div>
          </div>
          <div className="cc-day-right">
            <span className="cc-label">
              {now.weekLabel}, {now.weekRange}
            </span>
            <span>{d.view.freeTime.text}</span>
          </div>
        </div>
        <DayStrip d={d} />
      </Focal>
      <section className="cc-col cc-today-todos" aria-label="To dos">
        <Head right={`${dc.done} of ${dc.total} done`}>To dos</Head>
        <AddTodo d={d} id="cc-add-today" />
        <TodoList d={d} />
      </section>
      <section className="cc-col cc-today-side" aria-label="Week load">
        <Head right="events and to dos">Week load</Head>
        <ul className="cc-load">
          {load.map((x, i) => (
            <li key={x.label} className={i === 0 ? 'cc-load-today' : undefined}>
              <span className="cc-label">{x.label}</span>
              <span className="cc-load-bar" aria-hidden>
                <i style={{ width: `${(x.hours / maxH) * 100}%` }} />
              </span>
              {i === 0 ? (
                <Readout value={x.hours} className={x.hot ? 'cc-due' : undefined}>
                  {x.text}
                </Readout>
              ) : (
                <span className={`cc-mono${x.hot ? ' cc-due' : ''}`}>{x.text}</span>
              )}
            </li>
          ))}
        </ul>
        <div className="cc-rule" />
        <Head right={np.playing ? 'Playing' : 'Paused'}>Now playing</Head>
        <div className="cc-track">{np.title}</div>
        <div className="cc-dim">
          {np.artist}, {np.album}
        </div>
        <div className="cc-bar" aria-hidden>
          <i style={{ width: `${np.progress * 100}%` }} />
        </div>
        <div className="cc-row cc-between">
          <span className="cc-mono">
            {np.pos} of {np.length}
          </span>
          <span className="cc-row">
            <button type="button" className="cc-btn" onClick={d.prevTrack}>
              Prev
            </button>
            <button type="button" className="cc-btn" onClick={d.togglePlay}>
              {np.playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="cc-btn" onClick={d.nextTrack}>
              Next
            </button>
          </span>
        </div>
      </section>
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
    <div className="cc-notes">
      <nav className="cc-col cc-tree" aria-label="Pages">
        <Head right={`${notes.length} pages`}>Pages</Head>
        {folders.map((f) => (
          <div key={f} className="cc-folder">
            <div className="cc-label">{f}</div>
            <ul>
              {notes
                .filter((x) => x.folder === f)
                .map((x) => (
                  <li key={x.id}>
                    <button type="button" className="cc-tree-row" aria-current={x.id === n.id ? 'page' : undefined} onClick={() => d.selectNote(x.id)}>
                      <span>{x.title}</span>
                      <span className="cc-dim">{x.edited}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </nav>
      <Focal tag={n.folder.toUpperCase()} label={n.title} className="cc-page">
        <div className="cc-page-head">
          <div>
            <h1 className="cc-h1">{n.title}</h1>
            <div className="cc-label">Edited {n.edited}</div>
          </div>
          <div className="cc-seg" role="radiogroup" aria-label="Mode">
            {(['edit', 'preview'] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={d.state.noteMode === m} onClick={() => d.setNoteMode(m)}>
                {m === 'edit' ? 'Edit' : 'Preview'}
              </button>
            ))}
          </div>
        </div>
        {d.state.noteMode === 'edit' ? (
          <>
            <div className="cc-label">Markdown source, read only in this draft</div>
            <pre className="cc-src" tabIndex={0} aria-label="Markdown source">
              {toMarkdown(n.title, n.blocks)}
            </pre>
          </>
        ) : (
          <div className="cc-prose">
            {n.blocks.map((b, i) =>
              b.kind === 'h' ? (
                <h2 key={i} className="cc-h2">
                  {b.text}
                </h2>
              ) : b.kind === 'check' ? (
                <div key={i} className={`cc-pcheck${b.done ? ' cc-done' : ''}`}>
                  <span aria-hidden className="cc-pbox">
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
                      <button key={j} type="button" className="cc-wiki" onClick={() => open(part.text)}>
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
      </Focal>
      <aside className="cc-col cc-index" aria-label="This page">
        <Head>Outline</Head>
        <ul className="cc-plain">
          {p.outline.map((h) => (
            <li key={h}>{h}</li>
          ))}
          {p.outline.length === 0 && <li className="cc-dim">No headings</li>}
        </ul>
        <Head>Links out</Head>
        <ul className="cc-plain">
          {p.linksOut.map((l) => (
            <li key={l.name}>
              {l.missing ? (
                <span className="cc-dim">{l.name} (no page yet)</span>
              ) : (
                <button type="button" className="cc-wiki" onClick={() => open(l.name)}>
                  {l.name}
                </button>
              )}
            </li>
          ))}
          {p.linksOut.length === 0 && <li className="cc-dim">None</li>}
        </ul>
        <Head>Backlinks</Head>
        <ul className="cc-plain">
          {p.backlinks.map((b) => (
            <li key={b}>
              <button type="button" className="cc-wiki" onClick={() => open(b)}>
                {b}
              </button>
            </li>
          ))}
          {p.backlinks.length === 0 && <li className="cc-dim">None</li>}
        </ul>
        <dl className="cc-stats">
          <div>
            <dt>Words</dt>
            <dd>{p.stats.words}</dd>
          </div>
          <div>
            <dt>Open</dt>
            <dd>{p.stats.open}</dd>
          </div>
          <div>
            <dt>Done</dt>
            <dd>{p.stats.done}</dd>
          </div>
        </dl>
        <div className="cc-rule" />
        <Head>Workspace links</Head>
        <ul className="cc-plain">
          {p.links.map((l) => (
            <li key={l.url}>
              <a className="cc-a" href={`https://${l.url}`} target="_blank" rel="noreferrer">
                {l.label}
              </a>{' '}
              <span className="cc-dim">{l.site}</span>
            </li>
          ))}
        </ul>
        <Head>History</Head>
        <ul className="cc-log">
          {p.history.map((h) => (
            <li key={`${h.time}${h.note}`}>
              <span className="cc-mono cc-dim">{h.time}</span> <span>{h.note}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  )
}

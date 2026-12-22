// Waveform Cyber: Map, Today and Notes. The wave carries each page; text stays in mono columns beside or below it.
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { eventKey, type WorkspaceView } from '../../demo'
import type { SampleEvent } from '../../sample'
import type { Demo } from '../../useDemo'
import { FROM, TO, along, clock12, cuesFor, dayBursts, freeHours, liveGb, noteLines, span, splitLinks, windowBursts } from './helpers'
import { Live, Wave, type Look } from './Wave'
import { listingCells, traceCells, type Line } from './signal'

type Page = { d: Demo; look: Look }
type Todo = Demo['view']['todos'][number]

const FOCUS_H = 25 / 60
const todayEvents = (d: Demo) => d.view.week.events.filter((e) => e.day === 0).sort((a, b) => a.start - b.start)

const isDone = (d: Demo) => (e: SampleEvent) => !!d.state.eventDone[eventKey(e)]
const daySig = (d: Demo, events: SampleEvent[]) => events.map((e) => eventKey(e) + (isDone(d)(e) ? ' done' : '')).join()

function atTime(events: SampleEvent[], at: number): string {
  const h = FROM + at * (TO - FROM)
  const e = events.find((x) => h >= x.start && h <= x.end)
  return `${clock12(h)}, ${e ? e.title : 'free'}`
}

/** The now line, and while the focus timer runs, the 25 minutes ahead with the tape's place in them. */
function Playhead({ d, tag }: { d: Demo; tag?: boolean }) {
  const now = d.view.now.hour
  const { running, left } = d.view.focus
  const [m, s] = left.split(':').map(Number)
  const played = FOCUS_H - (m * 60 + s) / 3600
  return (
    <>
      <i className="wc-now" style={{ left: `${along(now) * 100}%` }}>
        {tag && <b>{d.view.now.time}</b>}
      </i>
      {running && <i className="wc-run" style={{ left: `${along(now) * 100}%`, width: `${(along(now + FOCUS_H) - along(now)) * 100}%` }} />}
      {running && <i className="wc-head" style={{ left: `${along(now + played) * 100}%` }} />}
    </>
  )
}

function Check({ d, t }: { d: Demo; t: Todo }) {
  return (
    <button type="button" role="checkbox" aria-checked={t.done} aria-label={t.text} className="wc-check" onClick={() => d.toggleTodo(t.id)}>
      {t.done ? '×' : ''}
    </button>
  )
}

function StartBtn({ d, t }: { d: Demo; t: Todo }) {
  return (
    <button type="button" className="wc-start" disabled={t.done} aria-label={`Start focus on ${t.text}`} onClick={() => d.startTodo(t.id)}>
      ▶
    </button>
  )
}

// ---- Map

function Trace({ d, look, w, index, maxGb, open }: Page & { w: WorkspaceView; index: number; maxGb: number; open: boolean }) {
  const gb = liveGb(w.windows)
  const cols = { gridTemplateColumns: `repeat(${w.windows.length}, minmax(0, 1fr))` }
  const next = w.todos.find((t) => !t.done)
  const flats = w.windows.filter((x) => x.mode === 'asleep')
  return (
    <section className="wc-trace" data-open={open || undefined} aria-label={w.name}>
      <div className="wc-trace-id">
        <button type="button" className="wc-name" aria-expanded={open} onClick={() => d.selectWorkspace(index)}>
          {w.name}
        </button>
        <span className="wc-gb">
          <Live value={gb.toFixed(2)}>{gb.toFixed(2)}</Live> GB live
        </span>
        {open && (
          <>
            <span className="wc-dim">{w.sub}</span>
            <p className="wc-left-off">
              <span className="wc-dim">Left off:</span> {d.state.wsLeftOff[w.id]}
            </p>
            <div className="wc-row">
              <button type="button" className="wc-btn" disabled={w.live === w.windows.length} onClick={d.openAll}>
                Open all
              </button>
              <button type="button" className="wc-btn" disabled={w.live === 0} onClick={d.park}>
                Sleep all
              </button>
            </div>
          </>
        )}
      </div>
      <div className="wc-trace-mid">
        <div className="wc-pick" onClick={() => !open && d.selectWorkspace(index)}>
          <Wave
            look={look}
            sig={w.windows.map((x) => x.mode).join()}
            build={(g) => traceCells(windowBursts(w.windows, maxGb), g)}
            readout={(at) => {
              const x = w.windows[Math.min(w.windows.length - 1, Math.floor(at * w.windows.length))]
              return x.mode === 'live' ? `${x.title}, ${x.memGb.toFixed(2)} GB` : `${x.title}, asleep, ${x.memGb.toFixed(2)} GB when open`
            }}
          >
            <i className="wc-carrier" />
            {flats.map((x) => (
              <i key={x.index} className="wc-flat" style={{ left: `${(x.index / w.windows.length) * 100}%`, width: `${100 / w.windows.length}%` }} />
            ))}
          </Wave>
        </div>
        <div className="wc-wins" style={cols}>
          {w.windows.map((x) => (
            <div key={x.index} className="wc-win" data-asleep={x.mode === 'asleep' || undefined}>
              <span className="wc-win-t">{x.title}</span>
              <span className="wc-dim">{open || x.mode === 'live' ? x.app : 'asleep'}</span>
              {open && (
                <>
                  <span>{x.mode === 'live' ? `${x.memGb.toFixed(2)} GB` : 'asleep'}</span>
                  <button
                    type="button"
                    className="wc-btn"
                    aria-label={`${x.mode === 'live' ? 'Sleep' : 'Wake'} ${x.title}`}
                    onClick={() => d.flipWindow(w.id, x.index)}
                  >
                    {x.mode === 'live' ? 'Sleep' : 'Wake'}
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="wc-trace-do">
        {open ? (
          <ul className="wc-list">
            {w.todos.map((t) => (
              <li key={t.id} data-done={t.done || undefined}>
                <Check d={d} t={t} />
                <span>
                  {t.text}
                  <small data-hot={(t.urgent && !t.done) || undefined}>
                    {t.length}, {t.when}
                  </small>
                </span>
                <StartBtn d={d} t={t} />
              </li>
            ))}
          </ul>
        ) : next ? (
          <>
            <span>{next.text}</span>
            <small data-hot={next.urgent || undefined}>
              {next.length}, {next.when}
            </small>
          </>
        ) : (
          <span className="wc-dim">No open to dos</span>
        )}
      </div>
    </section>
  )
}

function Carrier({ d, look }: Page) {
  const events = todayEvents(d)
  const next = events.find((e) => e.start > d.view.now.hour)
  return (
    <section className="wc-trace wc-today-row" aria-label="Today">
      <div className="wc-trace-id">
        <button type="button" className="wc-name" onClick={() => d.go('today')}>
          Today
        </button>
        <span className="wc-dim">{d.view.now.dateLong}</span>
      </div>
      <div className="wc-trace-mid">
        <div className="wc-pick" onClick={() => d.go('today')}>
          <Wave look={look} sig={daySig(d, events)} build={(g) => traceCells(dayBursts(events, isDone(d)), g)} readout={(at) => atTime(events, at)}>
            <i className="wc-carrier" />
            <Playhead d={d} />
          </Wave>
        </div>
        <div className="wc-times">
          {events.map((e) => (
            <span key={eventKey(e)} style={{ left: `${along(e.start) * 100}%` }}>
              {e.title}
            </span>
          ))}
        </div>
      </div>
      <div className="wc-trace-do">
        <span>
          Now <Live value={d.view.now.time}>{d.view.now.time}</Live>
        </span>
        <span className="wc-dim">{next ? `${next.title} at ${clock12(next.start, true)}` : 'Nothing else today'}</span>
      </div>
    </section>
  )
}

export function MapPage({ d, look }: Page) {
  const list = d.view.workspaces
  const maxGb = Math.max(...list.flatMap((w) => w.windows.map((x) => x.memGb)))
  const rows = list.map((w, i) => <Trace key={w.id} d={d} look={look} w={w} index={i} maxGb={maxGb} open={i === d.state.wsIndex} />)
  const half = Math.floor(rows.length / 2)
  return (
    <div className="wc-map">
      <h1 className="wc-sr">Map</h1>
      {rows.slice(0, half)}
      <Carrier d={d} look={look} />
      {rows.slice(half)}
    </div>
  )
}

// ---- Today

function Listing({ d, cueAt }: { d: Demo; cueAt: Record<string, number> }) {
  const [text, setText] = useState('')
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    d.addTodo(text)
    setText('')
  }
  const { done, total } = d.view.doneCount
  return (
    <section className="wc-todos" aria-label="To dos">
      <div className="wc-head-row">
        <h2>To dos</h2>
        <span className="wc-dim">
          {done} of {total} done
        </span>
        <form onSubmit={add}>
          <label htmlFor="wc-new">New to do</label>
          <input id="wc-new" className="wc-input" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="wc-btn" disabled={!text.trim()}>
            Add
          </button>
        </form>
      </div>
      <table>
        <thead>
          <tr>
            <th aria-label="Done" />
            <th>To do</th>
            <th>Workspace</th>
            <th>Length</th>
            <th>Due</th>
            <th>Fits at</th>
            <th aria-label="Focus" />
          </tr>
        </thead>
        <tbody>
          {d.view.todos.map((t) => (
            <tr key={t.id} data-done={t.done || undefined}>
              <td>
                <Check d={d} t={t} />
              </td>
              <td className="wc-main-cell">{t.text}</td>
              <td>{t.wsName}</td>
              <td>{t.length}</td>
              <td data-hot={(t.urgent && !t.done) || undefined}>{t.when}</td>
              <td>{cueAt[t.id] !== undefined ? clock12(cueAt[t.id]) : ''}</td>
              <td>
                <StartBtn d={d} t={t} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export function TodayPage({ d, look }: Page) {
  const events = todayEvents(d)
  const now = d.view.now.hour
  const cues = cuesFor(d.view.todos, events, now)
  const cueAt = Object.fromEntries(cues.map((c) => [c.todo.id, c.at]))
  const picked = d.view.pickedEvent
  const next = events.find((e) => e.start > now)
  const shown = picked ?? next
  const load = d.view.weekLoad
  const most = Math.max(...load.map((x) => x.hours), 1)
  const t = d.view.nowPlaying
  const hours = Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i)
  return (
    <div className="wc-day">
      <div className="wc-ev-names">
        {events.map((e) => (
          <span key={eventKey(e)} style={{ left: `${along(e.start) * 100}%` }} data-on={picked?.key === eventKey(e) || undefined}>
            <span className="wc-dim">{clock12(e.start, true)}</span>
            {e.title}
          </span>
        ))}
      </div>
      <Wave className="wc-big" look={look} sig={daySig(d, events)} build={(g) => traceCells(dayBursts(events, isDone(d)), g)} readout={(at) => atTime(events, at)}>
        <i className="wc-carrier" />
        {events.map((e) => {
          const key = eventKey(e)
          return (
            <button
              key={key}
              type="button"
              className="wc-ev"
              aria-pressed={picked?.key === key}
              aria-label={`${e.title}, ${clock12(e.start)} to ${clock12(e.end)}`}
              style={{ left: `${along(e.start) * 100}%`, width: `${(along(e.end) - along(e.start)) * 100}%` }}
              onClick={() => d.pickEvent(picked?.key === key ? null : key)}
            />
          )
        })}
        <Playhead d={d} tag />
      </Wave>
      <div className="wc-hours" aria-hidden>
        {hours.map((h) => (Math.abs(h - now) < 0.5 ? null : <span key={h} style={{ left: `${along(h) * 100}%` }}>{clock12(h, true)}</span>))}
      </div>
      <div className="wc-under">
        <div className="wc-date">
          <h1>{d.view.now.dateLong}</h1>
          <span className="wc-dim">{span(freeHours(events, now))} free before {clock12(TO, true)}</span>
        </div>
        {shown && (
          <div className="wc-shown">
            <span className="wc-dim">{picked ? 'Selected' : `Next, in ${span(shown.start - now)}`}</span>
            <strong>{shown.title}</strong>
            <span>
              {clock12(shown.start)} to {clock12(shown.end)}, {span(shown.end - shown.start)}
            </span>
            {picked && (
              <button type="button" className="wc-btn" onClick={() => d.toggleEventDone(picked.key)}>
                {picked.done ? 'Reopen' : 'Mark done'}
              </button>
            )}
          </div>
        )}
        {cues.slice(0, 4).map((c, i, all) => {
          const x = along(c.at)
          return (
            <button
              key={c.todo.id}
              type="button"
              className="wc-cue"
              data-flip={x > 0.85 || undefined}
              data-hot={c.todo.when === 'Today' || undefined}
              style={{ ...(x > 0.85 ? { right: `${(1 - x) * 100}%` } : { left: `${x * 100}%` }), paddingTop: 4 + (all.length - 1 - i) * 24 }}
              aria-label={`Start focus on ${c.todo.text}, fits at ${clock12(c.at)}`}
              onClick={() => d.startTodo(c.todo.id)}
            >
              ▶ {c.todo.text}
            </button>
          )
        })}
      </div>
      <div className="wc-day-low">
        <Listing d={d} cueAt={cueAt} />
        <div className="wc-side">
          <section aria-label="Week load">
            <h2>Week load</h2>
            {load.map((x) => (
              <div key={x.label} className="wc-load" data-hot={x.hours === most || undefined}>
                <span>{x.label[0] + x.label.slice(1).toLowerCase()}</span>
                <span className="wc-bar">
                  <i style={{ width: `${(x.hours / most) * 100}%` }} />
                </span>
                <span>{x.text}</span>
              </div>
            ))}
          </section>
          <section aria-label="Now playing">
            <h2>{t.title}</h2>
            <span className="wc-dim">
              {t.artist}, {t.album}
            </span>
            <span className="wc-bar wc-bar-track">
              <i style={{ width: `${t.progress * 100}%` }} />
            </span>
            <div className="wc-row">
              <span className="wc-grow">
                {t.pos} of {t.length}
              </span>
              <button type="button" className="wc-btn" onClick={d.prevTrack}>
                Previous
              </button>
              <button type="button" className="wc-btn" onClick={d.togglePlay}>
                {t.playing ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="wc-btn" onClick={d.nextTrack}>
                Next
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

// ---- Notes

const WIDEST = 90

export function NotesPage({ d, look }: Page) {
  const note = d.view.note
  const p = d.view.notePanels
  const source = d.state.noteMode === 'edit'
  const lines = noteLines(note.title, note.blocks)
  const pane = useRef<HTMLDivElement>(null)
  const [rows, setRows] = useState<{ list: Line[]; full: number }>({ list: [], full: 1 })
  const [view, setView] = useState({ top: 0, share: 1 })
  const [line, setLine] = useState<{ note: string; i: number } | null>(null)
  const current = line?.note === note.id ? line.i : -1

  useLayoutEffect(() => {
    const el = pane.current
    if (!el) return
    const read = () => {
      const kids = [...el.querySelectorAll<HTMLElement>('[data-line]')]
      const full = Math.max(el.scrollHeight, 1)
      setRows({
        full,
        list: kids.map((k) => ({ top: k.offsetTop, height: k.offsetHeight, share: Math.min(1, Number(k.dataset.len) / WIDEST) })),
      })
      setView({ top: el.scrollTop / full, share: el.clientHeight / full })
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    // A line that wraps differently (a font arriving, a narrower pane) moves the lines below it.
    for (const k of el.children) ro.observe(k)
    return () => ro.disconnect()
  }, [note.id, source])

  const lineAt = (share: number) => rows.list.findIndex((l) => share * rows.full >= l.top && share * rows.full < l.top + l.height)
  const jump = (i: number) => {
    const el = pane.current
    const row = rows.list[i]
    if (!el || !row) return
    setLine({ note: note.id, i })
    el.scrollTo({ top: row.top - el.clientHeight / 3 })
  }
  const byTitle = (title: string) => d.view.notes.find((n) => n.title === title)
  const openNote = (title: string) => {
    const n = byTitle(title)
    if (n) d.selectNote(n.id)
  }
  const folders = [...new Set(d.view.notes.map((n) => n.folder))]
  const size = (n: (typeof d.view.notes)[number]) => n.blocks.reduce((k, b) => k + b.text.length, 0)
  const biggest = Math.max(...d.view.notes.map(size))
  return (
    <div className="wc-notes">
      <nav className="wc-lib" aria-label="Notes">
        {folders.map((f) => (
          <div key={f}>
            <h2>{f}</h2>
            {d.view.notes
              .filter((n) => n.folder === f)
              .map((n) => (
                <button key={n.id} type="button" className="wc-lib-row" aria-current={n.id === note.id ? 'page' : undefined} onClick={() => d.selectNote(n.id)}>
                  <span>{n.title}</span>
                  <span className="wc-dim">{n.edited}</span>
                  <span className="wc-bar">
                    <i style={{ width: `${(size(n) / biggest) * 100}%` }} />
                  </span>
                </button>
              ))}
          </div>
        ))}
      </nav>
      <article className="wc-note">
        <header className="wc-head-row">
          <h1>{note.title}</h1>
          <span className="wc-dim">
            {p.stats.words} words, {p.stats.open} open, {p.stats.done} done
          </span>
          <div className="wc-seg" role="group" aria-label="Note view">
            <button type="button" aria-pressed={source} onClick={() => d.setNoteMode('edit')}>
              Source
            </button>
            <button type="button" aria-pressed={!source} onClick={() => d.setNoteMode('preview')}>
              Preview
            </button>
          </div>
        </header>
        <div className="wc-note-body">
          <div
            className="wc-pick"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              jump(lineAt((e.clientY - r.top) / r.height))
            }}
          >
            <Wave
              axis="y"
              look={look}
              sig={`${note.id}${source}`}
              geo={`${rows.full}:${rows.list.map((l) => l.height).join()}`}
              build={(g) => {
                const k = g.h / rows.full
                return listingCells(rows.list.map((l) => ({ ...l, top: l.top * k, height: l.height * k })), g)
              }}
              readout={(at) => {
                const i = lineAt(at)
                return i < 0 || !lines[i]?.text ? null : `Line ${i + 1}, ${lines[i].text.length} characters`
              }}
            >
              {view.share < 0.995 && <i className="wc-port" style={{ top: `${view.top * 100}%`, height: `${view.share * 100}%` }} />}
            </Wave>
          </div>
          <div
            ref={pane}
            className="wc-page"
            data-source={source || undefined}
            tabIndex={0}
            role="region"
            aria-label={`${note.title}, ${source ? 'markdown source, read only' : 'preview'}`}
            onScroll={(e) => setView({ top: e.currentTarget.scrollTop / rows.full, share: e.currentTarget.clientHeight / rows.full })}
          >
            {lines.map((l, i) => (
              <div key={i} data-line data-len={l.text.length} data-kind={l.kind} data-on={i === current || undefined}>
                <span className="wc-ln">{i + 1}</span>
                <span className="wc-tx">
                  {source ? <span className="wc-mark">{l.mark}</span> : l.kind === 'open' ? <i className="wc-box" /> : l.kind === 'done' ? <i className="wc-box" data-x /> : null}
                  {source
                    ? l.text
                    : splitLinks(l.text).map((s, j) =>
                        s.link && byTitle(s.text) ? (
                          <button key={j} type="button" className="wc-link" onClick={() => openNote(s.text)}>
                            {s.text}
                          </button>
                        ) : (
                          <span key={j}>{s.text}</span>
                        ),
                      )}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="wc-cols">
          <section>
            <h2>Outline</h2>
            {p.outline.length === 0 && <span className="wc-dim">No headings</span>}
            {p.outline.map((h) => (
              <button key={h} type="button" className="wc-link" onClick={() => jump(lines.findIndex((l) => l.kind === 'h' && l.text === h))}>
                {h}
              </button>
            ))}
          </section>
          <section>
            <h2>Links out</h2>
            {p.linksOut.length === 0 && <span className="wc-dim">None</span>}
            {p.linksOut.map((l) =>
              l.missing ? (
                <span key={l.name} className="wc-dim">
                  {l.name}, no page yet
                </span>
              ) : (
                <button key={l.name} type="button" className="wc-link" onClick={() => openNote(l.name)}>
                  {l.name}
                </button>
              ),
            )}
          </section>
          <section>
            <h2>Backlinks</h2>
            {p.backlinks.length === 0 && <span className="wc-dim">None</span>}
            {p.backlinks.map((b) => (
              <button key={b} type="button" className="wc-link" onClick={() => openNote(b)}>
                {b}
              </button>
            ))}
          </section>
          <section>
            <h2>Websites</h2>
            {p.links.map((l) => (
              <button key={l.url} type="button" className="wc-link" title={l.url} onClick={() => d.doAct('Opened', l.label)}>
                {l.label}
              </button>
            ))}
          </section>
          <section>
            <h2>Saved</h2>
            {p.history.map((h) => (
              <button key={h.time} type="button" className="wc-link wc-hist" onClick={() => openNote(h.note)}>
                <span className="wc-dim">{h.time}</span> {h.note}
              </button>
            ))}
          </section>
        </div>
      </article>
    </div>
  )
}

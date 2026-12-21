// Abstract, white on black: the first four screens (Map, Today, Workspaces, Notes) and the parts they share.
// Each centers one thing; secondary lists sit in the side columns.

import { useState } from 'react'
import { asciiBar } from '../../demo'
import { BACKLINKS, DAY_END, DAY_START, EVENTS, FREE, MEM_BUDGET_GB, NOTES, NOW, STATS, WEEK, WEEK_DAYS, hourLabel12 } from '../../sample'
import type { Demo } from '../../useDemo'
import { agenda, dayFrac, durationLabel, linkedTodos, liveMemGb, nextEvent, ringPoint } from './helpers'
import { CalendarScreen, InboxScreen, ModelsScreen, PrepScreen } from './screens-more'

export function ScreenView({ d }: { d: Demo }) {
  switch (d.state.screen) {
    case 'map':
      return <MapScreen d={d} />
    case 'today':
      return <TodayScreen d={d} />
    case 'workspaces':
      return <WorkspacesScreen d={d} />
    case 'notes':
      return <NotesScreen d={d} />
    case 'inbox':
      return <InboxScreen d={d} />
    case 'calendar':
      return <CalendarScreen d={d} />
    case 'prep':
      return <PrepScreen d={d} />
    case 'models':
      return <ModelsScreen d={d} />
  }
}

// ---- shared parts

type Todo = Demo['view']['todos'][number]

const CHECK = (
  <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true" fill="none" stroke="#0e0e0d" strokeWidth="1.6">
    <path d="M1.2 4.2l1.8 1.8 3.8-4" />
  </svg>
)

export function TodoList({ todos, d, showWs = false }: { todos: Todo[]; d: Demo; showWs?: boolean }) {
  if (todos.length === 0) return <p className="ad-t3">Nothing to do here.</p>
  return (
    <ul className="ad-rows">
      {todos.map((t) => (
        <li key={t.id}>
          <button type="button" className={`ad-todo${t.done ? ' is-done' : ''}`} aria-pressed={t.done} onClick={() => d.toggleTodo(t.id)}>
            <span className="ad-check" aria-hidden="true">
              {CHECK}
            </span>
            <span className="ad-todo-text">{t.text}</span>
            <span className="ad-todo-meta">
              {t.urgent && !t.done ? <span className="ad-urgent">Urgent</span> : null}
              {t.length ? `${t.when}, ${t.length}` : t.when}
              {showWs ? `, ${t.wsName}` : ''}
              {t.done ? <span className="ad-sr">, done</span> : null}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Readout({ n, label, onClick, hint }: { n: string; label: string; onClick?: () => void; hint?: string }) {
  const inner = (
    <>
      <span className="ad-readout-n">{n}</span>
      <span className="ad-meta">{label}</span>
    </>
  )
  return onClick ? (
    <button type="button" className="ad-readout" onClick={onClick} title={hint}>
      {inner}
    </button>
  ) : (
    <div className="ad-readout">{inner}</div>
  )
}

// ---- Map: the five workspaces on a ring around the day

const TICKS = Array.from({ length: 60 }, (_, i) => i * 6)

function MapScreen({ d }: { d: Demo }) {
  const v = d.view
  const np = v.nowPlaying
  const done = v.doneCount
  return (
    <div className="ad-screen">
      <section className="ad-side" aria-labelledby="ad-map-todo">
        <div>
          <h2 className="ad-label" id="ad-map-todo">
            To do
            <b>
              {done.done} of {done.total} done
            </b>
          </h2>
          <TodoList todos={v.todos} d={d} />
        </div>
      </section>

      <section className="ad-center is-ring" aria-label="The day and the five workspaces">
        <div className="ad-ring">
          <span className="ad-ring-circle" aria-hidden="true" />
          {TICKS.map((deg) => (
            <span
              key={deg}
              className="ad-ring-tick"
              aria-hidden="true"
              style={{ transform: `rotate(${deg}deg) translateY(calc(-1 * var(--R)))` }}
            />
          ))}
          {v.workspaces.map((w, i) => {
            const p = ringPoint(i, v.workspaces.length)
            return (
              <span
                key={`tick-${w.id}`}
                className="ad-ring-tick is-station"
                aria-hidden="true"
                style={{ transform: `rotate(${p.deg + 90}deg) translateY(calc(-1 * var(--R) - 6px))` }}
              />
            )
          })}

          <div className="ad-hub">
            <button type="button" className="ad-display ad-hub-today" onClick={() => d.go('today')} title="Open Today (2)">
              Today
            </button>
            <p className="ad-serif ad-hub-line">Monday, the fourteenth</p>
            <div className="ad-hub-nums">
              <Readout n={`${STATS.freeHours.toFixed(1)} h`} label="Free time" />
              <Readout n={`${done.done}/${done.total}`} label="Done" />
              <Readout
                n={String(STATS.repliesWaiting)}
                label="Replies waiting"
                hint="Open the Inbox"
                onClick={() => {
                  d.setMailFilter('priority')
                  d.go('inbox')
                }}
              />
              <Readout n={STATS.tokensToday} label="Tokens" hint="Open Models" onClick={() => d.go('models')} />
            </div>
          </div>

          {v.workspaces.map((w, i) => {
            const p = ringPoint(i, v.workspaces.length)
            const cls = `ad-wsx is-${p.side}${p.y > 0.3 ? ' is-low' : ''}`
            return (
              <button
                key={w.id}
                type="button"
                className={cls}
                style={{ left: `calc(50% + ${p.x} * var(--R))`, top: `calc(50% + ${p.y} * var(--R))` }}
                onClick={() => d.openWorkspace(i)}
              >
                <span className="ad-wsx-head">
                  <span className="ad-wsx-name">{w.name}</span>
                  {w.urgent ? <span className="ad-meta ad-urgent">Urgent</span> : null}
                </span>
                <span className="ad-meta">
                  {w.live} of {w.windows.length} live, {w.memGb.toFixed(1)} GB
                </span>
                <span className="ad-wsx-next">{w.next ? `Next: ${w.next}` : 'Nothing to do'}</span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="ad-side is-end" aria-labelledby="ad-np">
        <div>
          <h2 className="ad-label" id="ad-np">
            Now playing <b>{np.playing ? 'Playing' : 'Paused'}</b>
          </h2>
          <p className="ad-np-title">{np.title}</p>
          <p className="ad-t2">
            {np.artist}, {np.album}
          </p>
          <p className="ad-np-bar" role="img" aria-label={`${np.pos} of ${np.length}`}>
            {asciiBar(np.progress, 18)}
          </p>
          <p className="ad-meta">
            {np.pos} of {np.length}
          </p>
          <div className="ad-np-ctl">
            <button type="button" className="ad-btn" onClick={d.prevTrack} aria-label="Previous track">
              Prev
            </button>
            <button type="button" className="ad-btn is-primary" onClick={d.togglePlay}>
              {np.playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="ad-btn" onClick={d.nextTrack} aria-label="Next track">
              Next
            </button>
          </div>
          <p style={{ marginTop: 10 }}>
            <button type="button" className="ad-link" onClick={d.openSpotify}>
              Open Spotify
            </button>
          </p>
        </div>
      </section>
    </div>
  )
}

// ---- Today: the time and the next event, the day on a scale

const HOURS = Array.from({ length: DAY_END - DAY_START + 1 }, (_, i) => DAY_START + i)
const DEADLINES = WEEK.filter((e) => e.kind === 'deadline').sort((a, b) => a.day - b.day || a.start - b.start)

function AddTodo({ d }: { d: Demo }) {
  const [text, setText] = useState('')
  return (
    <form
      className="ad-field"
      onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) return
        d.addTodo(text)
        setText('')
      }}
    >
      <label className="ad-meta" htmlFor="ad-add">
        Add a to do
      </label>
      <input
        id="ad-add"
        className="ad-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Title #research fri 90m !"
        autoComplete="off"
      />
      <span className="ad-meta">A #workspace, a day, a length, ! for urgent. Enter adds it.</span>
    </form>
  )
}

function TodayScreen({ d }: { d: Demo }) {
  const v = d.view
  const next = nextEvent(EVENTS, NOW.hour)
  const rows = agenda(EVENTS, FREE, NOW.hour)
  const pct = (h: number) => `${dayFrac(h) * 100}%`
  return (
    <div className="ad-screen">
      <section className="ad-side" aria-labelledby="ad-today-todo">
        <div>
          <h2 className="ad-label" id="ad-today-todo">
            To do <b>by priority</b>
          </h2>
          <AddTodo d={d} />
        </div>
        <TodoList todos={v.todos} d={d} showWs />
      </section>

      <section className="ad-center" aria-label="The time and the day">
        <p className="ad-display ad-clock">{NOW.time}</p>
        <p className="ad-serif" style={{ fontSize: 20, marginTop: 10 }}>
          {NOW.dateLong}
        </p>

        {next ? (
          <div className="ad-next">
            <span className="ad-meta">Next event, in {durationLabel(next.start - NOW.hour)}</span>
            <span className="ad-next-title">{next.title}</span>
            <span className="ad-t2">
              {hourLabel12(next.start)} to {hourLabel12(next.end)}
            </span>
          </div>
        ) : null}

        <div className="ad-dayscale" role="img" aria-label="The day from 8 AM to 10 PM: events, free time and now at 5:20 PM">
          <span className="ad-dayscale-axis" />
          {HOURS.map((h) => (
            <span key={h} className="ad-dayscale-hour" style={{ left: pct(h) }} />
          ))}
          {HOURS.filter((h) => h % 2 === 0).map((h) => (
            <span
              key={`l${h}`}
              className={`ad-dayscale-label${h === DAY_START ? ' is-first' : h === DAY_END ? ' is-last' : ''}`}
              style={{ left: pct(h) }}
            >
              {hourLabel12(h, true)}
            </span>
          ))}
          {FREE.map((f) => (
            <span key={`f${f.start}`} className="ad-block is-free" style={{ left: pct(f.start), width: `calc(${pct(f.end)} - ${pct(f.start)} - 2px)` }} />
          ))}
          {EVENTS.map((e) => (
            <span key={`e${e.start}`} className="ad-block is-event" style={{ left: pct(e.start), width: `calc(${pct(e.end)} - ${pct(e.start)} - 2px)` }} />
          ))}
          <span className="ad-now" style={{ left: pct(NOW.hour) }}>
            <span className="ad-now-label">Now {NOW.time}</span>
          </span>
        </div>
        <div className="ad-key ad-meta" aria-hidden="true">
          <span>
            <i className="is-event" />
            Event
          </span>
          <span>
            <i className="is-free" />
            Free time
          </span>
        </div>

        <ol className="ad-agenda ad-rows">
          {rows.map((r) => (
            <li key={`${r.kind}${r.start}`} className={`is-${r.when} is-${r.kind}`}>
              <span className="ad-num" style={{ fontSize: 'var(--f-small)' }}>
                {hourLabel12(r.start)} to {hourLabel12(r.end)}
              </span>
              <span className="ad-agenda-title">
                {r.title}
                {r.kind === 'free' ? `, ${durationLabel(r.end - r.start)}` : ''}
              </span>
              {r.when === 'now' ? <span className="ad-agenda-flag">Now</span> : r.when === 'next' ? <span className="ad-agenda-flag">Next</span> : <span />}
            </li>
          ))}
        </ol>
      </section>

      <section className="ad-side" aria-labelledby="ad-deadlines">
        <div>
          <h2 className="ad-label" id="ad-deadlines">
            Deadlines this week
          </h2>
          <ul className="ad-rows">
            {DEADLINES.map((e) => (
              <li key={e.title} className="ad-kv">
                <span>{e.title}</span>
                <span>
                  {WEEK_DAYS[e.day]}, {hourLabel12(e.start)}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="ad-label">The day</h2>
          <ul className="ad-rows">
            <li className="ad-kv">
              <span>Free time</span>
              <span>{STATS.freeHours.toFixed(1)} h</span>
            </li>
            <li className="ad-kv">
              <span>Done</span>
              <span>
                {v.doneCount.done} of {v.doneCount.total}
              </span>
            </li>
            <li className="ad-kv">
              <span>Replies waiting</span>
              <span>
                <button
                  type="button"
                  className="ad-link"
                  onClick={() => {
                    d.setMailFilter('priority')
                    d.go('inbox')
                  }}
                >
                  {STATS.repliesWaiting} in Inbox
                </button>
              </span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  )
}

// ---- Workspaces: the selected one, its memory against the budget, its windows and to dos

function WorkspacesScreen({ d }: { d: Demo }) {
  const v = d.view
  const ws = v.workspace
  const live = liveMemGb(ws.windows)
  const asleep = Math.max(0, Math.round((ws.memGb - live) * 100) / 100)
  const share = (gb: number) => `${Math.min(1, gb / MEM_BUDGET_GB) * 100}%`
  return (
    <div className="ad-screen">
      <section className="ad-side" aria-labelledby="ad-windows">
        <div>
          <h2 className="ad-label" id="ad-windows">
            Windows <b>{ws.live} of {ws.windows.length} live</b>
          </h2>
          <ul className="ad-rows">
            {ws.windows.map((w) => (
              <li key={w.index} className="ad-win">
                <span>
                  <span style={{ display: 'block' }}>{w.title}</span>
                  <span className="ad-meta">
                    {w.app}, {w.memGb.toFixed(2)} GB
                  </span>
                </span>
                <button
                  type="button"
                  className={`ad-mode is-${w.mode}`}
                  onClick={() => d.flipWindow(ws.id, w.index)}
                  aria-label={`${w.title} is ${w.mode === 'live' ? 'live' : 'asleep'}. ${w.mode === 'live' ? 'Put it to sleep' : 'Wake it'}`}
                >
                  <i aria-hidden="true" />
                  {w.mode === 'live' ? 'Live' : 'Asleep'}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <p className="ad-meta">Click Live or Asleep to flip a window.</p>
      </section>

      <section className="ad-center" aria-label="The selected workspace">
        <div className="ad-focal is-middle">
        <div className="ad-wspick" role="group" aria-label="Pick a workspace">
          {v.workspaces.map((w, i) => (
            <button key={w.id} type="button" aria-current={i === d.state.wsIndex ? 'true' : undefined} onClick={() => d.selectWorkspace(i)}>
              {w.name}
            </button>
          ))}
        </div>
        <h2 className="ad-display ad-ws-name">{ws.name}</h2>
        <p className="ad-serif" style={{ fontSize: 20, marginTop: 14 }}>
          {ws.sub}
        </p>
        <p className="ad-meta" style={{ marginTop: 10 }}>
          {ws.state}: {ws.live} of {ws.windows.length} windows live
          {ws.urgent ? '. Something here is urgent.' : ''}
        </p>

        <div className="ad-gauge" role="img" aria-label={`Memory ${ws.memGb.toFixed(1)} GB of the ${MEM_BUDGET_GB} GB budget, ${live.toFixed(2)} GB live`}>
          <div className="ad-gauge-track">
            <span className="ad-gauge-live" style={{ width: share(live) }} />
            <span className="ad-gauge-asleep" style={{ left: share(live), width: share(asleep) }} />
          </div>
          <div className="ad-gauge-ticks">
            {[0, 0.5, 1, 1.5, 2].map((g) => (
              <span key={g} style={{ left: share(g) }}>
                {g === 2 ? '2 GB' : g}
              </span>
            ))}
          </div>
        </div>
        <p style={{ marginTop: 14 }}>
          <span className="ad-num" style={{ fontSize: 'var(--f-title)' }}>
            {ws.memGb.toFixed(1)} GB
          </span>
          <span className="ad-t2"> of the {MEM_BUDGET_GB} GB budget</span>
        </p>
        <p className="ad-meta" style={{ marginTop: 4 }}>
          Solid: {live.toFixed(2)} GB live. Outline: {asleep.toFixed(2)} GB asleep.
        </p>

        <div className="ad-actions">
          <button type="button" className="ad-btn is-primary" onClick={d.openAll}>
            Open all
          </button>
          <button type="button" className="ad-btn" onClick={d.park}>
            Park
          </button>
          <button type="button" className="ad-btn" onClick={d.fileHere}>
            File front window here
          </button>
        </div>
        </div>
      </section>

      <section className="ad-side" aria-labelledby="ad-ws-todo">
        <div>
          <h2 className="ad-label" id="ad-ws-todo">
            To do here <b>{ws.todos.filter((t) => !t.done).length} open</b>
          </h2>
          <TodoList todos={ws.todos} d={d} />
        </div>
      </section>
    </div>
  )
}

// ---- Notes: the open page in the center, the tree to the left, its links to the right

const FOLDERS = [...new Set(NOTES.map((n) => n.folder))]

function NotesScreen({ d }: { d: Demo }) {
  const v = d.view
  const note = v.note
  const linked = linkedTodos(note, v.todos)
  return (
    <div className="ad-screen">
      <nav className="ad-side" aria-label="Notes">
        <div>
          <h2 className="ad-label">Pages</h2>
          {FOLDERS.map((f) => (
            <div key={f} className="ad-folder">
              <p className="ad-meta" style={{ marginBottom: 4 }}>
                {f}
              </p>
              <ul>
                {NOTES.filter((n) => n.folder === f).map((n) => (
                  <li key={n.id}>
                    <button type="button" className="ad-pick" aria-current={n.id === note.id ? 'true' : undefined} onClick={() => d.selectNote(n.id)}>
                      <span>{n.title}</span>
                      <span className="ad-meta">{n.edited}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      <section className="ad-center" aria-label="The open page">
        <article className="ad-note">
          <p className="ad-meta">
            {note.folder}, edited {note.edited}
          </p>
          <h2 className="ad-display ad-note-title" style={{ marginTop: 14 }}>
            {note.title}
          </h2>
          <div className="ad-note-body">
            {note.blocks.map((b, i) =>
              b.kind === 'h' ? (
                <h3 key={i} className="ad-note-h">
                  {b.text}
                </h3>
              ) : b.kind === 'check' ? (
                <p key={i} className={`ad-note-check${b.done ? ' is-done' : ''}`}>
                  <span className="ad-num" aria-hidden="true">
                    {b.done ? '[x]' : '[ ]'}
                  </span>
                  <span>
                    {b.text}
                    <span className="ad-sr">{b.done ? ', checked' : ', not checked'}</span>
                  </span>
                </p>
              ) : (
                <p key={i}>{b.text}</p>
              ),
            )}
          </div>
        </article>
      </section>

      <section className="ad-side" aria-label="Links">
        <div>
          <h2 className="ad-label">Backlinks</h2>
          <ul className="ad-rows">
            {BACKLINKS.map((title) => {
              const target = NOTES.find((n) => n.title === title)
              return (
                <li key={title}>
                  {target ? (
                    <button type="button" className="ad-pick" style={{ paddingLeft: 0 }} onClick={() => d.selectNote(target.id)}>
                      <span>{title}</span>
                      <span className="ad-meta">{target.folder}</span>
                    </button>
                  ) : (
                    <span>{title}</span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
        <div>
          <h2 className="ad-label">
            Linked to dos <b>{linked.length}</b>
          </h2>
          <TodoList todos={linked} d={d} />
        </div>
      </section>
    </div>
  )
}

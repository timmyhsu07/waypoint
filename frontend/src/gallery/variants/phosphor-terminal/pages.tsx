// The three pages: the city with the selected district beside it, today's readings and to dos, the notes window.

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Demo } from '../../useDemo'
import Terrain from './Terrain'
import { duration, liveGb, nextEvent, readings, rising } from './levels'
import { Bar, DayRuler, Icon, Leader } from './parts'
import { pageOf, source, splitLinks } from './text'

export function MapPage({ d, showTodos }: { d: Demo; showTodos: boolean }) {
  const { view: v, state: s } = d
  const [turn, setTurn] = useState(0)
  const [hot, setHot] = useState<string | null>(null)
  const list = v.workspaces
  const sig = JSON.stringify(list.map((w) => [w.windows.map((x) => x.mode), w.todos.map((t) => [t.id, t.done])]))
  const sel = v.workspace
  const live = liveGb(sel.windows)
  const read = readings(v, s.capK)
  const next = nextEvent(v)
  const todo = sel.todos.find((t) => !t.done)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.key !== '[' && e.key !== ']')) return
      const t = e.target
      if (t instanceof HTMLInputElement && t.value !== '') return
      e.preventDefault()
      setTurn((n) => n + (e.key === ']' ? 1 : -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const pointed = useMemo(() => {
    if (!hot || hot === 'today') return null
    const [ws, i] = hot.split(':')
    return list.find((w) => w.id === ws)?.windows[Number(i)] ?? null
  }, [hot, list])
  const step = (by: number) => d.selectWorkspace((s.wsIndex + by + list.length) % list.length)

  return (
    <div className="pt-map">
      <div className="pt-map-main">
        <DayRuler d={d} />
        <section className="pt-hero" aria-label="Map">
          <Terrain
            workspaces={list}
            sig={sig}
            done={v.doneCount.done}
            total={v.doneCount.total}
            selected={s.wsIndex}
            turn={turn}
            hot={hot}
            showTodos={showTodos}
            onHot={setHot}
            onSelect={d.selectWorkspace}
            onFlip={(ws, i) => {
              d.selectWorkspace(ws)
              d.flipWindow(list[ws].id, i)
            }}
            onToday={() => d.go('today')}
          />
          <div className="pt-turn" role="group" aria-label="Rotate the map">
            <svg className="pt-compass" viewBox="-30 -20 60 40" width="60" height="40" aria-hidden>
              <g style={{ transform: `scaleY(.55) rotate(${37 + turn * 90}deg)` }}>
                <path d="M-26 0H26M0-26V26" />
                <path d="M-14-14L14 14M14-14L-14 14" className="pt-compass-thin" />
                <circle cx="0" cy="-26" r="3.500" />
              </g>
            </svg>
            <button type="button" onClick={() => setTurn(turn - 1)} aria-label="Rotate left" title="Rotate left">
              [
            </button>
            <button type="button" onClick={() => setTurn(turn + 1)} aria-label="Rotate right" title="Rotate right">
              ]
            </button>
          </div>
          <p className="pt-point">
            {pointed ? (
              <>
                <b>{pointed.title}</b>
                <br />
                {pointed.app}, {pointed.memGb} GB, {pointed.mode}
              </>
            ) : hot === 'today' ? (
              <>
                <b>Today</b>
                <br />
                {v.doneCount.done} of {v.doneCount.total} to dos done
              </>
            ) : (
              <>
                Height is memory.
                <br />
                Low blocks are open to dos.
              </>
            )}
          </p>
        </section>
      </div>

      <aside className="pt-map-side">
        <section className="pt-district" aria-label={`${sel.name} district`}>
          <div className="pt-district-tab">
            <button type="button" onClick={() => step(-1)} aria-label="Previous workspace">
              <Icon name="left" size={18} />
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Next workspace">
              <Icon name="right" size={18} />
            </button>
          </div>
          <header className="pt-district-head">
            <h1>{sel.name}</h1>
            <span>{sel.sub}</span>
          </header>
          <ul className="pt-wins">
            {sel.windows.map((w) => {
              const key = `${sel.id}:${w.index}`
              return (
                <li key={key}>
                  <button
                    type="button"
                    className="pt-win"
                    data-live={w.mode === 'live' || undefined}
                    data-hot={hot === key || undefined}
                    aria-pressed={w.mode === 'live'}
                    aria-label={`${w.title}, ${w.app}, ${w.memGb} GB, ${w.mode}. ${w.mode === 'live' ? 'Sleep' : 'Wake'} it`}
                    onClick={() => d.flipWindow(sel.id, w.index)}
                    onPointerEnter={() => setHot(key)}
                    onPointerLeave={() => setHot(null)}
                  >
                    <span className="pt-win-icon">
                      <Icon name={w.mode} size={22} />
                    </span>
                    <span className="pt-win-box">
                      <span className="pt-win-gb">{w.memGb.toFixed(2)} GB</span>
                      <i aria-hidden />
                      <span className="pt-win-name">{w.title}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="pt-district-mem">
            <span>Live memory</span>
            <Bar share={live / v.memBudgetGb} level={rising(live / v.memBudgetGb, 0.6, 0.85)} label={`${live} of ${v.memBudgetGb} GB`} />
            <span className="pt-mono">
              {live} of {v.memBudgetGb} GB
            </span>
          </div>
          <div className="pt-district-next">
            {todo ? (
              <>
                <p>
                  {todo.text}
                  <small>
                    {todo.when}, {todo.length}
                  </small>
                </p>
                <button type="button" className="pt-btn" onClick={() => d.startTodo(todo.id)}>
                  Start
                </button>
                <button type="button" className="pt-btn" onClick={() => d.toggleTodo(todo.id)}>
                  Done
                </button>
              </>
            ) : (
              <p>No open to dos here.</p>
            )}
          </div>
        </section>

        <dl className="pt-reads pt-reads-sm">
          {[read.memory, read.load, read.done, read.replies, read.tokens].map((r) => (
            <Leader key={r.id} r={r} />
          ))}
        </dl>

        <p className="pt-clock">
          <span className="pt-clock-next">{next ? `${next.title} in ${duration((next.start - v.now.hour) * 60)}` : 'Nothing more today'}</span>
          <strong>
            {v.now.time.split(' ')[0]}
            <em>{v.now.time.split(' ')[1]}</em>
          </strong>
        </p>
      </aside>
    </div>
  )
}

type Todo = Demo['view']['todos'][number]

export function TodayPage({ d, only }: { d: Demo; only: string | null }) {
  const { view: v, state: s } = d
  const [line, setLine] = useState('')
  const read = readings(v, s.capK)
  const urgent = v.todos.filter((t) => t.urgent && !t.done)
  const rest = v.todos.filter((t) => !(t.urgent && !t.done) && (!only || t.ws === only))
  const name = v.workspaces.find((w) => w.id === only)?.name
  const max = Math.max(...v.tokens14d)
  // Under the to dos while the alert is up; in the alert's place once nothing is urgent.
  const tokens = (
    <figure className="pt-tokens">
      <figcaption>Tokens, last 14 days</figcaption>
      <div>
        {v.tokens14d.map((t, i) => (
          <span key={i} title={`${t}K on Dec ${i + 1}`} data-now={i === v.tokens14d.length - 1 || undefined} style={{ height: `${(t / max) * 100}%` }} />
        ))}
      </div>
      <p>
        Most in a day, {max}K
      </p>
    </figure>
  )

  return (
    <div className="pt-today">
      <DayRuler d={d} />
      <section className="pt-diag" aria-label="Readings">
        <h1>
          {v.now.time}
          <span className="pt-block" aria-hidden />
        </h1>
        <dl className="pt-reads">
          {[read.memory, read.load, read.free, read.done, read.practice, read.tokens].map((r) => (
            <Leader key={r.id} r={r} />
          ))}
        </dl>
        {urgent.length > 0 ? (
          <div className="pt-alert" role="region" aria-label="Urgent">
            <div className="pt-alert-head">
              <Icon name="alert" size={44} />
              <h2>{urgent.length} urgent</h2>
            </div>
            <ul>
              {urgent.map((t) => (
                <li key={t.id}>
                  <span>
                    {t.text}
                    <small>
                      {t.when}, {t.length}
                    </small>
                  </span>
                  <TodoButtons d={d} t={t} />
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <p className="pt-calm">Nothing urgent.</p>
            {tokens}
          </>
        )}
      </section>

      <section className="pt-todos" aria-label="To dos">
        <header>
          <h2>{name ? `${name} to dos` : 'To dos'}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!line.trim()) return
              d.addTodo(line)
              setLine('')
            }}
          >
            <input aria-label="Add a to do" placeholder="Read chapter 4 #academic thu 45m" value={line} onChange={(e) => setLine(e.target.value)} />
            <button type="submit" className="pt-btn">
              Add
            </button>
          </form>
        </header>
        <ul>
          {rest.map((t) => (
            <li key={t.id} data-done={t.done || undefined}>
              <button type="button" role="checkbox" aria-checked={t.done} aria-label={t.text} className="pt-check" onClick={() => d.toggleTodo(t.id)}>
                {t.done && <Icon name="close" size={14} />}
              </button>
              <span className="pt-todo-text">{t.text}</span>
              <span className="pt-todo-ws" data-ws={t.ws}>{t.wsName}</span>
              <span className="pt-todo-len">{t.length}</span>
              <span className="pt-todo-when" data-stale={t.when.startsWith('Stale') || undefined}>
                {t.when}
              </span>
              {t.done ? (
                <span />
              ) : (
                <button type="button" className="pt-btn" aria-label={`Start focus on ${t.text}`} onClick={() => d.startTodo(t.id)}>
                  Start
                </button>
              )}
            </li>
          ))}
          {rest.length === 0 && <li className="pt-none">Nothing open here.</li>}
        </ul>
        {urgent.length > 0 && tokens}
      </section>
    </div>
  )
}

function TodoButtons({ d, t }: { d: Demo; t: Todo }) {
  return (
    <>
      <button type="button" className="pt-btn" aria-label={`Start focus on ${t.text}`} onClick={() => d.startTodo(t.id)}>
        Start
      </button>
      <button type="button" className="pt-btn" aria-label={`Done: ${t.text}`} onClick={() => d.toggleTodo(t.id)}>
        Done
      </button>
    </>
  )
}

export function NotesPage({ d }: { d: Demo }) {
  const { view: v, state: s } = d
  const n = v.note
  const p = v.notePanels
  const tabs = v.notes.filter((x) => x.folder === n.folder)
  const src = useMemo(() => source(n), [n])

  const rich = (text: string): ReactNode =>
    splitLinks(text).map((x, i) => {
      if (!x.link) return x.text
      const id = pageOf(v.notes, x.text)
      return id ? (
        <button key={i} type="button" className="pt-link" onClick={() => d.selectNote(id)}>
          {x.text}
        </button>
      ) : (
        <span key={i} className="pt-missing" title="No page yet">
          {x.text}
        </span>
      )
    })

  return (
    <div className="pt-notes">
      <article className="pt-window">
        <header className="pt-window-bar">
          <div role="group" aria-label={`Pages in ${n.folder}`}>
            {tabs.map((t) => (
              <button key={t.id} type="button" aria-pressed={t.id === n.id} onClick={() => d.selectNote(t.id)}>
                {t.title}
              </button>
            ))}
          </div>
          <span>Edited {n.edited}</span>
        </header>
        {s.noteMode === 'edit' ? (
          <ol className="pt-source" aria-label={`${n.title}, markdown source`}>
            {src.map((l, i) => (
              <li key={i} data-kind={l.startsWith('#') ? 'h' : undefined}>
                <code>{l || ' '}</code>
              </li>
            ))}
          </ol>
        ) : (
          <div className="pt-page">
            <h1>{n.title}</h1>
            {n.blocks.map((b, i) =>
              b.kind === 'h' ? (
                <h2 key={i}>{b.text}</h2>
              ) : b.kind === 'check' ? (
                <p key={i} className="pt-page-check" data-done={b.done || undefined}>
                  <span role="img" aria-label={b.done ? 'Done' : 'Open'}>
                    {b.done && <Icon name="close" size={12} />}
                  </span>
                  {b.text}
                </p>
              ) : (
                <p key={i}>{rich(b.text)}</p>
              ),
            )}
          </div>
        )}
        <footer className="pt-window-foot">
          {p.stats.words} words{p.stats.open + p.stats.done > 0 && `, ${p.stats.done} of ${p.stats.open + p.stats.done} checked`}
        </footer>
      </article>

      <aside className="pt-notes-side">
        <section>
          <h2>Links</h2>
          <ul className="pt-lines">
            {p.links.map((l) => (
              <li key={l.url}>
                <button type="button" onClick={() => d.doAct('Opened', l.label)}>
                  <span>{l.label}</span>
                  <i aria-hidden />
                  <span>{l.site}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Linked from</h2>
          {p.backlinks.length ? (
            <ul className="pt-lines">
              {p.backlinks.map((t) => (
                <li key={t}>
                  <button type="button" onClick={() => d.selectNote(pageOf(v.notes, t) ?? n.id)}>
                    <span>{t}</span>
                    <i aria-hidden />
                    <span>{v.notes.find((x) => x.title === t)?.folder}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="pt-quiet">No page links here yet.</p>
          )}
        </section>
        <section>
          <h2>All pages</h2>
          <ul className="pt-lines">
            {p.recent.map((r) => (
              <li key={r.id}>
                <button type="button" aria-current={r.id === n.id || undefined} onClick={() => d.selectNote(r.id)}>
                  <span>{r.title}</span>
                  <i aria-hidden />
                  <span>{r.edited}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Saved versions</h2>
          <dl className="pt-reads pt-reads-sm">
            {p.history.map((h) => (
              <div key={h.time} className="pt-read">
                <dt>{h.note}</dt>
                <dd>
                  <span className="pt-read-v">{h.time}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </aside>
    </div>
  )
}

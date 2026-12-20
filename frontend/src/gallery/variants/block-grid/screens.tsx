// Block grid: each screen's working cells on the five-column grid. The black tile (tile.tsx) takes the
// `tile` area of every screen; the rest is placed by grid areas named in block-grid.css.

import type { CSSProperties } from 'react'
import {
  ACCOUNTS,
  ATTEMPTS,
  BACKLINKS,
  EVENTS,
  FREE,
  NOTES,
  NOW,
  PATTERNS,
  RUNS,
  STATS,
  WEEK,
  WEEK_DAYS,
  hourLabel12,
  type SampleEvent,
} from '../../sample'
import type { Demo } from '../../useDemo'
import { dayPct, deadlines, durationLabel, groupBy, weakestFirst } from './helpers'
import { AddTodo, Check, TodoRow } from './parts'

const area = (a: string): CSSProperties => ({ gridArea: a })

/** Events as a list by day: shown instead of the week grid and the day track on narrow screens. */
function Agenda({ events, days }: { events: SampleEvent[]; days: string[] }) {
  const byDay = days.map((name, i) => ({ name, list: events.filter((e) => e.day === i).sort((a, b) => a.start - b.start) })).filter((g) => g.list.length)
  if (!byDay.length) return <p className="bk-agenda bk-mut">Nothing on the calendar for this week yet.</p>
  return (
    <div className="bk-agenda">
      {byDay.map((g) => (
        <div key={g.name}>
          {days.length > 1 && <h3>{g.name}</h3>}
          <ul>
            {g.list.map((e) => (
              <li key={`${e.title}-${e.start}`}>
                <span>{hourLabel12(e.start)}</span>
                <span>
                  {e.title}
                  {e.kind === 'deadline' && (
                    <>
                      {' '}
                      <span className="bk-chip">Due</span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

export function ScreenCells({ d }: { d: Demo }) {
  switch (d.state.screen) {
    case 'map':
      return <MapCells d={d} />
    case 'today':
      return <TodayCells d={d} />
    case 'workspaces':
      return <WorkspaceCells d={d} />
    case 'notes':
      return <NotesCells d={d} />
    case 'inbox':
      return <InboxCells d={d} />
    case 'calendar':
      return <CalendarCells d={d} />
    case 'prep':
      return <PrepCells d={d} />
    case 'models':
      return <ModelsCells d={d} />
  }
}

function Head({ title, aside }: { title: string; aside?: string }) {
  return (
    <div className="bk-cellhead">
      <h2 className="bk-h">{title}</h2>
      {aside && <span className="bk-mut bk-small">{aside}</span>}
    </div>
  )
}

// ---- Map

function MapCells({ d }: { d: Demo }) {
  const { done, total } = d.view.doneCount
  const open = d.view.todos.filter((t) => !t.done)
  const nums = [
    { value: `${STATS.freeHours.toFixed(1)} h`, label: 'Free time', go: () => d.go('today') },
    { value: `${done}/${total}`, label: 'Done', go: () => d.go('today') },
    {
      value: String(STATS.repliesWaiting),
      label: 'Replies waiting',
      go: () => {
        d.setMailFilter('reply')
        d.go('inbox')
      },
    },
    { value: STATS.tokensToday, label: 'Tokens today', go: () => d.go('models') },
  ]
  return (
    <>
      <section className="bk-cell" style={area('todo')} aria-label="To do">
        <Head title="To do" aside={`${done} of ${total} done`} />
        <AddTodo d={d} />
        <ul style={{ marginTop: 10 }}>
          {open.map((t) => (
            <TodoRow key={t.id} t={t} d={d} />
          ))}
        </ul>
      </section>
      <section className="bk-cell bk-nums" aria-label="Today's numbers">
        {nums.map((n) => (
          <button key={n.label} type="button" className="bk-num" onClick={n.go}>
            <b>{n.value}</b>
            <span className="bk-mut">{n.label}</span>
          </button>
        ))}
      </section>
    </>
  )
}

// ---- Today

function TodayCells({ d }: { d: Demo }) {
  const today = [...EVENTS, ...d.state.addedEvents.filter((e) => e.day === 0)]
  const labels = [8, 10, 12, 14, 16, 18, 20, 22]
  return (
    <>
      <section className="bk-cell" style={area('day')} aria-label="The day">
        <Head title={NOW.dateLong} aside="8 AM to 10 PM" />
        <div className="bk-track">
          {FREE.map((f) => (
            <div key={f.start} className="bk-free" style={{ left: `${dayPct(f.start)}%`, width: `${dayPct(f.end) - dayPct(f.start)}%` }}>
              Free {durationLabel(f.end - f.start)}
            </div>
          ))}
          {today.map((e) => (
            <div
              key={`${e.title}-${e.start}`}
              className={`bk-ev${e.end <= NOW.hour ? ' past' : ''}`}
              style={{ left: `${dayPct(e.start)}%`, width: `${dayPct(e.end) - dayPct(e.start)}%` }}
              title={`${e.title}, ${hourLabel12(e.start)} to ${hourLabel12(e.end)}`}
            >
              {e.title}
              <br />
              {hourLabel12(e.start)}
            </div>
          ))}
          <div className="bk-nowline" style={{ left: `${dayPct(NOW.hour)}%` }}>
            <span className="bk-chip">Now {NOW.time}</span>
          </div>
        </div>
        <div className="bk-hours" aria-hidden="true">
          {labels.map((h) => (
            <span key={h} style={{ left: `${dayPct(h)}%` }}>
              {hourLabel12(h, true)}
            </span>
          ))}
        </div>
        <Agenda events={today} days={['Today']} />
      </section>
      <section className="bk-cell" style={area('todo')} aria-label="To do">
        <Head title="To do" aside="Urgent first" />
        <AddTodo d={d} />
        <ul style={{ marginTop: 10 }}>
          {d.view.todos.map((t) => (
            <TodoRow key={t.id} t={t} d={d} />
          ))}
        </ul>
      </section>
      <section className="bk-cell" style={area('dl')} aria-label="Deadlines this week">
        <Head title="Deadlines this week" />
        <ul>
          {deadlines(WEEK).map((e) => (
            <li key={e.title} className="bk-row" style={{ alignItems: 'baseline', flexDirection: 'column', gap: 0 }}>
              <span style={{ fontWeight: 500 }}>{e.title}</span>
              <span className="bk-mut bk-small">
                {WEEK_DAYS[e.day]}, {hourLabel12(e.start)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

// ---- Workspaces

function WorkspaceCells({ d }: { d: Demo }) {
  const ws = d.view.workspace
  return (
    <>
      <section className="bk-cell bk-wshead" aria-label={`${ws.name} workspace`}>
        <div>
          <h2 className="bk-display" style={{ fontSize: 40 }}>
            {ws.name}
          </h2>
          <p className="bk-mut">
            {ws.sub}. {ws.live} of {ws.windows.length} windows live.
          </p>
        </div>
        <div className="bk-actions">
          <button type="button" className="bk-btn bk-primary" onClick={d.openAll}>
            Open all
          </button>
          <button type="button" className="bk-btn" onClick={d.park}>
            Park
          </button>
          <button type="button" className="bk-btn" onClick={d.fileHere}>
            File front window here
          </button>
        </div>
      </section>
      <section className="bk-cell" style={area('wins')} aria-label="Windows">
        <Head title="Windows" aside="Asleep frees its memory" />
        <ul>
          {ws.windows.map((w) => (
            <li key={w.index} className="bk-row">
              <span className="bk-grow">
                <span style={{ fontWeight: 500 }}>{w.title}</span> <span className="bk-mut">{w.app}</span>
              </span>
              <span className="bk-small">{w.memGb.toFixed(2)} GB</span>
              <button
                type="button"
                className={`bk-btn bk-mode${w.mode === 'live' ? ' live' : ''}`}
                aria-label={`${w.title} is ${w.mode === 'live' ? 'live' : 'asleep'}. Switch`}
                onClick={() => d.flipWindow(ws.id, w.index)}
              >
                <i aria-hidden="true" />
                {w.mode === 'live' ? 'Live' : 'Asleep'}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="bk-cell" style={area('wtodo')} aria-label={`To do in ${ws.name}`}>
        <Head title="To do here" />
        {ws.todos.length ? (
          <ul>
            {ws.todos.map((t) => (
              <TodoRow key={t.id} t={t} d={d} showWs={false} />
            ))}
          </ul>
        ) : (
          <p className="bk-mut">Nothing to do here.</p>
        )}
      </section>
    </>
  )
}

// ---- Notes

function NotesCells({ d }: { d: Demo }) {
  const note = d.view.note
  const links = BACKLINKS.filter((b) => b !== note.title)
  return (
    <>
      <nav className="bk-cell" style={area('tree')} aria-label="Notes">
        {groupBy(NOTES, (n) => n.folder).map((g) => (
          <div key={g.key}>
            <h3 className="bk-mut bk-small bk-folder">{g.key}</h3>
            <ul>
              {g.items.map((n) => (
                <li key={n.id}>
                  <button type="button" className="bk-row bk-pick" aria-current={n.id === note.id} onClick={() => d.selectNote(n.id)}>
                    <span className="bk-grow">{n.title}</span>
                    <span className="bk-mut bk-small">{n.edited}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <h3 className="bk-mut bk-small bk-folder" style={{ marginTop: 22 }}>
          Backlinks
        </h3>
        <ul>
          {links.map((b) => {
            const target = NOTES.find((n) => n.title === b)
            return (
              <li key={b}>
                <button type="button" className="bk-row" onClick={() => target && d.selectNote(target.id)}>
                  <span className="bk-grow">{b}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
      <article className="bk-cell bk-paper" style={{ ...area('note'), padding: '24px 32px' }}>
        <div className="bk-note">
          <h2 className="bk-display" style={{ fontSize: 30 }}>
            {note.title}
          </h2>
          <p className="bk-mut bk-small" style={{ marginBottom: 18 }}>
            {note.folder}, edited {note.edited}
          </p>
          {note.blocks.map((b, i) =>
            b.kind === 'h' ? (
              <h3 key={i}>{b.text}</h3>
            ) : b.kind === 'p' ? (
              <p key={i}>{b.text}</p>
            ) : (
              <div key={i} className={`bk-check${b.done ? ' done' : ''}`}>
                <span className={`bk-box${b.done ? ' on' : ''}`} role="img" aria-label={b.done ? 'Done' : 'Open'}>
                  {b.done && <Check />}
                </span>
                <span>{b.text}</span>
              </div>
            ),
          )}
        </div>
      </article>
    </>
  )
}

// ---- Inbox

function InboxCells({ d }: { d: Demo }) {
  const m = d.view.mail
  const filters = [
    { id: 'reply', label: 'Needs reply' },
    { id: 'fyi', label: 'FYI' },
    { id: 'all', label: 'All' },
  ] as const
  return (
    <>
      <section className="bk-cell" style={area('list')} aria-label="Mail">
        <div className="bk-seg" role="group" aria-label="Show" style={{ marginBottom: 12 }}>
          {filters.map((f) => (
            <button key={f.id} type="button" aria-pressed={d.state.mailFilter === f.id} onClick={() => d.setMailFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        <ul>
          {d.view.mails.map((x) => (
            <li key={x.id}>
              <button type="button" className="bk-row bk-mail bk-pick" aria-current={x.id === m.id} onClick={() => d.selectMail(x.id)}>
                <span className="bk-ws-top">
                  <span style={{ fontWeight: 500 }}>{x.from}</span>
                  <span className="bk-mut bk-small">{x.age}</span>
                </span>
                <span>{x.subject}</span>
                {x.needsReply && <span className="bk-chip">Needs reply</span>}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <article className="bk-cell bk-paper" style={{ ...area('read'), padding: '24px 32px' }} aria-label="Message">
        <p className="bk-mut">
          {m.from}, {m.age} ago
        </p>
        <h2 className="bk-display" style={{ fontSize: 30, margin: '6px 0 18px' }}>
          {m.subject}
        </h2>
        {m.body.map((p, i) => (
          <p key={i} style={{ marginBottom: 12, lineHeight: 1.7, maxWidth: '62ch' }}>
            {p}
          </p>
        ))}
      </article>
    </>
  )
}

// ---- Calendar

function CalendarCells({ d }: { d: Demo }) {
  const wk = d.view.week
  const off = d.state.weekOffset
  const days = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(2026, 11, 14 + 7 * off + i)
    return `${dt.toLocaleString('en-US', { weekday: 'short' })} ${dt.getDate()}`
  })
  const added = new Set(d.state.addedEvents)
  const span = (s: number, e: number): CSSProperties => ({ top: `${dayPct(s)}%`, height: `${dayPct(e) - dayPct(s)}%` })
  return (
    <section className="bk-cell bk-week" aria-label="Week">
      <div className="bk-cellhead" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <h2 className="bk-h">
          {wk.label} <span className="bk-mut" style={{ fontFamily: 'var(--text)', fontWeight: 400, fontSize: 13 }}>{wk.range}</span>
        </h2>
        <div className="bk-seg" role="group" aria-label="Week">
          <button type="button" onClick={d.prevWeek}>
            Previous
          </button>
          <button type="button" aria-pressed={off === 0} onClick={() => d.thisWeek(off)}>
            This week
          </button>
          <button type="button" onClick={d.nextWeek}>
            Next
          </button>
        </div>
      </div>
      <div className="bk-weekgrid">
        <div aria-hidden="true" />
        {days.map((name, i) => (
          <div key={name} className={`bk-dayhead${off === 0 && i === 0 ? ' is-today' : ''}`}>
            {name}
          </div>
        ))}
        <div className="bk-gutter" aria-hidden="true">
          {[10, 12, 14, 16, 18, 20].map((h) => (
            <span key={h} style={{ top: `${dayPct(h)}%` }}>
              {hourLabel12(h, true)}
            </span>
          ))}
        </div>
        {days.map((name, i) => (
          <div key={name} className={`bk-daycol${off === 0 && i === 0 ? ' is-today' : ''}`}>
            {wk.sample && i === 0 && FREE.map((f) => <div key={f.start} className="bk-cfree" style={span(f.start, f.end)} aria-hidden="true" />)}
            {wk.events
              .filter((e) => e.day === i)
              .map((e) => (
                <div
                  key={`${e.title}-${e.start}`}
                  className={`bk-cev${e.kind === 'deadline' ? ' deadline' : ''}${added.has(e) ? ' added' : ''}`}
                  style={span(e.start, e.end)}
                >
                  {e.kind === 'deadline' ? 'Due: ' : ''}
                  {e.title}
                  <br />
                  {hourLabel12(e.start)}
                </div>
              ))}
            {wk.sample && i === 0 && <div className="bk-cnow" style={{ top: `${dayPct(NOW.hour)}%` }} aria-label={`Now, ${NOW.time}`} />}
          </div>
        ))}
        {!wk.sample && <p className="bk-empty">Nothing on the calendar for this week yet.</p>}
      </div>
      <Agenda events={wk.events} days={days} />
    </section>
  )
}

// ---- Prep

function PrepCells({ d }: { d: Demo }) {
  const reviews = d.view.reviews
  const first = reviews.find((r) => !r.reviewed)
  return (
    <>
      <section className="bk-cell" style={area('queue')} aria-label="Review queue">
        <Head title="Review queue" aside={`${reviews.filter((r) => !r.reviewed).length} to review`} />
        <ul>
          {reviews.map((r) => {
            const due = r.due === 'Today' || r.due.includes('late')
            return (
              <li key={r.problem} className="bk-row">
                <span className="bk-grow">
                  <span style={{ fontWeight: 500 }}>{r.problem}</span>{' '}
                  <span className="bk-mut bk-small">
                    {r.pattern}, step {r.step}
                  </span>
                </span>
                {due && !r.reviewed ? <span className="bk-chip">{r.due}</span> : <span className="bk-small">{r.due}</span>}
                {r.reviewed ? (
                  <span className="bk-mut bk-small" style={{ width: 92, textAlign: 'center' }}>
                    Reviewed
                  </span>
                ) : (
                  <button type="button" className={`bk-btn${r === first ? ' bk-primary' : ''}`} style={{ width: 92 }} onClick={() => d.review(r.problem)}>
                    Review
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </section>
      <section className="bk-cell" style={area('att')} aria-label="Recent attempts">
        <Head title="Recent attempts" />
        <ul>
          {ATTEMPTS.map((a, i) => (
            <li key={i} className="bk-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 0 }}>
              <span style={{ fontWeight: 500 }}>{a.problem}</span>
              <span className="bk-mut bk-small">
                {a.day}, {a.result === 'Accepted' ? 'Accepted' : 'Wrong answer'}, {a.tries} {a.tries === 1 ? 'try' : 'tries'}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="bk-cell" style={area('cov')} aria-label="Pattern coverage">
        <Head title="Pattern coverage" aside="Weakest first, one square per problem" />
        <div className="bk-cov">
          {weakestFirst(PATTERNS).map((p) => (
            <div key={p.name} className="bk-pat">
              <span className="bk-small">{p.name}</span>
              <span className="bk-dots" aria-hidden="true">
                {Array.from({ length: p.total }, (_, i) => (
                  <i key={i} className={i < p.solved ? 'on' : ''} />
                ))}
              </span>
              <span className="bk-small" style={{ textAlign: 'right' }}>
                {p.solved}/{p.total}
              </span>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}

// ---- Models

function ModelsCells({ d }: { d: Demo }) {
  return (
    <>
      {ACCOUNTS.map((a, i) => (
        <section key={a.name} className="bk-cell" style={area(`acc${i + 1}`)} aria-label={a.name}>
          <h2 className="bk-h">{a.name}</h2>
          <p className="bk-mut bk-small">{a.via}</p>
          <p style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            {a.connected ? (
              <>
                <span className="bk-box on" aria-hidden="true">
                  <Check />
                </span>
                Connected
              </>
            ) : (
              <span className="bk-chip">Not connected</span>
            )}
          </p>
          <p className="bk-mut bk-small" style={{ marginTop: 4 }}>
            {a.note}
          </p>
        </section>
      ))}
      <section className="bk-cell" style={area('jobs')} aria-label="Model per job">
        <Head title="Model per job" aside="Click a model to change it" />
        <ul>
          {d.view.jobs.map((j) => (
            <li key={j.job} className="bk-row">
              <span className="bk-grow">{j.job}</span>
              <button type="button" className="bk-btn" style={{ minWidth: 132 }} onClick={() => d.cycleModel(j.job)} aria-label={`${j.job}: ${j.model}. Change`}>
                {j.model}
              </button>
              <span className="bk-mut bk-small" style={{ width: 120 }}>
                then {j.fallback}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="bk-cell" style={area('runs')} aria-label="Run log">
        <Head title="Run log" />
        <ul>
          {RUNS.map((r) => (
            <li key={r.time} className="bk-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 0 }}>
              <span>
                {r.job} <span className="bk-mut">{r.tokens}</span>
              </span>
              <span className="bk-mut bk-small">
                {r.time}, {r.via}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

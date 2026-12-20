// Topographic: the calm screens. Clean panels over the dimmed landscape; Today, Calendar and Prep keep a
// landform chart each (the day's profile, the week's ridgelines, pattern peaks).

import { useState, type FormEvent, type ReactNode } from 'react'
import {
  ACCOUNTS,
  ATTEMPTS,
  BACKLINKS,
  EVENTS,
  FREE,
  NOTES,
  NOW,
  PATTERNS,
  PREP_HOURS,
  RUNS,
  STATS,
  TOKENS_14D,
  TOKENS_TODAY_K,
  WEEK,
  WEEK_DAYS,
  hourLabel12,
  type WorkspaceId,
} from '../../sample'
import type { Demo } from '../../useDemo'
import { DayProfile, PatternPeaks, TokenRidge, WeekRidges } from './charts'
import { Section, TodoRow, Urgent } from './parts'

function inLabel(hours: number): string {
  const m = Math.round(hours * 60)
  const h = Math.floor(m / 60)
  return h ? `${h} h ${m % 60} min` : `${m} min`
}

function PageHead({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return (
    <header className="tp-page-head">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {children && <div className="tp-page-tools">{children}</div>}
    </header>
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
    <form className="tp-add" onSubmit={submit}>
      <label className="tp-sr" htmlFor="tp-add-todo">
        Add a to do
      </label>
      <input id="tp-add-todo" className="tp-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Title #research fri 90m !" />
      <button type="submit" className="tp-btn">
        Add
      </button>
    </form>
  )
}

export function TodayScreen({ d }: { d: Demo }) {
  const next = EVENTS.find((e) => e.start > NOW.hour)
  const urgent = d.view.todos.filter((t) => t.urgent && !t.done).length
  const deadlines = WEEK.filter((e) => e.kind === 'deadline')
  const dc = d.view.doneCount
  return (
    <div className="tp-screen tp-page">
      <PageHead title={NOW.dateLong} sub={`${NOW.weekLabel}. ${STATS.freeHours.toFixed(1)} h free today, ${urgent} urgent to dos.`} />
      <Section title="The day" aside="Busy hours rise; free time is the valley.">
        <DayProfile events={EVENTS} free={FREE} now={NOW.hour} />
      </Section>
      <div className="tp-grid tp-grid-today">
        <Section title="To do" aside={`${dc.done} of ${dc.total} done`}>
          <ul className="tp-todos">
            {d.view.todos.map((t) => (
              <TodoRow key={t.id} t={t} onToggle={d.toggleTodo} />
            ))}
          </ul>
          <AddTodo d={d} />
          <p className="tp-help">Add #workspace, a day, a length and ! for urgent.</p>
        </Section>
        <Section title="Next event">
          {next ? (
            <div className="tp-next">
              <p className="tp-big tp-mono">{hourLabel12(next.start)}</p>
              <p className="tp-next-title">{next.title}</p>
              <p className="tp-ink3">
                In {inLabel(next.start - NOW.hour)}, until {hourLabel12(next.end)}
              </p>
            </div>
          ) : (
            <p className="tp-ink3">Nothing else today.</p>
          )}
          <div className="tp-free">
            <p className="tp-ink3">Free time left today</p>
            <p className="tp-mono">{inLabel(FREE.filter((f) => f.end > NOW.hour).reduce((s, f) => s + f.end - Math.max(f.start, NOW.hour), 0))}</p>
          </div>
        </Section>
        <Section title="Deadlines this week">
          <ul className="tp-list">
            {deadlines.map((e) => (
              <li key={e.title} className="tp-line">
                <span>
                  {e.title} {e.day <= 1 && <Urgent />}
                </span>
                <span className="tp-mono tp-ink3">
                  {WEEK_DAYS[e.day].slice(0, 3)} {hourLabel12(e.start)}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  )
}

function weekDays(offset: number): string[] {
  if (offset === 0) return WEEK_DAYS
  return WEEK_DAYS.map((label, i) => {
    const dt = new Date(2026, 11, 14 + 7 * offset + i)
    return `${label.slice(0, 3)} ${dt.getDate()}`
  })
}

export function CalendarScreen({ d }: { d: Demo }) {
  const wk = d.view.week
  const off = d.state.weekOffset
  const submit = (e: FormEvent) => {
    e.preventDefault()
    d.addEvent()
  }
  return (
    <div className="tp-screen tp-page">
      <PageHead title={wk.label} sub={wk.range}>
        <div className="tp-seg" role="group" aria-label="Week">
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
      </PageHead>
      <Section title="The week" aside={wk.sample ? 'Events rise as plateaus; deadlines are sharp peaks.' : 'Nothing scheduled in this week.'}>
        <WeekRidges days={weekDays(off)} events={wk.events} nowDay={wk.sample ? 0 : null} now={NOW.hour} />
      </Section>
      <Section title="Add an event">
        <form className="tp-add" onSubmit={submit}>
          <label className="tp-sr" htmlFor="tp-add-event">
            Event in plain words
          </label>
          <input
            id="tp-add-event"
            className="tp-input"
            value={d.state.eventText}
            onChange={(e) => d.setEventText(e.target.value)}
            placeholder="Lunch with lab Friday 12:30"
          />
          <button type="submit" className="tp-btn">
            Add to calendar
          </button>
        </form>
        <p className="tp-help">Write it as you would say it, with a day and a time.</p>
      </Section>
    </div>
  )
}

export function PrepScreen({ d }: { d: Demo }) {
  const share = PREP_HOURS.done / PREP_HOURS.target
  return (
    <div className="tp-screen tp-page">
      <PageHead title="Prep" sub={`NeetCode 150 with spaced review. Next mock ${PREP_HOURS.nextMock}.`} />
      <Section title="Pattern coverage" aside="Peak height is the share solved. Dashed peaks are under a third.">
        <PatternPeaks patterns={PATTERNS} />
      </Section>
      <div className="tp-grid tp-grid-3">
        <Section title="Review queue">
          <ul className="tp-list">
            {d.view.reviews.map((r) => (
              <li key={r.problem} className="tp-line">
                <span>
                  {r.problem}
                  <span className="tp-ink3 tp-block">
                    {r.pattern}, step {r.step}, {r.due}
                  </span>
                </span>
                <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" disabled={r.reviewed} onClick={() => d.review(r.problem)}>
                  {r.reviewed ? 'Reviewed' : 'Review'}
                </button>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Hours this week">
          <p className="tp-big tp-mono">
            {PREP_HOURS.done} <span className="tp-ink3 tp-of">of {PREP_HOURS.target} h</span>
          </p>
          <div
            className="tp-meter"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={PREP_HOURS.target}
            aria-valuenow={PREP_HOURS.done}
            aria-label="Prep hours this week"
          >
            <span style={{ width: `${share * 100}%` }} />
          </div>
          <p className="tp-ink3 tp-gap">Next mock {PREP_HOURS.nextMock}</p>
        </Section>
        <Section title="Recent attempts">
          <ul className="tp-list">
            {ATTEMPTS.map((a) => (
              <li key={a.problem + a.day} className="tp-line">
                <span>
                  {a.problem}
                  <span className="tp-ink3 tp-block">
                    {a.result}, {a.tries} {a.tries === 1 ? 'try' : 'tries'}
                  </span>
                </span>
                <span className="tp-mono tp-ink3">{a.day}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  )
}

export function InboxScreen({ d }: { d: Demo }) {
  const m = d.view.mail
  const f = d.state.mailFilter
  const waiting = d.view.mails.filter((x) => x.needsReply).length
  const filters: [typeof f, string][] = [
    ['reply', 'Needs reply'],
    ['fyi', 'FYI'],
    ['all', 'All'],
  ]
  return (
    <div className="tp-screen tp-page">
      <PageHead title="Inbox" sub={`${STATS.repliesWaiting} threads need a reply. Drafts are saved to Gmail and never sent.`}>
        <div className="tp-seg" role="group" aria-label="Filter">
          {filters.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={f === id} onClick={() => d.setMailFilter(id)}>
              {label}
            </button>
          ))}
        </div>
      </PageHead>
      <div className="tp-grid tp-grid-mail">
        <section className="tp-panel tp-mail-list" aria-label="Threads">
          <ul className="tp-list">
            {d.view.mails.map((x) => (
              <li key={x.id}>
                <button type="button" className="tp-row-btn" aria-current={x.id === m.id} onClick={() => d.selectMail(x.id)}>
                  <span className="tp-row-main">
                    {x.from}
                    {x.needsReply && <span className="tp-ink3"> Needs reply</span>}
                  </span>
                  <span className="tp-row-sub">{x.subject}</span>
                  <span className="tp-mono tp-row-end">{x.age}</span>
                </button>
              </li>
            ))}
          </ul>
          {waiting === 0 && f === 'reply' && <p className="tp-ink3">Nothing needs a reply.</p>}
        </section>
        <article className="tp-panel tp-reader" aria-label="Message">
          <p className="tp-ink3">
            {m.from}, {m.age} ago
          </p>
          <h2 className="tp-reader-subject">{m.subject}</h2>
          {m.body.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <form
            className="tp-reply"
            onSubmit={(e) => {
              e.preventDefault()
              d.saveDraft()
            }}
          >
            <label htmlFor="tp-reply">Reply</label>
            <textarea id="tp-reply" className="tp-input" rows={4} value={m.draft} onChange={(e) => d.setDraft(m.id, e.target.value)} />
            <div className="tp-reply-row">
              <button type="submit" className="tp-btn">
                Save draft
              </button>
              <span className="tp-ink3" role="status">
                {m.saved ? 'Saved to Gmail as a draft. Not sent.' : 'Saves to Gmail as a draft. Nothing is sent.'}
              </span>
            </div>
          </form>
        </article>
      </div>
    </div>
  )
}

const FOLDER_WS: Record<string, WorkspaceId | null> = {
  'This week': null,
  Research: 'research',
  Internships: 'internships',
  Academic: 'academic',
  RealTorch: 'realtorch',
}

export function NotesScreen({ d }: { d: Demo }) {
  const note = d.view.note
  const folders = [...new Set(NOTES.map((n) => n.folder))]
  const ws = FOLDER_WS[note.folder]
  const linked = d.view.todos
    .filter((t) => (ws ? t.ws === ws : t.urgent || ['Today', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].includes(t.when)))
    .slice(0, 5)
  return (
    <div className="tp-screen tp-page">
      <PageHead title="Notes" sub={`${note.title}, edited ${note.edited}. Kept in sync with the Obsidian vault.`} />
      <div className="tp-grid tp-grid-notes">
        <nav className="tp-panel tp-tree" aria-label="Notes">
          {folders.map((folder) => (
            <div key={folder} className="tp-tree-group">
              <h2>{folder}</h2>
              <ul>
                {NOTES.filter((n) => n.folder === folder).map((n) => (
                  <li key={n.id}>
                    <button type="button" aria-current={n.id === note.id} onClick={() => d.selectNote(n.id)}>
                      {n.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <article className="tp-panel tp-note" aria-label={note.title}>
          <h2 className="tp-note-title">{note.title}</h2>
          {note.blocks.map((b, i) =>
            b.kind === 'h' ? (
              <h3 key={i}>{b.text}</h3>
            ) : b.kind === 'p' ? (
              <p key={i}>{b.text}</p>
            ) : (
              <p key={i} className={`tp-note-check${b.done ? ' is-done' : ''}`}>
                <span className="tp-box" aria-hidden="true" />
                <span>
                  {b.text}
                  <span className="tp-sr">{b.done ? ', done' : ', open'}</span>
                </span>
              </p>
            ),
          )}
        </article>
        <aside className="tp-side">
          <Section title="Backlinks" aside={`${BACKLINKS.length} pages`}>
            <ul className="tp-list">
              {BACKLINKS.map((b) => {
                const target = NOTES.find((n) => n.title === b)
                return (
                  <li key={b}>
                    <button type="button" className="tp-link" onClick={() => target && d.selectNote(target.id)}>
                      {b}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Section>
          <Section title="Linked to dos">
            <ul className="tp-todos">
              {linked.map((t) => (
                <TodoRow key={t.id} t={t} onToggle={d.toggleTodo} showWs={false} />
              ))}
            </ul>
          </Section>
        </aside>
      </div>
    </div>
  )
}

export function ModelsScreen({ d }: { d: Demo }) {
  const cap = d.state.capK
  return (
    <div className="tp-screen tp-page">
      <PageHead title="Models" sub={`Code first, models last. ${TOKENS_TODAY_K}K tokens today of a ${cap}K cap.`} />
      <div className="tp-grid tp-grid-3">
        {ACCOUNTS.map((a) => (
          <section key={a.name} className="tp-panel tp-account" aria-label={a.name}>
            <p className="tp-mono tp-ink3">{a.via}</p>
            <h2>{a.name}</h2>
            <p className={`tp-conn${a.connected ? ' is-on' : ''}`}>
              <span className="tp-sq" aria-hidden="true" />
              {a.connected ? 'Connected' : 'Not connected'}
            </p>
            <p className="tp-ink3">{a.note}</p>
          </section>
        ))}
      </div>
      <div className="tp-grid tp-grid-models">
        <Section title="Model per job" aside="Click a model to change it.">
          <ul className="tp-list">
            {d.view.jobs.map((j) => (
              <li key={j.job} className="tp-line">
                <span>
                  {j.job}
                  <span className="tp-ink3 tp-block">Then {j.fallback}</span>
                </span>
                <button
                  type="button"
                  className="tp-btn tp-btn-quiet tp-btn-sm"
                  onClick={() => d.cycleModel(j.job)}
                  aria-label={`${j.job}: ${j.model}. Change model`}
                >
                  {j.model}
                </button>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Daily token cap">
          <p className="tp-big tp-mono">{cap}K</p>
          <p className="tp-ink3">{TOKENS_TODAY_K}K used today</p>
          <div className="tp-actions">
            <button type="button" className="tp-btn tp-btn-quiet" onClick={d.capDown} aria-label="Lower the cap by 10K">
              -10K
            </button>
            <button type="button" className="tp-btn tp-btn-quiet" onClick={d.capUp} aria-label="Raise the cap by 10K">
              +10K
            </button>
          </div>
          <p className="tp-ink3 tp-gap">Last 14 days</p>
          <TokenRidge values={TOKENS_14D} capK={cap} />
        </Section>
        <Section title="Run log">
          <ul className="tp-list">
            {RUNS.map((r) => (
              <li key={r.time} className="tp-line">
                <span>
                  {r.job}
                  <span className="tp-ink3 tp-block">
                    {r.time}, {r.via}
                  </span>
                </span>
                <span className="tp-mono tp-ink3">{r.tokens}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  )
}

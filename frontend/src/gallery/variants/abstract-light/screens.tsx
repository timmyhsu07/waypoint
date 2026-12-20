// Abstract, black on white: the eight screens. Each reads top to bottom as one document: a type-led head,
// a lead sentence, then the content, with a narrow aside beside it.

import { useId, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { parseTask } from '../../../tasks/parse'
import { asciiBar, parseEvent, wsName } from '../../demo'
import type { Demo } from '../../useDemo'
import {
  ACCOUNTS,
  ATTEMPTS,
  BACKLINKS,
  DAY_END,
  DAY_START,
  EVENTS,
  FREE,
  MAIL,
  MEM_BUDGET_GB,
  NOTES,
  NOW,
  PATTERNS,
  PREP_HOURS,
  RUNS,
  STATS,
  TOKENS_TODAY_K,
  WEEK,
  WORKSPACES,
  hourLabel12,
} from '../../sample'
import {
  capFirst,
  countWord,
  deadlines,
  durationLabel,
  groupByFolder,
  linkedTodos,
  nextEvent,
  timeRange,
  weekDayLabels,
} from './helpers'

type Todo = Demo['view']['todos'][number]
type Props = { d: Demo }

const STAGGER = [0, 22, 7, 26, 13]
const HOURS = Array.from({ length: DAY_END - DAY_START + 1 }, (_, i) => DAY_START + i)
const BOXES = WORKSPACES.map((w, i) => ({ id: i + 1, name: w.name }))
const NEXT = nextEvent(EVENTS, NOW.hour)
const DAY_SHORT = (day: number) => weekDayLabels(0)[day].split(' ')[0]
const at = (h: number) => ({ '--at': h - DAY_START }) as CSSProperties
const span = (start: number, end: number) => ({ '--at': start - DAY_START, '--len': end - start }) as CSSProperties
const pct = (x: number) => `${Math.round(Math.max(0, Math.min(1, x)) * 1000) / 10}%`

// ---- shared parts

function Head({ word, line, onWord, wordTitle }: { word: string; line: string; onWord?: () => void; wordTitle?: string }) {
  return (
    <h1 className="al-h1">
      {onWord ? (
        <button type="button" className="al-word" onClick={onWord} title={wordTitle}>
          {word}
        </button>
      ) : (
        <span className="al-word">{word}</span>
      )}{' '}
      <span className="al-line">{line}</span>
    </h1>
  )
}

function Page({
  main,
  aside,
  asideLabel,
  asideFirst = false,
  below,
}: {
  main: ReactNode
  aside: ReactNode
  asideLabel: string
  asideFirst?: boolean
  below?: ReactNode
}) {
  return (
    <>
      <div className="al-grid" data-aside-first={asideFirst}>
        <div className="al-main">{main}</div>
        <aside className="al-aside" aria-label={asideLabel}>
          {aside}
        </aside>
      </div>
      {below}
    </>
  )
}

function Section({ title, meta, children, id }: { title: ReactNode; meta?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="al-sec" aria-labelledby={id}>
      <h2 className="al-h2" id={id}>
        <span>{title}</span>
        {meta !== undefined && <span className="al-h2-meta">{meta}</span>}
      </h2>
      {children}
    </section>
  )
}

function Bar({ value }: { value: number }) {
  return (
    <span className="al-bar" aria-hidden="true">
      <span style={{ width: pct(value) }} />
    </span>
  )
}

function TodoList({ d, list }: Props & { list: Todo[] }) {
  if (list.length === 0) return <p className="al-quiet">Nothing to do here.</p>
  return (
    <ul className="al-rows">
      {list.map((t) => (
        <li key={t.id} className="al-todo" data-done={t.done}>
          <button type="button" role="checkbox" aria-checked={t.done} className="al-check" onClick={() => d.toggleTodo(t.id)}>
            <span className="al-box" aria-hidden="true" />
            <span className="al-todo-text">
              {t.text}
            </span>
          </button>
          <span className="al-todo-meta">
            {t.urgent && !t.done && <strong className="al-urgent">Urgent </strong>}
            {t.when}
          </span>
        </li>
      ))}
    </ul>
  )
}

function AddTodo({ d }: Props) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const id = useId()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    const parsed = parseTask(t, BOXES, NOW.iso)
    d.addTodo(t)
    if (parsed.ok) {
      setText('')
      setError(null)
    } else setError(parsed.error)
  }
  return (
    <form className="al-add" onSubmit={submit}>
      <label htmlFor={id} className="al-label">
        Add a to do
      </label>
      <div className="al-add-row">
        <input
          id={id}
          className="al-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Title #research fri 90m !"
          aria-describedby={`${id}-hint`}
          autoComplete="off"
        />
        <button type="submit" className="al-btn">
          Add
        </button>
      </div>
      <p id={`${id}-hint`} className="al-hint">
        {error ?? 'A title, then #workspace, a day, a length, and ! for urgent.'}
      </p>
    </form>
  )
}

// ---- Map

function MapScreen({ d }: Props) {
  const { done, total } = d.view.doneCount
  const urgent = d.view.todos.filter((t) => t.urgent && !t.done).length
  const np = d.view.nowPlaying
  const searchId = useId()
  const figures: { n: string; label: string; go: () => void }[] = [
    { n: `${STATS.freeHours.toFixed(1)} h`, label: 'Free time', go: () => d.go('today') },
    { n: `${done}/${total}`, label: 'Done', go: () => d.go('today') },
    { n: String(STATS.repliesWaiting), label: 'Replies waiting', go: () => d.go('inbox') },
    { n: STATS.tokensToday, label: 'Tokens', go: () => d.go('models') },
  ]
  return (
    <Page
      asideLabel="To do, now playing and search"
      main={
        <>
          <Head word="Today" line="is the fourteenth." onWord={() => d.go('today')} wordTitle="Open Today" />
          <p className="al-lead">
            {STATS.freeHours.toFixed(1)} hours free. {capFirst(countWord(urgent))} {urgent === 1 ? 'to do is' : 'to dos are'} urgent.
            {NEXT && ` Next event: ${NEXT.title} at ${hourLabel12(NEXT.start)}.`}
          </p>
          <ul className="al-figs">
            {figures.map((f) => (
              <li key={f.label}>
                <button type="button" className="al-fig" onClick={f.go}>
                  <span className="al-fig-n">{f.n}</span>
                  <span className="al-fig-l">{f.label}</span>
                </button>
              </li>
            ))}
          </ul>
          <ul className="al-index" aria-label="Workspaces">
            {d.view.workspaces.map((w, i) => (
              <li key={w.id} style={{ '--stagger': `${STAGGER[i]}%` } as CSSProperties}>
                <button type="button" className="al-ws" onClick={() => d.openWorkspace(i)}>
                  <span className="al-ws-name">{w.name}</span>
                  <span className="al-ws-meta">
                    <span className="al-ink2">
                      {w.live} of {w.windows.length} windows live, {w.memGb} GB
                    </span>
                    <span>
                      {w.next === null ? (
                        <span className="al-ink2">Nothing to do</span>
                      ) : (
                        <>
                          {w.urgent ? <strong className="al-urgent">Urgent:</strong> : <span className="al-ink2">Next:</span>} {w.next}
                        </>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      }
      aside={
        <>
          <Section title="To do" meta={`${done} of ${total} done`}>
            <TodoList d={d} list={d.view.todos} />
          </Section>
          <Section title="Now playing">
            <p className="al-np-title">{np.title}</p>
            <p className="al-ink2">
              {np.artist}, {np.album}
            </p>
            <p className="al-np-bar">
              <span className="al-sr">
                {np.pos} of {np.length}
              </span>
              <span aria-hidden="true">
                {np.pos} {asciiBar(np.progress, 20)} {np.length}
              </span>
            </p>
            <div className="al-np-ctl">
              <button type="button" className="al-link" onClick={d.prevTrack} aria-label="Previous track">
                Previous
              </button>
              <button type="button" className="al-link al-np-play" onClick={d.togglePlay} aria-pressed={np.playing}>
                {np.playing ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="al-link" onClick={d.nextTrack} aria-label="Next track">
                Next
              </button>
              <button type="button" className="al-link" onClick={d.openSpotify}>
                Open Spotify
              </button>
            </div>
          </Section>
          <section className="al-sec">
            <label className="al-h2" htmlFor={searchId}>
              <span>Search</span>
              <span className="al-h2-meta">Ctrl or ⌘ K</span>
            </label>
            <input
              id={searchId}
              className="al-input"
              value={d.state.query}
              onChange={(e) => {
                d.setQuery(e.target.value)
                d.openSwitcher()
              }}
              placeholder="Workspaces, windows, to dos, mail"
              autoComplete="off"
            />
          </section>
        </>
      }
    />
  )
}

// ---- Today

function DayTimeline() {
  const items = [
    ...EVENTS.map((e) => ({ key: e.title, kind: 'event' as const, start: e.start, end: e.end, title: e.title, meta: timeRange(e.start, e.end) })),
    ...FREE.map((f) => ({
      key: `free-${f.start}`,
      kind: 'free' as const,
      start: f.start,
      end: f.end,
      title: `Free time, ${durationLabel(f.end - f.start)}`,
      meta: timeRange(f.start, f.end),
    })),
  ].sort((a, b) => a.start - b.start)
  return (
    <div className="al-day" style={{ '--span': DAY_END - DAY_START } as CSSProperties}>
      <div className="al-day-hours" aria-hidden="true">
        {HOURS.map((h) => (
          <span key={h} style={at(h)}>
            {hourLabel12(h, true)}
          </span>
        ))}
      </div>
      <ol className="al-day-items" aria-label="The day, 8 AM to 10 PM">
        {items.map((it) => (
          <li key={it.key} className="al-slot" data-kind={it.kind} data-past={it.end <= NOW.hour} style={span(it.start, it.end)}>
            <span className="al-slot-t">{it.title}</span> <span className="al-slot-m">{it.meta}</span>
          </li>
        ))}
      </ol>
      <div className="al-now" style={at(NOW.hour)}>
        <span>Now, {NOW.time}</span>
      </div>
    </div>
  )
}

function TodayScreen({ d }: Props) {
  const until = NEXT ? durationLabel(NEXT.start - NOW.hour) : ''
  return (
    <Page
      asideLabel="To do and deadlines"
      main={
        <>
          <Head word={NOW.weekday} line={`14 December, ${NOW.time}.`} />
          <p className="al-lead">
            {STATS.freeHours.toFixed(1)} hours free in {countWord(FREE.length)} blocks.
            {NEXT && ` Next event: ${NEXT.title} at ${hourLabel12(NEXT.start)}, in ${until}.`}
          </p>
          <DayTimeline />
        </>
      }
      aside={
        <>
          <Section title="To do" meta="Urgent first">
            <AddTodo d={d} />
            <TodoList d={d} list={d.view.todos} />
          </Section>
          <Section title="Deadlines this week">
            <ul className="al-rows">
              {deadlines(WEEK).map((e) => (
                <li key={e.title} className="al-kv">
                  <span>{e.title}</span>
                  <span className="al-ink2">
                    {DAY_SHORT(e.day)} {hourLabel12(e.start)}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </>
      }
    />
  )
}

// ---- Workspaces

function WorkspacesScreen({ d }: Props) {
  const ws = d.view.workspace
  const liveMem = ws.windows.filter((w) => w.mode === 'live').reduce((a, w) => a + w.memGb, 0)
  return (
    <Page
      asideLabel="To dos in this workspace"
      main={
        <>
          <div className="al-pick" role="group" aria-label="Workspace">
            {d.view.workspaces.map((w, i) => (
              <button key={w.id} type="button" aria-pressed={i === d.state.wsIndex} onClick={() => d.selectWorkspace(i)}>
                {w.name}
              </button>
            ))}
          </div>
          <Head word={ws.name} line={`${ws.sub}.`} />
          <p className="al-lead">
            {ws.live} of {ws.windows.length} windows live. {ws.memGb} GB of the {MEM_BUDGET_GB} GB budget, {liveMem.toFixed(2)} GB in live windows.
          </p>
          <Bar value={ws.memShare} />
          <ul className="al-rows al-wins" aria-label="Windows">
            {ws.windows.map((w) => {
              const live = w.mode === 'live'
              return (
                <li key={w.index} className="al-win" data-live={live}>
                  <span className="al-win-t">{w.title}</span>
                  <span className="al-ink2">{w.app}</span>
                  <span className="al-ink2 al-num">{w.memGb.toFixed(2)} GB</span>
                  <button
                    type="button"
                    className="al-state"
                    onClick={() => d.flipWindow(ws.id, w.index)}
                    aria-label={`${live ? 'Live' : 'Asleep'}: ${w.title}. ${live ? 'Put to sleep' : 'Wake'}`}
                  >
                    <span className="al-dot" aria-hidden="true" />
                    {live ? 'Live' : 'Asleep'}
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="al-hint">Click Live or Asleep to wake a window or put it to sleep.</p>
          <div className="al-actions">
            <button type="button" className="al-btn" onClick={d.openAll}>
              Open all
            </button>
            <button type="button" className="al-link" onClick={d.park}>
              Park
            </button>
            <button type="button" className="al-link" onClick={d.fileHere}>
              File front window here
            </button>
          </div>
        </>
      }
      aside={
        <Section title="To do here" meta={`${ws.todos.filter((t) => !t.done).length} open`}>
          <TodoList d={d} list={ws.todos} />
        </Section>
      }
    />
  )
}

// ---- Notes

function NotesScreen({ d }: Props) {
  const n = d.view.note
  const linked = linkedTodos(n, d.view.todos, wsName)
  const backlinks = BACKLINKS.filter((b) => b !== n.title)
  return (
    <Page
      asideLabel="Pages, backlinks and linked to dos"
      main={
        <article className="al-doc">
          <Head word={n.title} line={`${n.folder}, edited ${n.edited}.`} />
          <div className="al-note">
            {n.blocks.map((b, i) =>
              b.kind === 'h' ? (
                <h2 key={i} className="al-note-h">
                  {b.text}
                </h2>
              ) : b.kind === 'p' ? (
                <p key={i} className="al-prose">
                  {b.text}
                </p>
              ) : (
                <p key={i} className="al-note-check" data-done={b.done}>
                  <span className="al-mark" aria-hidden="true">
                    {b.done ? '[x]' : '[ ]'}
                  </span>
                  <span className="al-sr">{b.done ? 'Done: ' : 'Open: '}</span>
                  <span className="al-note-ct">{b.text}</span>
                </p>
              ),
            )}
          </div>
        </article>
      }
      aside={
        <>
          <nav className="al-sec" aria-label="Pages">
            <h2 className="al-h2">Pages</h2>
            {groupByFolder(NOTES).map((g) => (
              <div key={g.folder} className="al-tree">
                <p className="al-tree-f">{g.folder}</p>
                <ul>
                  {g.notes.map((x) => (
                    <li key={x.id}>
                      <button type="button" aria-current={x.id === n.id ? 'page' : undefined} onClick={() => d.selectNote(x.id)}>
                        {x.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <Section title="Backlinks">
            <ul className="al-plain">
              {backlinks.map((b) => {
                const target = NOTES.find((x) => x.title === b)
                return (
                  <li key={b}>
                    <button type="button" className="al-link" onClick={() => target && d.selectNote(target.id)}>
                      {b}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Section>
          <Section title="Linked to dos">
            <TodoList d={d} list={linked} />
          </Section>
        </>
      }
    />
  )
}

// ---- Inbox

const FILTERS = [
  ['reply', 'Needs reply'],
  ['fyi', 'FYI'],
  ['all', 'All'],
] as const

function InboxScreen({ d }: Props) {
  const m = d.view.mail
  const waiting = MAIL.filter((x) => x.needsReply).length
  const replyId = useId()
  const count = (f: (typeof FILTERS)[number][0]) =>
    MAIL.filter((x) => f === 'all' || (f === 'reply' ? x.needsReply : !x.needsReply)).length
  return (
    <Page
      asideFirst
      asideLabel="Mail"
      main={
        <>
          <Head word="Inbox" line={`${countWord(waiting)} waiting for a reply.`} />
          <article className="al-doc al-mail">
            <p className="al-meta">
              {m.from}, {m.age} ago{m.needsReply ? ', needs a reply' : ''}
            </p>
            <h2 className="al-subject">{m.subject}</h2>
            {m.body.map((p, i) => (
              <p key={i} className="al-prose">
                {p}
              </p>
            ))}
            <form
              className="al-reply"
              onSubmit={(e) => {
                e.preventDefault()
                d.saveDraft()
              }}
            >
              <label htmlFor={replyId} className="al-label">
                Reply to {m.from}
              </label>
              <textarea
                id={replyId}
                className="al-input al-prose-input"
                rows={3}
                value={m.draft}
                onChange={(e) => d.setDraft(m.id, e.target.value)}
                placeholder="Write a reply"
              />
              <div className="al-actions">
                <button type="submit" className="al-btn">
                  Save draft
                </button>
                <span className="al-hint" role="status">
                  {m.saved ? 'Saved to Gmail as a draft. Not sent.' : 'Saves a draft in Gmail. Waypoint never sends mail.'}
                </span>
              </div>
            </form>
          </article>
        </>
      }
      aside={
        <>
          <div className="al-seg al-filter" role="group" aria-label="Show">
            {FILTERS.map(([f, label]) => (
              <button key={f} type="button" aria-pressed={d.state.mailFilter === f} onClick={() => d.setMailFilter(f)}>
                {label} <span className="al-ink3">{count(f)}</span>
              </button>
            ))}
          </div>
          <ul className="al-rows al-mails" aria-label="Messages">
            {d.view.mails.map((x) => (
              <li key={x.id}>
                <button type="button" className="al-mailrow" aria-current={x.id === m.id ? 'true' : undefined} onClick={() => d.selectMail(x.id)}>
                  <span className="al-mailrow-top">
                    <span className="al-mailrow-from">{x.from}</span>
                    <span className="al-ink3">{x.age}</span>
                  </span>
                  <span className="al-ink2">{x.subject}</span>
                  {x.needsReply && <span className="al-urgent al-small">Needs reply</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      }
    />
  )
}

// ---- Calendar

function CalendarScreen({ d }: Props) {
  const wk = d.view.week
  const offset = d.state.weekOffset
  const days = weekDayLabels(offset)
  const preview = parseEvent(d.state.eventText)
  const evId = useId()
  return (
    <Page
      asideLabel="Add an event"
      main={
        <>
          <Head word={wk.label} line={`${wk.range}.`} />
          <div className="al-weeknav">
            <button type="button" className="al-link" onClick={d.prevWeek}>
              Previous
            </button>
            <button type="button" className="al-link" aria-pressed={offset === 0} onClick={() => d.thisWeek(offset)}>
              This week
            </button>
            <button type="button" className="al-link" onClick={d.nextWeek}>
              Next
            </button>
            {!wk.sample && <span className="al-hint">Nothing on the calendar this week.</span>}
          </div>
        </>
      }
      aside={
        <form
          className="al-sec"
          onSubmit={(e) => {
            e.preventDefault()
            d.addEvent()
          }}
        >
          <label htmlFor={evId} className="al-h2">
            Add an event
          </label>
          <input
            id={evId}
            className="al-input"
            value={d.state.eventText}
            onChange={(e) => d.setEventText(e.target.value)}
            placeholder="Lunch with lab Friday 12:30"
            autoComplete="off"
          />
          <p className="al-hint" aria-live="polite">
            {preview
              ? `${preview.title}, ${days[preview.day].split(' ')[0]} ${timeRange(preview.start, preview.end)}`
              : 'Type it the way you would say it, with a day and a time.'}
          </p>
          <button type="submit" className="al-btn">
            Add to calendar
          </button>
        </form>
      }
      below={
        <div className="al-week" aria-label={`${wk.label}, ${wk.range}`}>
          <div className="al-week-hours" aria-hidden="true">
            {HOURS.map((h) => (
              <span key={h} style={at(h)}>
                {hourLabel12(h, true)}
              </span>
            ))}
          </div>
          {days.map((label, di) => {
            const evs = wk.events.filter((e) => e.day === di).sort((a, b) => a.start - b.start)
            const isToday = wk.sample && di === 0
            return (
              <section key={label} className="al-wday" aria-labelledby={`${evId}-d${di}`}>
                <h3 id={`${evId}-d${di}`} className="al-wday-h" aria-current={isToday ? 'date' : undefined}>
                  {label}
                </h3>
                <ol className="al-wday-body">
                  {evs.map((e) => (
                    <li key={`${e.title}-${e.start}`} className="al-wev" data-kind={e.kind} style={span(e.start, e.end)}>
                      <span className="al-wev-t">{e.title}</span>
                      <span className="al-wev-m">{e.kind === 'deadline' ? `Due ${hourLabel12(e.start)}` : hourLabel12(e.start)}</span>
                    </li>
                  ))}
                  {evs.length === 0 && <li className="al-wev-none">No events</li>}
                </ol>
              </section>
            )
          })}
        </div>
      }
    />
  )
}

// ---- Prep

function PrepScreen({ d }: Props) {
  const reviews = d.view.reviews
  const due = reviews.filter((r) => !r.reviewed && (r.due === 'Today' || r.due.includes('late'))).length
  const patterns = [...PATTERNS].sort((a, b) => a.solved / a.total - b.solved / b.total)
  return (
    <Page
      asideLabel="Recent attempts"
      main={
        <>
          <Head word={String(PREP_HOURS.done)} line={`of ${countWord(PREP_HOURS.target)} hours this week.`} />
          <p className="al-lead">
            {capFirst(countWord(due))} {due === 1 ? 'review is' : 'reviews are'} due or late. Next mock interview: {PREP_HOURS.nextMock}.
          </p>
          <Bar value={PREP_HOURS.done / PREP_HOURS.target} />
          <Section title="Review queue">
            <ul className="al-rows">
              {reviews.map((r) => (
                <li key={r.problem} className="al-review" data-done={r.reviewed}>
                  <span>
                    <span className="al-review-p">{r.problem}</span>
                    <span className="al-ink2 al-small">
                      {r.pattern}, step {r.step}
                    </span>
                  </span>
                  <span className={r.due === 'Today' || r.due.includes('late') ? 'al-urgent' : 'al-ink2'}>{r.due}</span>
                  <button type="button" className="al-link" disabled={r.reviewed} onClick={() => d.review(r.problem)} aria-label={`Review ${r.problem}`}>
                    {r.reviewed ? 'Reviewed' : 'Review'}
                  </button>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Pattern coverage" meta="Weakest first">
            <ul className="al-patterns">
              {patterns.map((p) => (
                <li key={p.name}>
                  <span>{p.name}</span>
                  <Bar value={p.solved / p.total} />
                  <span className="al-ink2 al-num">
                    {p.solved}/{p.total}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </>
      }
      aside={
        <Section title="Recent attempts">
          <ul className="al-rows">
            {ATTEMPTS.map((a, i) => (
              <li key={i} className="al-attempt">
                <span>{a.problem}</span>
                <span className="al-ink2 al-small">
                  {a.day}, {a.result}, {a.tries} {a.tries === 1 ? 'try' : 'tries'}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      }
    />
  )
}

// ---- Models

function ModelsScreen({ d }: Props) {
  const cap = d.state.capK
  return (
    <Page
      asideLabel="Daily token cap"
      main={
        <>
          <Head word={`${TOKENS_TODAY_K}K`} line={`of ${cap}K tokens today.`} />
          <p className="al-lead">
            {capFirst(countWord(RUNS.length))} runs today. Each job tries its models in order, then its fallback.
          </p>
          <Section title="Accounts">
            <ul className="al-rows">
              {ACCOUNTS.map((a) => (
                <li key={a.name} className="al-acct" data-on={a.connected}>
                  <span className="al-acct-n">{a.name}</span>
                  <span className="al-ink2">
                    {a.via}, {a.note}
                  </span>
                  <span className="al-acct-s">
                    <span className="al-dot" aria-hidden="true" />
                    {a.connected ? 'Connected' : 'Not connected'}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Model per job" meta="Click a model to change it">
            <ul className="al-rows">
              {d.view.jobs.map((j) => (
                <li key={j.job} className="al-job">
                  <span>{j.job}</span>
                  <button type="button" className="al-link" onClick={() => d.cycleModel(j.job)} aria-label={`${j.job}: ${j.model}. Change model`}>
                    {j.model}
                  </button>
                  <span className="al-ink2">Then {j.fallback}</span>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Run log">
            <ul className="al-rows">
              {RUNS.map((r) => (
                <li key={r.time} className="al-run">
                  <span className="al-ink2 al-num">{r.time}</span>
                  <span>{r.job}</span>
                  <span className="al-ink2">{r.via}</span>
                  <span className="al-num">{r.tokens}</span>
                </li>
              ))}
            </ul>
          </Section>
        </>
      }
      aside={
        <Section title="Daily cap">
          <p className="al-cap">
            <span className="al-cap-n">{cap}K</span> tokens
          </p>
          <Bar value={TOKENS_TODAY_K / cap} />
          <p className="al-hint">
            {TOKENS_TODAY_K}K used today, {pct(TOKENS_TODAY_K / cap)} of the cap.
          </p>
          <div className="al-actions">
            <button type="button" className="al-btn" onClick={d.capDown} aria-label="Lower the cap by 10K">
              −10K
            </button>
            <button type="button" className="al-btn" onClick={d.capUp} aria-label="Raise the cap by 10K">
              +10K
            </button>
          </div>
        </Section>
      }
    />
  )
}

export function ScreenView({ d }: Props) {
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

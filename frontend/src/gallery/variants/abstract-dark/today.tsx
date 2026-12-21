// Abstract, white on black: Today. The time and the next event in the center with the day on a scale; the to do
// field and the to dos at the left; deadlines, review, practice, the week's load and the workspaces at the right.

import { useTodoDraft } from '../../../styles/todoDraft'
import { useRef, useState } from 'react'
import { eventKey, mmss } from '../../demo'
import { parseTask } from '../../../tasks/parse'
import { hourLabel12 } from '../../sample'
import type { Demo } from '../../useDemo'
import { ALL_DAY, PLACES, calOf } from './data'
import { agenda, dayFrac, durationLabel, nextEvent, nowOf } from './helpers'
import { CHECK, Head, useKeys, useOpenWs } from './parts'
import { useLocal } from './store'

const HOURS = Array.from({ length: 15 }, (_, i) => 8 + i)

function dueLabel(iso: string | null, today: string): string {
  if (!iso) return 'No day'
  if (iso === today) return 'Today'
  const dt = new Date(`${iso}T12:00:00`)
  return `${dt.toLocaleString('en-US', { weekday: 'short' })} ${dt.getMonth() + 1}.${dt.getDate()}`
}
const lenLabel = (m: number | null) => (m === null ? 'No length' : m >= 60 && m % 30 === 0 ? `${m / 60} h` : `${m} min`)

function AddTodo({ d }: { d: Demo }) {
  const NOW = nowOf(d.state.data.now)
  const BOXES = d.state.data.workspaces.map((w, i) => ({ id: i + 1, name: w.name }))
  const [text, setText] = useTodoDraft()
  const ref = useRef<HTMLInputElement | null>(null)
  useKeys({ a: () => ref.current?.focus() })
  const parsed = text.trim() ? parseTask(text, BOXES, NOW.iso) : null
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
        ref={ref}
        className="ad-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setText('')
            e.currentTarget.blur()
          }
        }}
        placeholder="Title #research fri 90m !"
        autoComplete="off"
      />
      <ul className="ad-rows ad-preview" aria-live="polite" aria-label="What will be saved">
        {parsed === null ? (
          <li className="ad-meta">Saves as: a title, a box, a day, a length, a priority</li>
        ) : parsed.ok ? (
          <>
            <li className="ad-kv"><span>Title</span><span>{parsed.task.title}</span></li>
            <li className="ad-kv"><span>Box</span><span>{parsed.task.node_id ? BOXES[parsed.task.node_id - 1]?.name ?? 'None' : 'None'}</span></li>
            <li className="ad-kv"><span>Due</span><span>{dueLabel(parsed.task.due, NOW.iso)}</span></li>
            <li className="ad-kv"><span>Length</span><span>{lenLabel(parsed.task.minutes)}</span></li>
            <li className="ad-kv"><span>Priority</span><span>{parsed.task.importance === 3 ? 'High' : parsed.task.importance === 1 ? 'Low' : 'Normal'}</span></li>
          </>
        ) : (
          <li className="ad-meta ad-warn">{parsed.error}</li>
        )}
      </ul>
    </form>
  )
}

function Rows({ d }: { d: Demo }) {
  const { s, up } = useLocal()
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const list = d.view.todos.filter((t) => !s.todoGone[t.id])
  if (list.length === 0) return <p className="ad-t3">Nothing to do here.</p>
  const label = (id: string, text: string) => s.todoEdit[id] ?? text
  return (
    <ul className="ad-rows">
      {list.map((t) => (
        <li key={t.id} className={`ad-trow${t.done ? ' is-done' : ''}`}>
          <button type="button" className="ad-check-btn" aria-pressed={t.done} aria-label={`${t.done ? 'Reopen' : 'Mark done'}: ${label(t.id, t.text)}`} onClick={() => d.toggleTodo(t.id)}>
            <span className="ad-check" aria-hidden="true">{CHECK}</span>
          </button>
          {editing === t.id ? (
            <input
              className="ad-input"
              autoFocus
              value={draft}
              aria-label="Edit the line"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && draft.trim()) {
                  up({ todoEdit: { ...s.todoEdit, [t.id]: draft.trim() } })
                  d.doAct('Edited', draft.trim())
                  setEditing(null)
                } else if (e.key === 'Escape') {
                  e.stopPropagation()
                  setEditing(null)
                }
              }}
            />
          ) : (
            <span className="ad-trow-main">
              <span className="ad-todo-text">{label(t.id, t.text)}</span>
              <span className={`ad-todo-meta${t.when.startsWith('Stale') && !t.done ? ' is-late' : ''}`}>
                {t.urgent && !t.done ? <span className="ad-urgent">Urgent</span> : null}
                {t.when}, {t.wsName}
                {t.length ? `, ${t.length}` : ''}
              </span>
            </span>
          )}
          {!d.live && <span className="ad-trow-act">
            <button type="button" className="ad-link" onClick={() => { setEditing(t.id); setDraft(label(t.id, t.text)) }} aria-label={`Edit ${label(t.id, t.text)}`}>
              Edit
            </button>
            <button type="button" className="ad-link" onClick={() => { up({ todoGone: { ...s.todoGone, [t.id]: true } }); d.doAct('Deleted', label(t.id, t.text)) }} aria-label={`Delete ${label(t.id, t.text)}`}>
              Delete
            </button>
          </span>}
        </li>
      ))}
    </ul>
  )
}

export function TodayScreen({ d }: { d: Demo }) {
  const v = d.view
  const { s } = useLocal()
  const openWs = useOpenWs(d)
  const { events: EVENTS, free: FREE, weekDays: WEEK_DAYS } = d.state.data
  const NOW = nowOf(d.state.data.now)
  const next = nextEvent(EVENTS, NOW.hour)
  const rows = agenda(EVENTS, FREE, NOW.hour)
  const pct = (h: number) => `${dayFrac(h) * 100}%`
  const picked = v.pickedEvent
  const keyOf = (start: number) => {
    const e = EVENTS.find((x) => x.start === start)
    return e ? eventKey(e) : null
  }
  const open = v.todos.filter((t) => !t.done && !s.todoGone[t.id])
  const deadlines = open.filter((t) => t.when !== 'No date')
  const doneToday = v.todos.filter((t) => t.done && !s.todoGone[t.id])
  const review = v.reviews.find((r) => !r.reviewed)
  const p = v.practice
  const guessed = open.some((t) => t.when === 'Today' && !t.length)
  const due = v.freeTime.text.replace(/(\d.*)(of to dos due)/, (_m, a: string, b: string) => `${a.replace(/\s+$/, '')}${guessed ? '~' : ''} ${b}`)
  const firstUnreviewedDay = review ? review.due : ''

  return (
    <div className="ad-screen">
      <section className="ad-side" aria-labelledby="ad-today-todo">
        <div>
          <Head id="ad-today-todo" aside="by priority">
            To do
          </Head>
          <AddTodo d={d} />
        </div>
        <Rows d={d} />
      </section>

      <section className="ad-center" aria-label="The time and the day">
        <p className="ad-display ad-clock">{NOW.time}</p>
        <p className="ad-serif" style={{ fontSize: 20, marginTop: 10 }}>
          {NOW.dateLong}
        </p>
        <div className="ad-progress" role="progressbar" aria-label="Day progress" aria-valuenow={Math.round(dayFrac(NOW.hour) * 100)} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: pct(NOW.hour) }} />
          <b className="ad-meta">{Math.round(dayFrac(NOW.hour) * 100)}% of the day</b>
        </div>

        {next ? (
          <div className="ad-next">
            <span className="ad-meta">Next event, in {durationLabel(next.start - NOW.hour)}</span>
            <span className="ad-next-title">{next.title}</span>
            <span className="ad-t2">
              {hourLabel12(next.start)} to {hourLabel12(next.end)}{!d.live && `, ${calOf(next.ws)}`}
            </span>
            {!d.live && <><span className="ad-meta">{PLACES[next.title] ?? 'No place'}</span></>}
          </div>
        ) : null}

        {!d.live && <><p className="ad-meta ad-allday">
          All day: {ALL_DAY.map((a) => a.title).join(', ')}
        </p></>}
        <div className="ad-dayscale" role="group" aria-label="The day from 8 AM to 10 PM">
          <span className="ad-dayscale-axis" />
          {HOURS.map((h) => (
            <span key={h} className="ad-dayscale-hour" style={{ left: pct(h) }} />
          ))}
          {HOURS.filter((h) => h % 2 === 0).map((h) => (
            <span key={`l${h}`} className={`ad-dayscale-label${h === 8 ? ' is-first' : h === 22 ? ' is-last' : ''}`} style={{ left: pct(h) }}>
              {hourLabel12(h, true)}
            </span>
          ))}
          {FREE.map((f) => (
            <span key={`f${f.start}`} className="ad-block is-free" style={{ left: pct(f.start), width: `calc(${pct(f.end)} - ${pct(f.start)} - 2px)` }} />
          ))}
          {EVENTS.map((e) => {
            const k = eventKey(e)
            return (
              <button
                key={k}
                type="button"
                className={`ad-block is-event is-click${e.end <= NOW.hour ? ' is-past' : ''}${d.state.eventDone[k] ? ' is-doneev' : ''}${d.state.pickedEvent === k ? ' is-picked' : ''}`}
                style={{ left: pct(e.start), width: `calc(${pct(e.end)} - ${pct(e.start)} - 2px)` }}
                aria-label={`${e.title}, ${hourLabel12(e.start)}${e.end <= NOW.hour ? ', past' : ''}${d.state.eventDone[k] ? ', done' : ''}`}
                aria-pressed={d.state.pickedEvent === k}
                onClick={() => d.pickEvent(d.state.pickedEvent === k ? null : k)}
              />
            )
          })}
          <span className="ad-now" style={{ left: pct(NOW.hour) }}>
            <span className="ad-now-label">Now {NOW.time}</span>
          </span>
        </div>
        <div className="ad-key ad-meta" aria-hidden="true">
          <span><i className="is-event" />Event</span>
          <span><i className="is-free" />Free time</span>
        </div>

        <p className="ad-meta ad-freeline">{due}</p>

        {picked ? (
          <div className="ad-picked" role="region" aria-label="Event details">
            <span className="ad-meta">Event details</span>
            <span className="ad-next-title">{picked.title}</span>
            <span className="ad-t2">
              {WEEK_DAYS[picked.day] ?? ''}, {hourLabel12(picked.start)} to {hourLabel12(picked.end)}{!d.live && `, ${calOf(picked.ws)}`}
            </span>
            <span className="ad-meta">{!d.live && (PLACES[picked.title] ?? 'No place')}{picked.done ? ', done' : ''}</span>
          </div>
        ) : null}

        <ol className="ad-agenda ad-rows">
          {rows.map((r) => {
            const k = r.kind === 'event' ? keyOf(r.start) : null
            const body = (
              <>
                <span className="ad-num" style={{ fontSize: 'var(--f-small)' }}>
                  {hourLabel12(r.start)} to {hourLabel12(r.end)}
                </span>
                <span className="ad-agenda-title">
                  {r.title}
                  {r.kind === 'free' ? `, ${durationLabel(r.end - r.start)}` : ''}
                </span>
                {r.when === 'now' ? <span className="ad-agenda-flag">Now</span> : r.when === 'next' ? <span className="ad-agenda-flag">Next</span> : r.when === 'past' ? <span className="ad-agenda-flag">Past</span> : <span />}
              </>
            )
            return (
              <li key={`${r.kind}${r.start}`} className={`is-${r.when} is-${r.kind}${k && d.state.eventDone[k] ? ' is-doneev' : ''}`}>
                {k ? (
                  <button type="button" className="ad-agenda-btn" onClick={() => d.pickEvent(k)}>
                    {body}
                  </button>
                ) : (
                  <div className="ad-agenda-btn">{body}</div>
                )}
              </li>
            )
          })}
        </ol>
      </section>

      <section className="ad-side" aria-label="Deadlines, review and the week">
        <div>
          <Head>Deadlines</Head>
          {deadlines.length ? (
            <ul className="ad-rows">
              {deadlines.map((t) => (
                <li key={t.id} className="ad-kv">
                  <span>{s.todoEdit[t.id] ?? t.text}</span>
                  <span className={t.when.startsWith('Stale') ? 'ad-late' : undefined}>{t.when}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ad-t3">None.</p>
          )}
        </div>

        <div>
          <Head aside={firstUnreviewedDay ? `due ${firstUnreviewedDay}` : undefined}>Review</Head>
          {review ? (
            <>
              <p>{review.problem}</p>
              <p className="ad-meta">{review.pattern}, review {review.step}</p>
              <div className="ad-actions" style={{ marginTop: 8 }}>
                {!d.live && <button type="button" className="ad-btn" onClick={() => d.doAct('Opened', `${review.problem} on LeetCode`)}>
                  Open ↗
                </button>}
                <button type="button" className="ad-btn" onClick={() => d.go('prep')}>
                  Prep
                </button>
              </div>
            </>
          ) : (
            <p className="ad-t3">No review due.</p>
          )}
        </div>

        <div>
          <Head aside={`${p.hours} of 12 h`}>Practice</Head>
          <div className="ad-practice">
            <span className="ad-num">{p.running ? p.elapsed : mmss(0)}</span>
            <button type="button" className={`ad-btn${p.running ? '' : ' is-primary'}`} onClick={p.running ? d.practiceStop : d.practiceStart}>
              {p.running ? 'STOP' : 'START'}
            </button>
          </div>
        </div>

        <div>
          <Head>Week load</Head>
          <ul className="ad-rows">
            {v.weekLoad.map((w) => {
              const filled = Math.min(11, Math.round((w.hours / 16) * 11))
              return (
                <li key={w.label} className={`ad-load${w.hours > 16 ? ' is-hot' : ''}`}>
                  <span className="ad-meta">{w.label}</span>
                  <span className="ad-cells" aria-hidden="true">
                    {Array.from({ length: 12 }, (_, i) => (
                      <i key={i} className={i < filled ? 'is-on' : undefined} />
                    ))}
                  </span>
                  <span className="ad-num">{w.hours} h</span>
                </li>
              )
            })}
          </ul>
        </div>

        <div>
          <Head>Workspaces</Head>
          <ul className="ad-rows">
            {v.workspaceList.map((w) => (
              <li key={w.id}>
                <button type="button" className="ad-pick" style={{ paddingLeft: 0 }} onClick={() => openWs(w.id)}>
                  <span>
                    <i className={`ad-sq is-${w.word.toLowerCase()}`} aria-hidden="true" />
                    {w.name}
                  </span>
                  <span className="ad-meta">
                    {w.word}, {v.todos.filter((t) => t.ws === w.id && !t.done).length} open
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <Head aside={String(doneToday.length)}>Done today</Head>
          {doneToday.length ? (
            <ul className="ad-rows">
              {doneToday.map((t) => (
                <li key={t.id} className="ad-kv">
                  <span>{s.todoEdit[t.id] ?? t.text}</span>
                  <span>{t.wsName}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ad-t3">Nothing finished yet.</p>
          )}
        </div>
      </section>
    </div>
  )
}

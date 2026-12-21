// Contour: Today. The clock, the next event and the day as a profile in the middle, with the hour grid under it;
// to dos on the left, deadlines, the review, the week and the practice on the right.

import { useTodoDraft } from '../../../styles/todoDraft'
import { useRef } from 'react'
import { eventKey, wsName } from '../../demo'
import { parseTask } from '../../../tasks/parse'
import { DAY_END, DAY_START, hourLabel12, type SampleEvent } from '../../sample'
import { useKeyFocus } from './hooks'
import { nowOf } from './now'
import { Label, TodoRow } from './parts'
import { DayProfile } from './profiles'
import { durationLabel, nextEvent } from './profile'
import type { ScreenProps } from './screens'
import { useX } from './xstate'

const ALL_DAY = ['Finals week, day 1']
const PLACES: Record<string, string> = {
  'CS 344 lecture': 'Hill 114',
  'Lab sync': 'Lab 3.12',
  'Algorithms review session': 'Beck Hall',
  'Mock interview': 'Zoom',
}
const HOUR_PX = 22
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** What a typed to do line will save. */
function preview(text: string, boxes: { id: number; name: string }[], today: string): { ok: boolean; line: string } {
  if (!text.trim()) return { ok: true, line: '' }
  const p = parseTask(text, boxes, today)
  if (!p.ok) return { ok: false, line: p.error }
  const t = p.task
  const box = (t.node_id ? boxes[t.node_id - 1]?.name : null) ?? 'no box'
  const len = t.minutes === null ? 'no length' : `${t.minutes} min`
  const due = t.due ?? 'no day'
  const imp = t.importance === 3 ? 'high' : t.importance === 1 ? 'low' : 'normal'
  return { ok: true, line: `${t.title} -> ${box}, due ${due}, ${len}, ${imp}` }
}

export function TodayScreen({ d, o }: ScreenProps) {
  const v = d.view
  const data = d.state.data
  const NOW = nowOf(data.now)
  const EVENTS = data.events
  const boxes = data.workspaces.map((w, i) => ({ id: i + 1, name: w.name }))
  const { x } = useX()
  const [text, setText] = useTodoDraft()
  const input = useRef<HTMLInputElement | null>(null)
  useKeyFocus('a', input, !o.embed)
  const next = nextEvent(EVENTS, NOW.hour)
  const done = v.doneCount
  const open = v.todos.filter((t) => !t.done && !x.todoGone[t.id])
  const doneToday = v.todos.filter((t) => t.done && !x.todoGone[t.id])
  const dueList = [
    ...open.filter((t) => t.when !== 'No date').map((t) => ({ id: t.id, title: x.todoEdit[t.id] ?? t.text, when: t.when, late: t.when.startsWith('Stale') || t.when.includes('late') })),
    ...data.week.filter((e) => e.kind === 'deadline').map((e) => ({ id: e.title, title: e.title, when: `${DAYS[e.day]} ${hourLabel12(e.start)}`, late: false })),
  ]
  const review = v.reviews.find((r) => !r.reviewed)
  const picked = v.pickedEvent
  const detail: (SampleEvent & { key: string; done: boolean }) | null = picked ?? (next ? { ...next, key: eventKey(next), done: !!d.state.eventDone[eventKey(next)] } : null)
  const pv = preview(text, boxes, NOW.iso)
  const progress = Math.max(0, Math.min(1, (NOW.hour - DAY_START) / (DAY_END - DAY_START)))
  const hours = Array.from({ length: DAY_END - DAY_START }, (_, i) => DAY_START + i)
  const submit = () => {
    if (!text.trim()) return
    d.addTodo(text)
    setText('')
  }
  const p = v.practice

  return (
    <div className="ct-cols ct-today">
      <aside className="ct-side ct-left" aria-labelledby="ct-today-todo">
        <Label id="ct-today-todo" aside={`${done.done} of ${done.total} done`}>
          To do
        </Label>
        <form className="ct-add" onSubmit={(e) => { e.preventDefault(); submit() }}>
          <label className="ct-add-row">
            <span className="ct-sr">Add a to do</span>
            <span className="ct-add-prompt" aria-hidden="true">+</span>
            <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Title #research fri 90m !" autoComplete="off" spellCheck={false} aria-describedby="ct-add-pv" />
            <kbd aria-hidden="true">A</kbd>
          </label>
          <p id="ct-add-pv" className="ct-preview" data-bad={!pv.ok || undefined} aria-live="polite">
            {pv.line}
          </p>
        </form>
        <ul className="ct-todos">
          {open.map((t) => (
            <TodoRow key={t.id} t={t} d={d} editable />
          ))}
        </ul>
        <Label as="h3" aside={doneToday.length}>
          Done today
        </Label>
        {doneToday.length ? (
          <ul className="ct-todos">
            {doneToday.map((t) => (
              <TodoRow key={t.id} t={t} d={d} start={false} editable />
            ))}
          </ul>
        ) : (
          <p className="ct-quiet">Nothing finished yet.</p>
        )}
      </aside>

      <section className="ct-center ct-day-center" aria-label="The day">
        <div className="ct-clock">
          <p className="ct-display ct-clock-time">{NOW.time}</p>
          <p className="ct-serif">{NOW.dateLong}</p>
        </div>
        <div className="ct-progress" role="progressbar" aria-label="Day progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span style={{ width: `${progress * 100}%` }} />
          <b className="ct-num">{Math.round(progress * 100)}% of the day</b>
        </div>
        {next ? (
          <button type="button" className="ct-next" onClick={() => d.pickEvent(eventKey(next))}>
            <span className="ct-meta">
              Next event, {hourLabel12(next.start)}, in {durationLabel(next.start - NOW.hour)}
            </span>
            <span className="ct-next-title">{next.title}</span>
            <span className="ct-t2 ct-num">
              {wsName(next.ws, data.workspaces)} calendar{!d.live && `, ${PLACES[next.title] ?? 'No place'}`}
            </span>
          </button>
        ) : null}
        <p className="ct-meta ct-free-line">{v.freeTime.text}</p>
        <DayProfile events={EVENTS} free={data.free} nowH={NOW.hour} nowTime={NOW.time} narrow={o.narrow} />
        <p className="ct-legend-line ct-meta">Events stand as ridges, free time lies as water, now is the line.</p>
        <div className="ct-sched" role="group" aria-label="Today's schedule">
          <ul className="ct-allday" aria-label="All day">
            {(!d.live && NOW.iso === '2026-12-14' ? ALL_DAY : []).map((a) => (
              <li key={a}>
                <span className="ct-meta">All day</span> {a}
              </li>
            ))}
          </ul>
          <div className="ct-grid" style={{ height: hours.length * HOUR_PX }}>
            {hours.map((h) => (
              <span key={h} className="ct-hline" style={{ top: (h - DAY_START) * HOUR_PX }}>
                <i className="ct-num">{hourLabel12(h, true)}</i>
              </span>
            ))}
            <span className="ct-nowline" style={{ top: (NOW.hour - DAY_START) * HOUR_PX }} aria-hidden="true" />
            {EVENTS.map((e) => {
              const key = eventKey(e)
              const isDone = !!d.state.eventDone[key]
              const past = e.end <= NOW.hour
              return (
                <button
                  key={key}
                  type="button"
                  className="ct-block"
                  data-past={past || undefined}
                  data-done={isDone || undefined}
                  aria-pressed={detail?.key === key}
                  style={{ top: (e.start - DAY_START) * HOUR_PX, height: Math.max(18, (e.end - e.start) * HOUR_PX - 2) }}
                  onClick={() => d.pickEvent(key)}
                >
                  <span className="ct-num">{hourLabel12(e.start, true)}</span> {e.title}
                  {past ? <span className="ct-sr">, past</span> : null}
                  {isDone ? <span className="ct-sr">, done</span> : null}
                </button>
              )
            })}
          </div>
        </div>
        {detail ? (
          <div className="ct-evcard" aria-label="Event details">
            <p className="ct-evcard-title">{detail.title}</p>
            <p className="ct-num ct-t2">
              {hourLabel12(detail.start)} to {hourLabel12(detail.end)}, {wsName(detail.ws, data.workspaces)}
            </p>
            {!d.live && <p className="ct-meta">{PLACES[detail.title] ?? 'No place'}</p>}
            <button type="button" className="ct-btn is-small" aria-pressed={detail.done} onClick={() => d.toggleEventDone(detail.key)}>
              {detail.done ? 'Not done' : 'Done'}
            </button>
          </div>
        ) : null}
      </section>

      <aside className="ct-side ct-right" aria-label="Deadlines, review and week">
        <Label as="h2" aside={dueList.length}>
          Deadlines
        </Label>
        <ul className="ct-rows ct-deadlines">
          {dueList.slice(0, 7).map((e) => (
            <li key={e.id} className="ct-row" data-bad={e.late || undefined}>
              <span className="ct-dl-mark" aria-hidden="true" />
              <span className="ct-row-main">{e.title}</span>
              <span className="ct-row-meta ct-num">{e.when}</span>
            </li>
          ))}
        </ul>

        <Label as="h2">Review</Label>
        {review ? (
          <div className="ct-review-card">
            <span className="ct-review-name">{review.problem}</span>
            <span className="ct-meta">
              {review.pattern}, due {review.due}
            </span>
            <span className="ct-actions">
              {!d.live && <button type="button" className="ct-btn is-small" onClick={() => d.doAct('Opened', `${review.problem} on LeetCode`)}>
                Open ↗
              </button>}
              <button type="button" className="ct-btn is-small" onClick={() => d.go('prep')}>
                Prep
              </button>
            </span>
          </div>
        ) : (
          <p className="ct-quiet">No review due.</p>
        )}

        <Label as="h2" aside="over 16 h is hot">
          Week load
        </Label>
        <ul className="ct-load" aria-label="Hours per day this week">
          {v.weekLoad.map((r) => {
            const cells = Math.min(11, Math.round((r.hours / 16) * 11))
            return (
              <li key={r.label} data-bad={r.hours > 16 || undefined}>
                <span className="ct-meta">{r.label}</span>
                <span className="ct-cells" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, i) => (
                    <i key={i} data-on={i < cells || undefined} />
                  ))}
                </span>
                <span className="ct-num">{r.hours} h</span>
              </li>
            )
          })}
        </ul>

        <Label as="h2" aside={`${p.hours} of 12 h`}>
          Practice
        </Label>
        <div className="ct-actions">
          <button type="button" className={p.running ? 'ct-btn is-stop' : 'ct-btn is-go'} aria-pressed={p.running} onClick={p.running ? d.practiceStop : d.practiceStart}>
            {p.running ? 'Stop' : 'Start'}
          </button>
          <span className="ct-num">{p.elapsed}</span>
        </div>

        <Label as="h2">Workspaces</Label>
        <ul className="ct-rows">
          {v.workspaceList.map((w) => {
            const n = v.workspaces.find((z) => z.id === w.id)?.todos.filter((t) => !t.done && !x.todoGone[t.id]).length ?? 0
            const i = v.workspaces.findIndex((z) => z.id === w.id)
            return (
              <li key={w.id}>
                <button type="button" className="ct-row ct-row-btn" onClick={() => (i >= 0 ? d.openWorkspace(i) : d.go('workspaces'))}>
                  <span className="ct-sq" data-state={w.word} aria-hidden="true" />
                  <span className="ct-row-main">{w.name}</span>
                  <span className="ct-state" data-state={w.word}>
                    {w.word}
                  </span>
                  <span className="ct-row-meta ct-num">{n} open</span>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="ct-meta">
          Replies waiting{' '}
          <button type="button" className="ct-link" onClick={() => d.go('inbox')}>
            {data.stats.repliesWaiting} in Inbox
          </button>
        </p>
      </aside>
    </div>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  createTask,
  deleteTask,
  getNodes,
  getToday,
  updateTask,
  type CalEvent,
  type NodeRow,
  type Task,
  type Today as TodayData,
} from '../api'
import { layout } from '../calendar/layout'
import { freeLeft, freeMinutes, isoDate, span, untilLabel } from '../calendar/week'
import { inField, isComposing } from '../keys'
import { openUrl } from '../shell'
import { boxCode, dueLabel, leftLabel, taskMeta, weekday } from '../tasks/labels'
import { formatTask, parseTask } from '../tasks/parse'
import { clock } from '../time'
import { emit, onUi } from '../ui'
import { useNow } from '../useNow'
import { DayBlocks, HourLines } from './DayColumn'
import { EventInfo } from './EventInfo'
import { VRULE } from './rules'
import { SectionHead } from './SectionHead'
import './today.css'

const FROM = 8
const TO = 22
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

type Props = {
  /** Today is the page shown and the palette is closed, so its keys are live. */
  active: boolean
  /** Changes after each sync, so the day reloads. */
  lastSync: number | null
  /** Changes on each show of Waypoint, so the day reloads. */
  shown: number
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function say(text: string): void {
  emit({ type: 'status', text })
}

/** What the add field would save, under it: "INT · 60M · SUN · HIGH", or why it can't. */
function preview(text: string, boxes: NodeRow[], today: string): string {
  if (text.trim() === '') return ''
  const r = parseTask(text, boxes, today)
  if (!r.ok) return r.error
  const box = boxes.find((b) => b.id === r.task.node_id)?.name ?? null
  const importance = r.task.importance === 3 ? 'HIGH' : r.task.importance === 1 ? 'LOW' : ''
  const meta = [taskMeta({ box, minutes: r.task.minutes, due: r.task.due }, today), importance]
  return `→ ${[r.task.title, ...meta.filter((s) => s !== '')].join(' · ')}`
}

type RowProps = {
  t: Task
  today: string
  /** The line being edited, when this row is open for editing. */
  edit: string | null
  onToggle: (t: Task) => void
  onEdit: (t: Task) => void
  onEditText: (text: string) => void
  onSave: (t: Task) => void
  onCancel: () => void
  onDelete: (t: Task) => void
}

/** A to do: [ ] toggles done; the label opens it as a typed line (Enter saves, Esc cancels, ✕ deletes). */
function TaskRow({ t, today, edit, onToggle, onEdit, onEditText, onSave, onCancel, onDelete }: RowProps) {
  const done = t.status === 'done'
  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isComposing(e.nativeEvent)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      onSave(t)
    } else if (e.key === 'Escape') onCancel()
  }
  return (
    <div className={done ? 'tr task done' : 'tr task'}>
      <button className="v" onClick={() => onToggle(t)} aria-label={`${done ? 'Reopen' : 'Done'}: ${t.title}`}>
        {done ? '[X]' : '[ ]'}
      </button>
      {edit === null ? (
        <>
          <button className={t.hot && !done ? 'label v' : 'label'} onClick={() => onEdit(t)} title="Edit">
            {t.title}
          </button>
          <span className="k">{taskMeta(t, today)}</span>
        </>
      ) : (
        <>
          <input
            className="task-edit"
            value={edit}
            autoFocus
            onChange={(e) => onEditText(e.target.value)}
            onKeyDown={onKey}
            aria-label="Edit to do"
          />
          <button className="k" onClick={() => onDelete(t)} aria-label={`Delete: ${t.title}`}>
            ✕
          </button>
        </>
      )}
    </div>
  )
}

/**
 * A1: Today, the morning digest. Built by code from /api/today (O4): Top 3 and the rest of the to dos ranked by
 * priority (D4), deadlines this week, today's schedule with free time, mail that needs a reply (C1), free time
 * left and the next event. Zero model calls. A focuses the add field; a to do is typed in one line
 * (tasks/parse.ts).
 */
export default function Today({ active, lastSync, shown }: Props) {
  const now = useNow()
  const todayKey = isoDate(now)
  const [data, setData] = useState<TodayData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [boxes, setBoxes] = useState<NodeRow[]>([])
  const [version, setVersion] = useState(0)
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(null)
  const [picked, setPicked] = useState<CalEvent | null>(null)
  const addRef = useRef<HTMLInputElement>(null)

  // The day: on load, after each sync and show, after a to do changes, and when the date changes.
  useEffect(() => {
    let live = true
    Promise.all([getToday(), getNodes()])
      .then(([d, b]) => {
        if (!live) return
        setData(d)
        setBoxes(b)
        setError(null)
      })
      .catch((e: unknown) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [lastSync, shown, version, todayKey])

  useEffect(() => onUi((ev) => ev.type === 'tasks' && setVersion((v) => v + 1)), [])

  const today = data?.date ?? todayKey
  const changed = useCallback((status: string) => {
    say(status)
    emit({ type: 'tasks' })
  }, [])

  const toggle = useCallback(
    (t: Task) => {
      const status = t.status === 'open' ? 'done' : 'open'
      updateTask(t.id, { status })
        .then(() => changed(status === 'done' ? 'To do done' : 'To do reopened'))
        .catch((e: unknown) => say(errorText(e)))
    },
    [changed],
  )

  // G3: an application row opens the Internships workspace (the box named Internships, any case).
  const openInternships = useCallback(() => {
    const box = boxes.find((b) => b.name.toLowerCase() === 'internships')
    emit(box ? { type: 'page', page: 'workspaces', box: box.id } : { type: 'page', page: 'workspaces' })
  }, [boxes])

  const add = useCallback(() => {
    const r = parseTask(draft, boxes, today)
    if (!r.ok) return say(r.error)
    createTask(r.task)
      .then(() => {
        setDraft('')
        changed('Added to do')
      })
      .catch((e: unknown) => say(errorText(e)))
  }, [draft, boxes, today, changed])

  const save = useCallback(
    (t: Task) => {
      if (editing === null) return
      const r = parseTask(editing.text, boxes, today)
      if (!r.ok) return say(r.error)
      updateTask(t.id, r.task)
        .then(() => {
          setEditing(null)
          changed('To do saved')
        })
        .catch((e: unknown) => say(errorText(e)))
    },
    [editing, boxes, today, changed],
  )

  const remove = useCallback(
    (t: Task) => {
      deleteTask(t.id)
        .then(() => {
          setEditing(null)
          changed('To do deleted')
        })
        .catch((e: unknown) => say(errorText(e)))
    },
    [changed],
  )

  // A focuses the add field (not while typing in a field).
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e) || inField(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'a' || e.key === 'A') {
        e.preventDefault()
        addRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  const onAddKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isComposing(e.nativeEvent)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      add()
    } else if (e.key === 'Escape') setDraft('')
  }

  const placed = useMemo(() => (data ? layout(data.day, FROM, TO) : null), [data])
  const left = useMemo(() => freeLeft(data?.day.free ?? [], now), [data, now])
  const tasks = data?.tasks ?? []
  const top = tasks.slice(0, 3)
  const rest = tasks.slice(3)
  const next = data?.next_event ?? null
  const pickedKey = picked ? `${picked.calendar_id}/${picked.id}` : null

  const row = (t: Task) => (
    <TaskRow
      key={t.id}
      t={t}
      today={today}
      edit={editing?.id === t.id ? editing.text : null}
      onToggle={toggle}
      onEdit={(x) => setEditing({ id: x.id, text: formatTask(x, today) })}
      onEditText={(text) => setEditing((cur) => (cur ? { ...cur, text } : cur))}
      onSave={save}
      onCancel={() => setEditing(null)}
      onDelete={remove}
    />
  )

  return (
    <>
      <div className="pane" style={{ flex: '0 0 340px' }}>
        <SectionHead ix="01" title="Top 3" meta={data ? `${data.done_today.length} done today` : undefined} />
        <div className="sb">
          {top.map(row)}
          {data && top.length === 0 ? <div className="k">Nothing to do. Add one under To do.</div> : null}
          {error ? <div className="v">{error}</div> : null}
        </div>
        <SectionHead ix="02" title="Deadlines this week" meta={data ? String(data.deadlines.length) : undefined} />
        <div className="sb">
          {(data?.deadlines ?? []).map((t) => (
            <div key={t.id} className="tr dl">
              <span className="k">{t.due ? DOW[weekday(t.due)] : ''}</span>
              <span className="dl-title">
                {t.title}
                {t.box ? <span className="k"> · {boxCode(t.box)}</span> : null}
              </span>
              <span className={t.hot ? 'v' : 'k'}>{t.due ? leftLabel(t.due, today) : ''}</span>
            </div>
          ))}
          {data && data.deadlines.length === 0 ? <div className="k">No deadlines this week</div> : null}
        </div>
        {data && data.prep.due > 0 ? (
          <>
            {/* H1: LeetCode reviews due; LC is the Prep block code, so the numbered sections keep their numbers. */}
            <SectionHead ix="LC" title="Review" meta={`${data.prep.due} due`} />
            <div className="sb">
              {data.prep.first ? (
                <button className="tr today-review" onClick={() => data.prep.first && openUrl(data.prep.first.url)}>
                  <span className="v">{data.prep.first.title}</span>
                  <span className="k">Open ↗</span>
                </button>
              ) : null}
              <button className="chip" onClick={() => emit({ type: 'page', page: 'prep' })}>
                Prep ›
              </button>
            </div>
          </>
        ) : null}
        {data && data.apps.due.length + data.apps.stale.length > 0 ? (
          <>
            {/* G3: application deadlines and stale applications; AP is the block code, like LC. */}
            <SectionHead
              ix="AP"
              title="Applications"
              meta={[
                data.apps.due.length ? `${data.apps.due.length} due` : '',
                data.apps.stale.length ? `${data.apps.stale.length} stale` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            />
            <div className="sb">
              {data.apps.due.map((a) => (
                <button key={`d${a.id}`} className="tr today-review" onClick={openInternships}>
                  <span className="v">{a.role ? `${a.company} · ${a.role}` : a.company}</span>
                  <span className="k">
                    {a.deadline < today ? dueLabel(a.deadline, today) : `DUE ${dueLabel(a.deadline, today)}`}
                  </span>
                </button>
              ))}
              {data.apps.stale.map((a) => (
                <button key={`s${a.id}`} className="tr today-review" onClick={openInternships}>
                  <span className="v">{a.role ? `${a.company} · ${a.role}` : a.company}</span>
                  <span className="k">STALE {a.days} D</span>
                </button>
              ))}
            </div>
          </>
        ) : null}
        <SectionHead ix="03" title="To do" meta={data ? `${tasks.length} open` : undefined} />
        <label className="todo-add">
          <span className="v">+</span>
          <input
            ref={addRef}
            value={draft}
            placeholder="Add a to do   #box  fri  60m  !"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onAddKey}
            aria-label="Add a to do"
          />
        </label>
        <div className="k todo-preview">{preview(draft, boxes, today)}</div>
        <div className="sb todo-list">
          {rest.map(row)}
          {(data?.done_today ?? []).map(row)}
        </div>
        <div className="note" style={{ padding: '8px 12px 10px' }}>
          Built by code from your calendar, inbox and to do list · 0 tokens
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane" style={{ flex: 1 }}>
        <SectionHead
          ix="04"
          title={`Schedule · ${WEEKDAYS[weekday(today)]}`}
          meta={data ? `${span(freeMinutes(left))} free` : undefined}
        />
        {placed && placed.allDay.length > 0 ? (
          <div className="sb today-allday">
            {placed.allDay.map((e) => (
              <button
                key={`${e.calendar_id}/${e.id}`}
                className={pickedKey === `${e.calendar_id}/${e.id}` ? 'b ev all on' : 'b ev all'}
                onClick={() => setPicked(e)}
              >
                {e.summary || '(no title)'}
              </button>
            ))}
          </div>
        ) : null}
        <div className="cal-grid today-grid">
          <HourLines from={FROM} to={TO} />
          <div className="cal-col">
            {placed ? <DayBlocks items={placed.items} pickedKey={pickedKey} onPick={setPicked} /> : null}
          </div>
          {data && data.day.events.length === 0 ? <div className="k cal-empty">No events today</div> : null}
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane" style={{ flex: '0 0 320px' }}>
        <SectionHead ix="05" title="Email · needs reply" meta={data ? String(data.needs_reply) : undefined} />
        <div className="sb">
          {(data?.mail ?? []).map((m) => (
            <button
              key={m.thread_id}
              className="tr today-mail"
              onClick={() => emit({ type: 'page', page: 'inbox', thread: m.thread_id })}
            >
              <span className="v">{m.subject || '(no subject)'}</span>
              <span className="k">
                {m.from_name || m.from_addr}
                {m.triage === 'new' ? ' · New' : ''}
              </span>
            </button>
          ))}
          {data && data.needs_reply === 0 ? <div className="k">No mail needs a reply</div> : null}
          <button className="chip" style={{ marginTop: 6 }} onClick={() => emit({ type: 'page', page: 'inbox' })}>
            Open Inbox ›
          </button>
        </div>
        <SectionHead ix="06" title="Free time" meta="left today" />
        <div className="sb">
          <div className="big" style={{ fontSize: 34, margin: '2px 0 8px' }}>
            {data ? span(freeMinutes(left)) : '—'}
          </div>
          {left.map((b) => (
            <div key={b.end} className="srow">
              <span>
                {clock(new Date(b.start))}–{clock(new Date(b.end))}
              </span>
              <span className="k">{span(freeMinutes([b]))}</span>
            </div>
          ))}
          {data && left.length === 0 ? <div className="k">No free block of 30 min left today</div> : null}
        </div>
        <SectionHead ix="07" title="Next event" />
        <div className="sb">
          {next ? (
            <>
              <div className="big" style={{ fontSize: 44 }}>
                {clock(new Date(next.start))}
              </div>
              <div>
                {next.summary || '(no title)'}
                {next.calendar ? ` · ${next.calendar}` : ''}
              </div>
              <div className="k">{[untilLabel(now, next.start), next.location].filter((s) => s).join(' · ')}</div>
            </>
          ) : (
            <div className="k">Nothing coming up</div>
          )}
        </div>
        {picked ? (
          <>
            <SectionHead ix="08" title="Event" />
            <div className="sb">
              <EventInfo e={picked} />
            </div>
          </>
        ) : null}
      </div>
    </>
  )
}

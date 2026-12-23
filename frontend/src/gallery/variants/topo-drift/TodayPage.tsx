// Topo drift, Today: the day as one range, 8 AM to 10 PM. Events are mesas with their names on the flat tops, to
// dos due today are low hills planned into the free time after now, and the rest of the free time is water. Under
// it the to dos, what comes next, the deadlines, the week's load, practice and the workspaces.

import { useMemo, useRef, useState } from 'react'
import { eventKey } from '../../demo'
import type { Demo } from '../../useDemo'
import { sourcesKey } from './field'
import type { Hub } from '../../kit/hub'
import { DAY_END, DAY_START, calmSpans, daySources, eventHeight, freeBlocks, freeLabelAt, hour12, hourX, plan, span, todayEvents } from './model'
import type { Palette } from './palette'
import { AddTodo, EventPanel, PracticeTimer, Sec, TodoRow } from './parts'
import { useKeys } from '../../kit/keys'
import { CELLS, DAY, loadCells } from './rules'
import type { Opts } from './settings'
import { useGaps } from './gaps'
import Terrain, { type Lit } from './Terrain'
import { isLate, lengthMin } from '../../kit/todo'

export function TodayPage({ d, hub, p, opts }: { d: Demo; hub: Hub; p: Palette; opts: Opts }) {
  const { v } = hub
  const now = v.now.hour
  const events = todayEvents(hub.events)
  const free = freeBlocks(events)
  const planned = plan(hub.todos, free, now)
  const calm = calmSpans(free, planned)
  const sources = daySources(events, planned, hub.todos, calm)
  const sig = sourcesKey(sources)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useMemo(() => sources, [sig])
  const [lit, setLit] = useState<Lit>(null)
  const light = (id: string | null) => setLit(id && sources.some((s) => s.id === id) ? { id } : null)
  const next = events.find((e) => e.start > now)
  const over = useRef<HTMLDivElement>(null)
  const gaps = useGaps(over, `${sig}|${v.pickedEvent?.key}`)
  const field = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => field.current?.focus() })

  const openTodos = hub.todos.filter((t) => !t.done)
  const doneTodos = hub.todos.filter((t) => t.done)
  const due = openTodos.filter((t) => t.when === 'Today')
  const guessed = due.some((t) => !t.length)
  const dueMin = due.reduce((n, t) => n + (lengthMin(t.length) || 30), 0)
  const through = Math.max(0, Math.min(1, (now - DAY_START) / (DAY_END - DAY_START)))
  const hours = Array.from({ length: (DAY_END - DAY_START) / 2 + 1 }, (_, i) => DAY_START + i * 2)
  const deadlines = hub.events.filter((e) => e.kind === 'deadline').sort((a, b) => a.day - b.day || a.start - b.start)
  const review = v.reviews.filter((r) => !r.reviewed).sort((a, b) => Number(isLate({ when: b.due })) - Number(isLate({ when: a.due })))[0]
  const plannedAt = new Map(planned.map((x) => [x.todo.id, hour12(x.start)]))

  return (
    <div className="td-page td-day">
      <div className="td-day-head">
        <h1 className="td-h1">{v.now.dateLong}</h1>
        <p className="td-quiet">
          {span(v.freeTime.freeMin)} free, {dueMin ? `${guessed ? '~' : ''}${span(dueMin)} of to dos due today` : 'no to dos due today'}. No all-day events.
        </p>
      </div>

      <div className="td-band">
        <Terrain sources={stable} sig={sig} palette={p} step={0.05} rough={0.24} water={0.03} look={opts} gaps={gaps} lit={lit} rest={next ? { name: next.title, detail: '', z: eventHeight(next, hub.todos) } : null} />
        <div className="td-over" ref={over}>
          {events.map((e) => {
            const key = eventKey(e)
            return (
              <button
                key={key}
                type="button"
                className={`td-ev${e.end <= now ? ' is-past' : ''}${d.state.eventDone[key] ? ' is-done' : ''}`}
                aria-pressed={d.state.pickedEvent === key}
                style={{ left: `${hourX((e.start + e.end) / 2) * 100}%`, maxWidth: `max(78px, ${(hourX(e.end) - hourX(e.start)) * 108}%)` }}
                onClick={() => d.pickEvent(d.state.pickedEvent === key ? null : key)}
                onFocus={() => light(`ev:${e.start}:${e.title}`)}
                onBlur={() => light(null)}
                onPointerEnter={() => light(`ev:${e.start}:${e.title}`)}
                onPointerLeave={() => light(null)}
              >
                <b data-gap>{e.title}</b>
                <span className="td-num" data-gap>
                  {hour12(e.start)}
                </span>
              </button>
            )
          })}
          {free.map((b) => (
            <div key={b.start} className="td-free" data-gap style={{ left: `${freeLabelAt(b, calm) * 100}%` }}>
              <b>{span((b.end - b.start) * 60)}</b>
              free
            </div>
          ))}
          {planned
            .filter((x) => !x.todo.done)
            .map((x) => (
              <div key={x.todo.id} className="td-planned" data-gap style={{ left: `${hourX(x.start) * 100}%` }}>
                {x.todo.text}
              </div>
            ))}
          <div className="td-now" style={{ left: `${hourX(now) * 100}%` }}>
            <span className="td-now-tag">Now, {v.now.time}</span>
          </div>
        </div>
      </div>
      <div className="td-hours">
        <div className="td-through" role="progressbar" aria-label="Day so far" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(through * 100)} style={{ left: `${hourX(DAY_START) * 100}%`, right: `${(1 - hourX(DAY_END)) * 100}%` }}>
          <span style={{ width: `${through * 100}%` }} />
        </div>
        {hours.map((h) => (
          <span key={h} className="td-num" style={{ left: `${hourX(h) * 100}%` }}>
            {hour12(h)}
          </span>
        ))}
      </div>

      <div className="td-day-grid">
        <Sec title="To dos" aside={`${openTodos.length} open`}>
          <AddTodo hub={hub} inputRef={field} />
          <ul className="td-list">
            {openTodos.map((t) => (
              <TodoRow key={t.id} d={d} hub={hub} t={t} onLit={light} at={plannedAt.get(t.id)} />
            ))}
          </ul>
          {doneTodos.length > 0 && (
            <>
              <h3 className="td-h3">Done today</h3>
              <ul className="td-list">
                {doneTodos.map((t) => (
                  <TodoRow key={t.id} d={d} hub={hub} t={t} at="Done" />
                ))}
              </ul>
            </>
          )}
        </Sec>
        <div className="td-stack">
          <Sec title={v.pickedEvent ? 'Event' : 'Next event'}>
            <EventPanel d={d} hub={hub} />
          </Sec>
          <Sec title="Deadlines">
            <ul className="td-pairs">
              {openTodos.filter(isLate).map((t) => (
                <li key={t.id} className="td-pair">
                  <span>{t.text}</span>
                  <span className="td-small td-urgent">{t.when}</span>
                </li>
              ))}
              {deadlines.map((e) => (
                <li key={eventKey(e)} className="td-pair">
                  <span>{e.title}</span>
                  <span className="td-small">
                    {DAY[e.day]} {hour12(e.start)}
                  </span>
                </li>
              ))}
            </ul>
          </Sec>
          {review && (
            <Sec title="Review" aside={<span className={isLate({ when: review.due }) ? 'td-urgent' : undefined}>{isLate({ when: review.due }) ? review.due : `due ${review.due}`}</span>}>
              <p>
                {review.problem} <span className="td-small">{review.pattern}</span>
              </p>
              <div className="td-row-btns">
                <button type="button" className="td-btn" onClick={() => d.doAct('Opened', `${review.problem} on LeetCode`)}>
                  Open ↗
                </button>
                <button type="button" className="td-btn td-btn-quiet" onClick={() => d.go('prep')}>
                  All reviews
                </button>
              </div>
            </Sec>
          )}
        </div>
        <div className="td-stack">
          <Sec title="Week load">
            <ul className="td-load">
              {v.weekLoad.map((x, i) => (
                <li key={x.label} className={i === 0 ? 'is-today' : undefined}>
                  <span>{DAY[i]}</span>
                  <span className="td-cells" aria-hidden="true">
                    {Array.from({ length: CELLS }, (_, k) => (
                      <i key={k} className={k < loadCells(x.hours) ? 'is-on' : undefined} />
                    ))}
                  </span>
                  <span className={`td-num${x.hours > 16 ? ' td-urgent' : ''}`}>{x.hours} h</span>
                </li>
              ))}
            </ul>
          </Sec>
          <Sec title="Practice">
            <PracticeTimer d={d} />
          </Sec>
          <Sec title="Workspaces">
            <ul className="td-list">
              {hub.workspaces.map((w) => {
                const n = w.todos.filter((t) => !t.done).length
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      className="td-wsrow"
                      data-word={w.word}
                      onClick={() => {
                        hub.select(w.id)
                        d.go('workspaces')
                      }}
                    >
                      <i className="td-sq" aria-hidden="true" />
                      <span>{w.name}</span>
                      <span className="td-small">{w.word}</span>
                      <span className="td-small">{n === 0 ? 'none open' : `${n} open`}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Sec>
        </div>
      </div>
    </div>
  )
}

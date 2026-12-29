// Today: the day on its ruler, the readings and what is urgent, the to dos, and what is ahead.

import { useRef, useState } from 'react'
import { eventKey } from '../../demo'
import type { Hub } from '../../kit/hub'
import { duesSoon, openDue } from '../../kit/dues'
import { DueSign } from '../../kit/DueSign'
import { useKeys } from '../../kit/keys'
import { CELLS, DAY, loadCells, tokenDates } from '../../kit/rules'
import { isLate, whenWords, type Todo } from '../../kit/todo'
import type { Demo } from '../../useDemo'
import { DayRuler } from './DayRuler'
import { clock12, readings } from './levels'
import { openProblem, read as whenReady, waiting } from './live'
import { AddTodo, AskBtn, EditTodo, EventPanel, Icon, IconBtn, Leader, Sec, TodoRow } from './parts'

export function TodayPage({ d, hub, only }: { d: Demo; hub: Hub; only: string | null }) {
  const { v } = hub
  const read = readings(hub, d.state.capK, d.live)
  const field = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => field.current?.focus() })
  const open = hub.todos.filter((t) => !t.done)
  const urgent = open.filter((t) => t.urgent)
  const rest = open.filter((t) => !t.urgent && (!only || t.ws === only))
  const done = hub.todos.filter((t) => t.done && (!only || t.ws === only))
  const name = hub.workspaces.find((w) => w.id === only)?.name
  const deadlines = hub.events.filter((e) => e.kind === 'deadline').sort((a, b) => a.day - b.day || a.start - b.start)
  const max = Math.max(...v.tokens14d, 1)
  const todoWait = waiting(d, 'todos')
  const weekWait = waiting(d, 'week', 'todos')
  const dates = tokenDates(v.now.iso, v.tokens14d.length)
  const review = v.reviews.filter((r) => !r.reviewed).sort((a, b) => Number(isLate({ when: b.due })) - Number(isLate({ when: a.due })))[0]

  return (
    <div className="pt-today">
      <DayRuler d={d} hub={hub} pick />
      <section className="pt-diag" aria-label="Readings">
        <h1>
          {v.now.time}
          <span className="pt-block" aria-hidden />
        </h1>
        <dl className="pt-reads">
          {[
            whenReady(d, read.memory, 'workspaces'),
            whenReady(d, read.load, 'week', 'todos'),
            whenReady(d, read.free, 'week', 'todos'),
            whenReady(d, read.due, 'todos'),
            whenReady(d, read.done, 'todos'),
            whenReady(d, read.practice, 'prep'),
          ].map((r) => (
            <Leader key={r.id} r={r} />
          ))}
        </dl>
        {urgent.length > 0 ? (
          <div className="pt-alert" role="region" aria-label="Priority">
            <div className="pt-alert-head">
              <Icon name="alert" size={34} />
              <h2>Priority</h2>
            </div>
            <i className="pt-hazard" aria-hidden />
            <ul>
              {urgent.map((t) => (
                <UrgentRow key={t.id} d={d} hub={hub} t={t} />
              ))}
            </ul>
          </div>
        ) : (
          <p className="pt-calm">{todoWait ?? 'No priority to dos.'}</p>
        )}
      </section>

      <section className="pt-todos" aria-label="To dos">
        <header>
          <h2>{name ? `${name} to dos` : 'To dos'}</h2>
          <AddTodo d={d} hub={hub} inputRef={field} />
        </header>
        <div className="pt-scroll">
          <ul>
            {rest.map((t) => (
              <TodoRow key={t.id} d={d} hub={hub} t={t} />
            ))}
            {rest.length === 0 && <li className="pt-quiet">{todoWait ?? 'Nothing open here.'}</li>}
          </ul>
          {done.length > 0 && (
            <>
              <h3>Done today</h3>
              <ul>
                {done.map((t) => (
                  <TodoRow key={t.id} d={d} hub={hub} t={t} />
                ))}
              </ul>
            </>
          )}
        </div>
        <figure className="pt-tokens">
          <figcaption>Tokens, 14 days</figcaption>
          <div>
            {v.tokens14d.map((t, i) => (
              <span key={i} title={`${t}K on ${dates[i].date}`} data-now={i === v.tokens14d.length - 1 || undefined} style={{ height: `${(t / max) * 100}%` }} />
            ))}
          </div>
          <p>{waiting(d, 'models') ?? (v.tokens14d.length ? `Most in a day, ${Math.max(...v.tokens14d)}K` : 'No tokens yet.')}</p>
        </figure>
      </section>

      <div className="pt-ahead">
        <Sec title={v.pickedEvent ? 'Event' : 'Next event'}>
          <EventPanel d={d} hub={hub} />
        </Sec>
        <Sec title="Deadlines">
          <ul className="pt-lines">
            {weekWait && <li className="pt-quiet">{weekWait}</li>}
            {open.filter(isLate).map((t) => (
              <li key={t.id} className="pt-line">
                <span>{t.text}</span>
                <i aria-hidden />
                <b className="pt-hotb">{whenWords(t.when)}</b>
              </li>
            ))}
            {duesSoon(d.state.data.dues, v.now.iso).map((x) => (
              <li key={`${x.path}${x.line}`}>
                <button type="button" title={`Open ${x.path}`} onClick={() => openDue(d, hub, x.path)}>
                  <span>{x.what === x.from ? x.what : `${x.what}, ${x.from}`}</span>
                  <i aria-hidden />
                  <span>
                    <DueSign days={x.days} still />
                  </span>
                </button>
              </li>
            ))}
            {deadlines.map((e) => (
              <li key={eventKey(e)} className="pt-line">
                <span>{e.title}</span>
                <i aria-hidden />
                <span className="pt-num">
                  {DAY[e.day]} {clock12(e.start)}
                </span>
              </li>
            ))}
          </ul>
        </Sec>
        <Sec title="Week load">
          {weekWait && <p className="pt-quiet">{weekWait}</p>}
          <ul className="pt-load" hidden={!!weekWait}>
            {v.weekLoad.map((x, i) => (
              <li key={x.label} data-today={i === v.now.day || undefined}>
                <span>{DAY[i]}</span>
                <span className="pt-cells" aria-hidden>
                  {Array.from({ length: CELLS }, (_, k) => (
                    <i key={k} data-on={k < loadCells(x.hours) || undefined} />
                  ))}
                </span>
                <span className={x.hours > 16 ? 'pt-warn' : undefined}>{x.hours} h</span>
              </li>
            ))}
          </ul>
        </Sec>
        {review && (
          <Sec title="Review">
            <div className="pt-pair">
              <span>
                {review.problem} <b className={isLate({ when: review.due }) ? 'pt-hotb' : 'pt-num'}>{whenWords(review.due)}</b>
              </span>
              <span className="pt-btns">
                {(!d.live || review.slug) && (
                  <button type="button" className="pt-btn" onClick={() => (d.live ? openProblem(d, review) : d.doAct('Opened', `${review.problem} on LeetCode`))}>
                    Open ↗
                  </button>
                )}
                <button type="button" className="pt-btn" onClick={() => d.go('prep')}>
                  All reviews
                </button>
              </span>
            </div>
          </Sec>
        )}
      </div>
    </div>
  )
}

/** An urgent to do: its two likely actions in words, the rest as icons. */
function UrgentRow({ d, hub, t }: { d: Demo; hub: Hub; t: Todo }) {
  const [edit, setEdit] = useState(false)
  if (edit)
    return (
      <li>
        <EditTodo hub={hub} t={t} onClose={() => setEdit(false)} />
      </li>
    )
  return (
    <li>
      <span>
        {t.text}
        <small>
          {whenWords(t.when)}, {t.length}
        </small>
      </span>
      <IconBtn icon="edit" label={`Edit ${t.text}`} onClick={() => setEdit(true)} />
      <AskBtn label={`Delete ${t.text}`} onYes={() => hub.deleteTodo(t)} />
      <button type="button" className="pt-btn" aria-label={`Start focus on ${t.text}`} onClick={() => hub.focusOn(t)}>
        Start
      </button>
      <button type="button" className="pt-btn" aria-label={`Done: ${t.text}`} onClick={() => d.toggleTodo(t.id)}>
        Done
      </button>
    </li>
  )
}

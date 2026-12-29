// Terminal: Today. One thin line shows how much of the day is over; the to dos in the order to do them; what is next and the
// hours of the week; and the workspaces, practice and the music at the right.

import { useRef } from 'react'
import { useKeys } from '../../kit/keys'
import { loadOf } from '../../kit/hubLive'
import { Clock } from './Clock'
import { wait } from './ctx'
import { FROM, TO } from './dots'
import { inOrder, span, wsColor } from './helpers'
import { duesSoon, openDue } from '../../kit/dues'
import { DueSign } from '../../kit/DueSign'
import { AddTodo, NextPanel, Panel, Playing, PracticePanel, Row, Tear, TodoRow, WeekPanel, type Ctx } from './parts'

export function TodayPage({ ctx }: { ctx: Ctx }) {
  const { d, todos, hub } = ctx
  const { v } = hub
  const field = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => field.current?.focus() })
  const whole = (d.state.data.allDay ?? []).filter((e) => e.day === v.now.day).map((e) => e.title)
  const over = Math.round(Math.max(0, Math.min(1, (v.now.hour - FROM) / (TO - FROM))) * 100)
  const done = todos.filter((t) => t.done).length
  const loading = wait(ctx, 'todos')
  const rough = todos.some((t) => !t.done && t.when === 'Today' && !t.length)
  return (
    <div className="ex-today">
      <section className="ex-dayline" aria-label="The day">
        <h1>{v.now.dateLong}</h1>
        <span className="dim">
          {wait(ctx, 'week', 'todos') ?? `${over}% of the day is over, ${span(v.freeTime.freeMin)} free, ${rough ? 'about ' : ''}${span(v.freeTime.dueMin)} of to dos due`}
          {whole.length > 0 ? `, all day: ${whole.join(', ')}` : loadOf(d, 'week') === 'ready' && ', no all-day events'}
        </span>
        <Clock time={v.now.time} />
        <div className="ln" role="progressbar" aria-label="Day so far" aria-valuemin={0} aria-valuemax={100} aria-valuenow={over}>
          <i style={{ width: `${over}%` }} />
        </div>
      </section>

      <Panel name="To do" label="To dos" focal className="ex-list" right={loading ?? <><Tear value={done}>{done}</Tear> of {todos.length} done</>}>
        <AddTodo ctx={ctx} inputRef={field} hint="Add a to do: title #research fri 90m" />
        <ul className="ex-todos">
          {inOrder(todos, v.now.day).map((t) => (
            <TodoRow key={t.id} ctx={ctx} t={t} />
          ))}
          {!todos.length && <li className="dim">{loading ?? 'No to dos. Press A to add one'}</li>}
        </ul>
      </Panel>

      <div className="ex-col">
        <NextPanel ctx={ctx} />
        <DuesPanel ctx={ctx} />
        <WeekPanel ctx={ctx} className="grow" />
      </div>

      <div className="ex-col">
        <Panel name="Workspaces">
          {!hub.workspaces.length && <p className="dim">{wait(ctx, 'workspaces') ?? 'No workspaces yet'}</p>}
          {hub.workspaces.map((w) => (
            <button key={w.id} type="button" className="ex-row go" title={`ws ${ctx.tag(w.id)}`} style={wsColor(w.id)} onClick={() => ctx.run(`ws ${ctx.tag(w.id)}`)}>
              <span className="t">
                <i className="sq" data-on={w.word === 'Live' || w.word === 'Mixed' || undefined} aria-hidden />
                {w.name}
              </span>
              <span className="m">{w.todos.filter((t) => !t.done).length} to do</span>
            </button>
          ))}
        </Panel>
        <PracticePanel ctx={ctx}>{v.prep.nextMock && <Row k="Next mock">{v.prep.nextMock}</Row>}</PracticePanel>
        <Panel name="Now playing" className="grow">
          <Playing ctx={ctx} />
        </Panel>
      </div>
    </div>
  )
}

/** What Notes says is due soon; a click opens the page it is written on. */
function DuesPanel({ ctx }: { ctx: Ctx }) {
  const { d, hub } = ctx
  const list = duesSoon(d.state.data.dues, hub.v.now.iso)
  if (!list.length) return null
  return (
    <Panel name="Due" label="Due, from Notes" right="from Notes" className="ex-due">
      {list.map((x) => (
        <button key={`${x.path}${x.line}`} type="button" className="due" title={`Open ${x.path}`} onClick={() => openDue(d, hub, x.path)}>
          <span className="tt">
            <b>{x.what}</b>
            <span>{x.from === x.what ? x.when : `${x.from}, ${x.when}`}</span>
          </span>
          <DueSign days={x.days} />
        </button>
      ))}
    </Panel>
  )
}

// Cyber code: Today. The day tape across the top, filled to now; the to dos as numbered lines; what is next, what is
// due and the week as block meters beside them.

import { useRef, useState } from 'react'
import { eventKey } from '../../demo'
import { loadOf } from '../../kit/hubLive'
import { useKeys } from '../../kit/keys'
import { CELLS, DAY, loadCells } from '../../kit/rules'
import { nameRoom, nameStyle } from '../../kit/strip'
import { dueText, isLate } from '../../kit/todo'
import { Ascii, Levels } from './fx'
import { along, hourTick, slug, span, whenText } from './helpers'
import { wait } from './ctx'
import { AddTodo, Bar, Cmd, EventLines, Frame, Head, Practice, Tear, TodoLine, type Ctx } from './parts'

const FROM = 8
const TO = 22

function Tape({ ctx }: { ctx: Ctx }) {
  const { v, events } = ctx.hub
  const now = v.now.hour
  const today = events.filter((e) => e.day === v.now.day)
  const next = today.filter((e) => e.start > now).sort((a, b) => a.start - b.start)[0]
  const pct = (h: number) => `${along(h, FROM, TO) * 100}%`
  const times = (e: (typeof today)[number]) => `${e.end <= now ? '// ' : ''}${hourTick(e.start)} to ${hourTick(e.end)}`
  // A letter is 7.8 px, the next event's 9.6, on a strip at least 730 px wide.
  const names = nameRoom(today, (h) => along(h, FROM, TO), (e) => (Math.max(times(e).length * 7.8, e.title.length * (e === next ? 9.6 : 7.8)) + 14) / 730)
  return (
    <div className="cc-tape">
      <div className="track">
        <span className="gone" role="progressbar" aria-label="Day so far" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(along(now, FROM, TO) * 100)} style={{ width: pct(now) }}>
          <Ascii scene="flow" />
        </span>
        {today.map((e) => {
          const past = e.end <= now
          const key = eventKey(e)
          const done = ctx.d.state.eventDone[key]
          return (
            <button
              key={key}
              type="button"
              className="ev"
              data-past={past || done || undefined}
              data-next={e === next || undefined}
              aria-pressed={ctx.d.state.pickedEvent === key}
              style={nameStyle(names.get(e)!)}
              onClick={() => ctx.run(ctx.d.state.pickedEvent === key ? 'event off' : `event ${events.indexOf(e) + 1}`)}
            >
              <span className="t">{times(e)}</span>
              <span className={`n${done ? ' dn' : ''}`}>{e.title}</span>
            </button>
          )
        })}
        {today.map((e) => (
          <i key={eventKey(e)} className="blk" data-past={e.end <= now || undefined} data-next={e === next || undefined} style={{ left: pct(e.start), width: `calc(${pct(e.end)} - ${pct(e.start)})` }} />
        ))}
        <span className="head" data-late={along(now, FROM, TO) > 0.9 || undefined} style={{ left: pct(now) }}>
          <b>now</b>
        </span>
      </div>
      <div className="scale" aria-hidden>
        {Array.from({ length: TO - FROM + 1 }, (_, i) => (
          <span key={i} style={{ left: pct(FROM + i) }}>
            {hourTick(FROM + i)}
          </span>
        ))}
      </div>
    </div>
  )
}

function Due({ ctx }: { ctx: Ctx }) {
  const { v, events } = ctx.hub
  const late = ctx.todos.filter((t) => !t.done && isLate(t))
  const now = v.now.day
  // A weekday already past names the one in the next week.
  const day = (w: string) => (w === 'Today' ? now : DAY.indexOf(w) < 0 ? -1 : DAY.indexOf(w) + (DAY.indexOf(w) < now ? 7 : 0))
  const rows = [
    ...events.filter((e) => e.kind === 'deadline').map((e) => ({ key: eventKey(e), text: e.title, day: e.day, when: `${DAY[e.day]} ${hourTick(e.start)}` })),
    ...ctx.todos.filter((t) => !t.done && day(t.when) >= 0).map((t) => ({ key: t.id, text: t.text, day: day(t.when), when: t.when })),
  ].sort((a, b) => a.day - b.day)
  const review = v.reviews.filter((r) => !r.reviewed).sort((a, b) => Number(isLate({ when: b.due })) - Number(isLate({ when: a.due })))[0]
  return (
    <Frame tag="DUE" label="Deadlines" className="cc-due">
      <Head title="deadlines" />
      <ul className="rows">
        {late.map((t) => (
          <li key={t.id}>
            <span>{t.text}</span>
            <span className="hot">{whenText(t.when)}</span>
          </li>
        ))}
        {rows.map((r) => (
          <li key={r.key}>
            <span>{r.text}</span>
            <span className="com">{r.when}</span>
          </li>
        ))}
        {!late.length && !rows.length && <li className="com">{wait(ctx, 'todos', 'week') ?? '// nothing due'}</li>}
      </ul>
      <div className="rev">
        <h2>review</h2>
        {review ? (
          <>
            <div>
              {review.problem} <span className={isLate({ when: review.due }) ? 'hot' : 'com'}>{isLate({ when: review.due }) ? review.due : dueText(review.due)}</span>
            </div>
            <div className="cc-cmds">
              <Cmd ctx={ctx} cmd={`lc open ${slug(review.problem)}`} text="open ↗" label={`Open ${review.problem} on LeetCode`} />
              <Cmd ctx={ctx} cmd="prep" />
            </div>
          </>
        ) : (
          <div className="com">{wait(ctx, 'prep') ?? '// nothing to review'}</div>
        )}
      </div>
    </Frame>
  )
}

export function TodayPage({ ctx }: { ctx: Ctx }) {
  const { d, todos, hub } = ctx
  const { v } = hub
  const [editing, setEditing] = useState<string | null>(null)
  const field = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => field.current?.focus() })
  const np = v.nowPlaying
  const whole = (d.state.data.allDay ?? []).filter((e) => e.day === v.now.day).map((e) => e.title)
  const due = todos.filter((t) => !t.done && t.when === 'Today')
  const open = todos.filter((t) => !t.done)
  const done = todos.filter((t) => t.done)
  const line = (t: (typeof todos)[number]) => <TodoLine key={t.id} ctx={ctx} t={t} editing={editing === t.id} onEdit={(on) => setEditing(on ? t.id : null)} />
  return (
    <div className="cc-today">
      <Frame tag="TODAY" label="The day" focal className="cc-day">
        <div className="cc-dayhead">
          <div>
            <h1 className="cc-h1">{v.now.dateLong}</h1>
            <div className="com">
              // {v.now.weekRange}
              {whole.length > 0 ? `, all day: ${whole.join(', ')}` : loadOf(d, 'week') === 'ready' && ', no all-day events'}
            </div>
          </div>
          <div className="r">
            <span className="cc-clock">{v.now.time}</span>
            <span>
              {wait(ctx, 'week', 'todos') ?? (
                <>
                  {span(v.freeTime.freeMin)} free, {due.some((t) => !t.length) && '~'}
                  {span(v.freeTime.dueMin)} of to dos due
                </>
              )}
            </span>
          </div>
        </div>
        <Tape ctx={ctx} />
      </Frame>

      <Frame tag="TO DO" label="To dos" className="cc-list">
        <Head title="to dos">
          <span className="com">
            {wait(ctx, 'todos') ?? (
              <>
                // <Tear value={done.length}>{done.length}</Tear> of {todos.length} done
              </>
            )}
          </span>
        </Head>
        <ol className="cc-todos">
          {open.map(line)}
          {done.length > 0 && <li className="com sec">// done today</li>}
          {done.map(line)}
        </ol>
        <AddTodo ctx={ctx} inputRef={field} />
      </Frame>

      <div className="cc-side">
        <Frame tag="NEXT" label={v.pickedEvent ? 'Event' : 'Next event'}>
          <EventLines ctx={ctx} />
        </Frame>
        <Due ctx={ctx} />
      </div>

      <div className="cc-side">
        <Frame tag="WEEK" label="Week load">
          <Head title="week load" />
          {wait(ctx, 'week', 'todos') && <div className="com">{wait(ctx, 'week', 'todos')}</div>}
          <ul className="cc-load">
            {(wait(ctx, 'week', 'todos') ? [] : v.weekLoad).map((x, i) => (
              <li key={x.label} data-today={i === v.now.day || undefined}>
                <span className="k">{x.label.toLowerCase()}</span>
                {/* Each of the 12 cells is a character and a half wide. */}
                <Bar share={loadCells(x.hours) / CELLS} cells={CELLS * 1.5} className={x.hours > 16 ? 'hot' : i === v.now.day ? 'nx' : ''} />
                <span className={x.hours > 16 ? 'hot' : ''}>{x.text}</span>
              </li>
            ))}
          </ul>
        </Frame>
        <Frame tag="BOXES" label="Workspaces">
          <ul className="rows">
            {!hub.workspaces.length && <li className="com">{wait(ctx, 'workspaces') ?? '// no workspaces'}</li>}
            {hub.workspaces.map((w) => (
              <li key={w.id}>
                <button type="button" className="cc-line" title={`ws ${ctx.tag(w.id)}`} onClick={() => ctx.run(`ws ${ctx.tag(w.id)}`)}>
                  <span className={w.word === 'Live' || w.word === 'Mixed' ? 'osd' : 'com'}>{w.word === 'Live' ? '■' : w.word === 'Mixed' ? '◧' : '□'} </span>
                  {w.name}
                </button>
                <span className="com">
                  {w.word.toLowerCase()}, {w.todos.filter((t) => !t.done).length} to do
                </span>
              </li>
            ))}
          </ul>
        </Frame>
        <Frame tag="LC" label="Practice">
          <Practice ctx={ctx} cells={10} />
        </Frame>
        <Frame tag="AUDIO" label="Now playing">
          {d.live && !np.title ? (
            <div className="com">// nothing playing</div>
          ) : (
            <>
              <div className="cc-kv">
                <span className="str">"{np.title}"</span> <span className="com">{np.artist}</span>
              </div>
              <Levels playing={np.playing} />
              <div className="cc-kv">
                {np.pos} <Bar share={np.progress} cells={22} /> {np.length}
              </div>
            </>
          )}
          <div className="cc-cmds">
            <Cmd ctx={ctx} cmd="prev" label="Previous track" />
            <Cmd ctx={ctx} cmd={np.playing ? 'pause' : 'play'} />
            <Cmd ctx={ctx} cmd="next" label="Next track" />
            {d.live && !np.title && <Cmd ctx={ctx} cmd="spotify" label="Open Spotify" />}
          </div>
        </Frame>
      </div>
    </div>
  )
}

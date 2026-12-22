// Cyber code: Today. The day tape across the top, the to dos as numbered lines, the week as block meters and the
// music as a small object with its transport.

import { useState, type FormEvent } from 'react'
import { parseTask } from '../../../tasks/parse'
import { along, bar, hourTick, wsColor } from './helpers'
import { Cmd, Frame, KV, Tear, type Ctx } from './parts'

const FROM = 8
const TO = 22

function Tape({ ctx }: { ctx: Ctx }) {
  const { now, week } = ctx.d.view
  const events = week.events.filter((e) => e.day === 0)
  const next = events.filter((e) => e.start > now.hour).sort((a, b) => a.start - b.start)[0]
  const pct = (h: number) => `${along(h, FROM, TO) * 100}%`
  return (
    <div className="cc-tape">
      <div className="track" role="list" aria-label="Today's events">
        <span className="gone" style={{ width: pct(now.hour) }} />
        {events.map((e) => {
          const past = e.end <= now.hour
          return (
            <div key={`${e.start}${e.title}`} role="listitem" className="ev" data-past={past || undefined} data-next={e === next || undefined} style={{ ...wsColor(e.ws), left: pct(e.start) }}>
              <span className="t">
                {past && '// '}
                {hourTick(e.start)} to {hourTick(e.end)}
              </span>
              <span className="n">{e.title}</span>
            </div>
          )
        })}
        {events.map((e) => (
          <i key={`${e.start}b`} className="blk" data-past={e.end <= now.hour || undefined} style={{ ...wsColor(e.ws), left: pct(e.start), width: `calc(${pct(e.end)} - ${pct(e.start)})` }} />
        ))}
        <span className="head" style={{ left: pct(now.hour) }}>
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

function Add({ ctx }: { ctx: Ctx }) {
  const [text, setText] = useState('')
  const boxes = ctx.d.view.workspaces.map((w, i) => ({ id: i + 1, name: w.name }))
  const p = text.trim() ? parseTask(text, boxes, ctx.d.view.now.iso) : null
  const read = !p
    ? ''
    : p.ok
      ? [p.task.node_id && boxes[p.task.node_id - 1].name, p.task.due && new Date(`${p.task.due}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), p.task.minutes && `${p.task.minutes} min`, p.task.importance === 3 && 'high', p.task.importance === 1 && 'low'].filter(Boolean).join(', ')
      : p.error
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!p?.ok) return
    ctx.run(`add ${text.trim()}`)
    setText('')
  }
  return (
    <form className="cc-add" onSubmit={submit}>
      <span className="gut">+</span>
      <label className="k" htmlFor="cc-add">
        add
      </label>
      <input id="cc-add" value={text} autoComplete="off" spellCheck={false} onChange={(e) => setText(e.target.value)} />
      <span className={p && !p.ok ? 'hot' : 'com'} role="status">
        {read}
      </span>
      <button type="submit" className="cc-cmd" disabled={!p?.ok}>
        <i aria-hidden>↵ </i>add
      </button>
    </form>
  )
}

export function TodayPage({ ctx }: { ctx: Ctx }) {
  const { d, run, todos } = ctx
  const v = d.view
  const np = v.nowPlaying
  const maxH = Math.max(8, ...v.weekLoad.map((x) => x.hours))
  const [on, off] = bar(np.progress, 30)
  return (
    <div className="cc-today">
      <Frame tag="TODAY" label="The day" focal className="cc-day">
        <div className="cc-dayhead">
          <div>
            <h1 className="cc-h1">{v.now.dateLong}</h1>
            <div className="com">
              // {v.now.weekLabel.toLowerCase()}, {v.now.weekRange}
            </div>
          </div>
          <div className="r">
            <span className="cc-clock">{v.now.time}</span>
            <span>{v.freeTime.text}</span>
          </div>
        </div>
        <Tape ctx={ctx} />
      </Frame>
      <Frame tag="TO DO" label="To dos">
        <div className="cc-head">
          <h2>to dos</h2>
          <span className="com">
            // <Tear value={v.doneCount.done}>{v.doneCount.done}</Tear> of {v.doneCount.total} done
          </span>
        </div>
        <ol className="cc-todos">
          {todos.map((t) => {
            const timing = v.focus.running && v.focus.what === t.text
            return (
              <li key={t.id} style={wsColor(t.ws)}>
                <button type="button" className="cc-line" role="checkbox" aria-checked={t.done} aria-label={t.text} onClick={() => run(`done ${t.n}`)}>
                  <span className="gut">{t.n}</span>
                  <span className="wc">{t.done ? '[x]' : '[ ]'}</span>
                  <span className={t.done ? 'dn' : ''}>{t.text}</span>
                </button>
                <span className="wc">#{t.wsName.toLowerCase()}</span>
                <span className="num">{t.length}</span>
                <span className={t.urgent && !t.done ? 'hot' : 'com'}>{t.when}</span>
                {timing ? <span className="osd">▶ {v.focus.left}</span> : t.done ? <span /> : <Cmd ctx={ctx} cmd={`timer ${t.n}`} label={`Start the focus timer on ${t.text}`} />}
              </li>
            )
          })}
        </ol>
        <Add ctx={ctx} />
      </Frame>
      <div className="cc-side">
        <Frame tag="WEEK" label="Week load">
          <div className="cc-head">
            <h2>week load</h2>
          </div>
          <ul className="cc-load">
            {v.weekLoad.map((x, i) => {
              const [a, b] = bar(x.hours / maxH, 33)
              return (
                <li key={x.label} data-today={i === 0 || undefined}>
                  <span className="k">{x.label.toLowerCase()}</span>
                  <span>
                    <span className={x.hot ? 'hot' : i === 0 ? 'nx' : ''}>{a}</span>
                    <span className="off">{b}</span>
                  </span>
                  <span className="num">{x.text}</span>
                </li>
              )
            })}
          </ul>
        </Frame>
        <Frame tag="AUDIO" label="Now playing" className="cc-audio">
          <div className="cc-osd">{np.playing ? 'PLAY ▶' : 'PAUSE ❚❚'}</div>
          <KV k="track">
            <span className="str">"{np.title}"</span>
          </KV>
          <KV k="by">
            <span className="str">"{np.artist}, {np.album}"</span>
          </KV>
          <div className="prog">
            <span className="num">{np.pos}</span>
            <span aria-hidden>
              {on}
              <span className="off">{off}</span>
            </span>
            <span className="num">{np.length}</span>
          </div>
          <div className="cc-cmds">
            <Cmd ctx={ctx} cmd="prev" label="Previous track" />
            <Cmd ctx={ctx} cmd={np.playing ? 'pause' : 'play'} />
            <Cmd ctx={ctx} cmd="next" label="Next track" />
          </div>
        </Frame>
      </div>
    </div>
  )
}


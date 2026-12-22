// Cyber mono, Today: the day as a tape. What has played is dithered, the next event is solid, now is the red head.

import { useState, type FormEvent } from 'react'
import type { Demo } from '../../useDemo'
import { DAY_FROM, DAY_TO, along, clock12 } from './helpers'
import { Due, Frame, Head, Meter } from './parts'
import { Tear } from './tear'

const pct = (h: number) => along(h, DAY_FROM, DAY_TO) * 100

function Tape({ d }: { d: Demo }) {
  const now = d.view.now
  const events = d.view.week.events.filter((e) => e.day === 0).sort((a, b) => a.start - b.start)
  const next = events.find((e) => e.start > now.hour)
  const hours = Array.from({ length: DAY_TO - DAY_FROM + 1 }, (_, i) => DAY_FROM + i)
  return (
    <div className="cm-tape">
      <ul className="cm-track" aria-label="Today's events">
        <li className="cm-played" aria-hidden style={{ width: `${pct(now.hour)}%` }} />
        {next && (
          <li className="cm-gap" aria-hidden style={{ left: `${pct(now.hour)}%`, width: `${pct(next.start) - pct(now.hour)}%` }}>
            <span>Free</span>
          </li>
        )}
        {events.map((e) => (
          <li
            key={`${e.start}${e.title}`}
            className="cm-ev"
            data-past={e.end <= now.hour || undefined}
            data-next={e === next || undefined}
            style={{ left: `${pct(e.start)}%`, width: `${pct(e.end) - pct(e.start)}%` }}
          >
            <span className="cm-ev-label">
              <span className="cm-px">
                {clock12(e.start)} to {clock12(e.end)}
              </span>
              <span className="cm-ev-title">{e.title}</span>
            </span>
          </li>
        ))}
        <li className="cm-now" aria-hidden style={{ left: `${pct(now.hour)}%` }}>
          <span>Now</span>
        </li>
      </ul>
      <div className="cm-scale" aria-hidden>
        {hours.map((h) => (
          <span key={h} style={{ left: `${pct(h)}%` }}>
            {h % 3 === 2 ? clock12(h).replace(':00', '') : ''}
          </span>
        ))}
      </div>
    </div>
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
    <form className="cm-add" onSubmit={submit}>
      <label htmlFor="cm-add-input">New to do</label>
      <input id="cm-add-input" className="cm-input" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="cm-btn" disabled={!text.trim()}>
        Add
      </button>
    </form>
  )
}

export function TodayPage({ d }: { d: Demo }) {
  const now = d.view.now
  const np = d.view.nowPlaying
  const dc = d.view.doneCount
  const load = d.view.weekLoad
  const maxH = Math.max(6, ...load.map((x) => x.hours))
  const total = Math.round(load.reduce((n, x) => n + x.hours, 0) * 10) / 10
  const gone = along(now.hour, DAY_FROM, DAY_TO)
  return (
    <div className="cm-today">
      <Frame label="The day" spine={`${Math.round(gone * 100)}% of the day gone`} share={gone} focal className="cm-day">
        <div className="cm-day-head">
          <h1 className="cm-h1">{now.dateLong}</h1>
          <span className="cm-px cm-day-free">{d.view.freeTime.text}</span>
        </div>
        <Tape d={d} />
      </Frame>
      <Frame label="To dos" spine={`${dc.done} of ${dc.total} done`} share={dc.done / dc.total} className="cm-todos">
        <Head n="01" title="To dos" />
        <AddTodo d={d} />
        <ul className="cm-list cm-todo-list">
          {d.view.todos.map((t) => (
            <li key={t.id} className="cm-todo" data-done={t.done || undefined}>
              <button type="button" className="cm-check" role="checkbox" aria-checked={t.done} aria-label={`Done: ${t.text}`} onClick={() => d.toggleTodo(t.id)} />
              <span className="cm-todo-text">{t.text}</span>
              <i className="cm-lead" aria-hidden />
              <span className="cm-soft">{t.wsName}</span>
              <span className="cm-px cm-r">{t.length}</span>
              <span className="cm-r">
                <Due when={t.when} urgent={t.urgent && !t.done} />
              </span>
              <button type="button" className="cm-btn cm-btn-icon" disabled={t.done} aria-label={`Start focus timer on ${t.text}`} onClick={() => d.startTodo(t.id)}>
                ▶
              </button>
            </li>
          ))}
        </ul>
      </Frame>
      <div className="cm-side">
        <Frame label="Week load" spine={`${total} h this week`} share={0} className="cm-load">
          <Head n="02" title="Week load" />
          <ul className="cm-list cm-load-list">
            {load.map((x, i) => (
              <li key={x.label} data-today={i === 0 || undefined}>
                <span>{x.label}</span>
                <Meter share={x.hours / maxH} hot={x.hot} />
                <span className="cm-px cm-r">{x.text}</span>
              </li>
            ))}
          </ul>
        </Frame>
        <Frame label="Now playing" spine={np.playing ? 'Playing' : 'Paused'} share={np.playing ? 1 : 0} className="cm-play">
          <Head n="03" title="Now playing" />
          <div>
            <div className="cm-play-title">
              <Tear value={np.title}>{np.title}</Tear>
            </div>
            <div className="cm-soft">
              {np.artist}, {np.album}
            </div>
          </div>
          <Meter share={np.progress} />
          <div className="cm-play-row">
            <span className="cm-px">
              {np.pos} / {np.length}
            </span>
            <button type="button" className="cm-btn cm-btn-icon" aria-label="Previous track" onClick={d.prevTrack}>
              ◀◀
            </button>
            <button type="button" className="cm-btn cm-btn-icon" aria-label={np.playing ? 'Pause' : 'Play'} onClick={d.togglePlay}>
              {np.playing ? '❚❚' : '▶'}
            </button>
            <button type="button" className="cm-btn cm-btn-icon" aria-label="Next track" onClick={d.nextTrack}>
              ▶▶
            </button>
          </div>
        </Frame>
      </div>
    </div>
  )
}

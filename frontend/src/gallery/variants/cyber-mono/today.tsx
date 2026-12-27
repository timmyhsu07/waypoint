// Cyber mono, Today: the day as a tape. What has played is dithered, the next event is solid, now is the marked head.

import { useRef } from 'react'
import { dayEvents, eventKey } from '../../demo'
import { loadOf } from '../../kit/hubLive'
import { useKeys } from '../../kit/keys'
import { DAY } from '../../kit/rules'
import { blockOf, nameRoom, nameStyle } from '../../kit/strip'
import { isLate } from '../../kit/todo'
import { PlayedTape, Spare } from './fx'
import { DAY_FROM, DAY_TO, along, clock12, hour12, orWait } from './helpers'
import { AddTodo, Due, EventPanel, Frame, Head, Lead, Load, Practice, TodoRow, Waiting, type PageProps } from './parts'

const at = (h: number) => along(h, DAY_FROM, DAY_TO)
const pct = (h: number) => at(h) * 100
const times = (e: { start: number; end: number }) => `${clock12(e.start)} to ${clock12(e.end)}`

function Tape({ d, hub }: PageProps) {
  const now = d.view.now
  const events = hub.events.filter((e) => e.day === now.day).sort((a, b) => a.start - b.start)
  const next = events.find((e) => e.start > now.hour)
  // The time is 8.5 px a letter and the title 8, the next event's 12, on a strip at least 740 px wide.
  const names = nameRoom(events, at, (e) => (Math.max(times(e).length * 8.5, e.title.length * (e === next ? 12 : 8)) + 14) / 740)
  const gone = at(now.hour)
  const played = events.filter((e) => e.start < now.hour).map((e) => ({ from: at(e.start) / gone, to: Math.min(1, at(e.end) / gone) }))
  const hours = Array.from({ length: DAY_TO - DAY_FROM + 1 }, (_, i) => DAY_FROM + i)
  return (
    <div className="cm-tape">
      <ul className="cm-track" aria-label="Today's events">
        <li className="cm-played" aria-hidden style={{ width: `${pct(now.hour)}%` }}>
          <PlayedTape busy={played} />
        </li>
        {next && (
          <li className="cm-gap" aria-hidden style={{ left: `${pct(now.hour)}%`, width: `${pct(next.start) - pct(now.hour)}%` }}>
            {/* A short gap has no room for the word. */}
            {pct(next.start) - pct(now.hour) > 7 && <span>Free</span>}
          </li>
        )}
        {events.map((e) => {
          const key = eventKey(e)
          const box = blockOf(e, at)
          return (
            <li
              key={key}
              className="cm-ev"
              data-past={e.end <= now.hour || undefined}
              data-next={e === next || undefined}
              data-done={d.state.eventDone[key] || undefined}
              style={{ left: `${box.left * 100}%`, width: `${box.width * 100}%` }}
            >
              <button type="button" aria-pressed={d.state.pickedEvent === key} onClick={() => d.pickEvent(d.state.pickedEvent === key ? null : key)}>
                <span className="cm-ev-label" style={nameStyle(names.get(e)!, box)}>
                  <span className="cm-px">{times(e)}</span>
                  <span className="cm-ev-title">{e.title}</span>
                </span>
              </button>
            </li>
          )
        })}
        <li className="cm-now" data-late={at(now.hour) > 0.9 || undefined} aria-hidden style={{ left: `${pct(now.hour)}%` }}>
          <span>Now</span>
        </li>
      </ul>
      <div className="cm-scale" aria-hidden>
        {hours.map((h) => (
          <span key={h} style={{ left: `${pct(h)}%` }}>
            {h % 3 === 2 ? hour12(h) : ''}
          </span>
        ))}
      </div>
    </div>
  )
}

export function TodayPage({ d, hub }: PageProps) {
  const { v } = hub
  const now = v.now
  const field = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => field.current?.focus() })
  const allDay = dayEvents(d.state, new Date(d.state.data.now)).allDay.map((e) => e.title)
  const open = hub.todos.filter((t) => !t.done)
  const done = hub.todos.filter((t) => t.done)
  const gone = along(now.hour, DAY_FROM, DAY_TO)
  const guessed = open.some((t) => t.when === 'Today' && !t.length)
  const deadlines = hub.events.filter((e) => e.kind === 'deadline').sort((a, b) => a.day - b.day || a.start - b.start)
  const review = v.reviews.filter((r) => !r.reviewed).sort((a, b) => Number(isLate({ when: b.due })) - Number(isLate({ when: a.due })))[0]
  return (
    <div className="cm-today">
      <Frame label="The day" spine={`${Math.round(gone * 100)}% of the day gone`} share={gone} focal className="cm-day">
        <div className="cm-day-head">
          <h1 className="cm-h1">{now.dateLong}</h1>
          {allDay.length > 0 ? (
            <span className="cm-soft cm-clip">All day: {allDay.join(', ')}</span>
          ) : (
            loadOf(d, 'week') === 'ready' && <span className="cm-soft">No all-day events</span>
          )}
          <span className="cm-px cm-day-free">{orWait(d, 'week', 'your day', guessed ? v.freeTime.text.replace(', ', ', ~') : v.freeTime.text)}</span>
        </div>
        <Tape d={d} hub={hub} />
      </Frame>
      <Frame label="To dos" spine={`${done.length} of ${hub.todos.length} done`} share={done.length / hub.todos.length} className="cm-todos">
        <Head n="01" title="To dos" />
        <AddTodo d={d} hub={hub} inputRef={field} />
        <div className="cm-todo-scroll">
          <Waiting d={d} group="todos" what="to dos">
            {open.length === 0 && <p className="cm-soft">Nothing to do</p>}
          </Waiting>
          <ul className="cm-list cm-todo-list">
            {open.map((t) => (
              <TodoRow key={t.id} d={d} hub={hub} t={t} />
            ))}
          </ul>
          {done.length > 0 && (
            <>
              <h3 className="cm-h3">Done today</h3>
              <ul className="cm-list cm-todo-list">
                {done.map((t) => (
                  <TodoRow key={t.id} d={d} hub={hub} t={t} />
                ))}
              </ul>
            </>
          )}
        </div>
      </Frame>
      <Frame label="What comes" spine={v.pickedEvent ? 'Picked event' : 'Next'} share={v.pickedEvent ? 1 : 0} className="cm-coming">
        <Head n="02" title={v.pickedEvent ? 'Event' : 'Next event'} />
        <EventPanel d={d} hub={hub} />
        <Head n="03" title="Deadlines" />
        <ul className="cm-list cm-pairs">
          {open.filter(isLate).map((t) => (
            <li key={t.id}>
              <span>{t.text}</span>
              <Lead />
              <Due when={t.when} urgent={false} />
            </li>
          ))}
          {deadlines.map((e) => (
            <li key={eventKey(e)}>
              <span>{e.title}</span>
              <Lead />
              <span className="cm-due">
                {DAY[e.day]} {hour12(e.start)}
              </span>
            </li>
          ))}
        </ul>
        <Head n="04" title="Review" />
        {review ? (
          <div className="cm-review1">
            <p className="cm-pair">
              <span className="cm-strong">{review.problem}</span>
              <Lead />
              <Due when={review.due} urgent={false} />
            </p>
            <div className="cm-row">
              {(!d.live || (d.hub?.more && review.slug)) && (
                <button type="button" className="cm-btn" onClick={() => (d.live ? d.hub?.more?.openProblem(review.slug!) : d.doAct('Opened', `${review.problem} on LeetCode`))}>
                  Open ↗
                </button>
              )}
              <button type="button" className="cm-btn" onClick={() => d.go('prep')}>
                All reviews
              </button>
            </div>
          </div>
        ) : (
          <p className="cm-soft">{orWait(d, 'prep', 'reviews', 'Nothing due')}</p>
        )}
        <Spare scene="rain" />
      </Frame>
      <Frame label="The week" spine={`${Math.round(v.weekLoad.reduce((n, x) => n + x.hours, 0) * 10) / 10} h this week`} share={0} className="cm-week">
        <Head n="05" title="Week load" />
        <Waiting d={d} group="week" what="the week">
          <ul className="cm-list cm-load-list">
            {v.weekLoad.map((x, i) => (
              <li key={x.label} data-today={i === now.day || undefined}>
                <span>{x.label}</span>
                <Load hours={x.hours} />
                <span className={`cm-px cm-r${x.hours > 16 ? ' cm-bad' : ''}`}>{x.text}</span>
              </li>
            ))}
          </ul>
        </Waiting>
        <Head n="06" title="Practice" />
        <Practice d={d} />
        <Head n="07" title="Workspaces" />
        <Waiting d={d} group="workspaces" what="workspaces">
          {hub.workspaces.length === 0 && <p className="cm-soft">No workspaces yet</p>}
        </Waiting>
        <ul className="cm-list cm-wslist">
          {hub.workspaces.map((w) => {
            const n = w.todos.filter((t) => !t.done).length
            return (
              <li key={w.id}>
                <button
                  type="button"
                  onClick={() => {
                    hub.select(w.id)
                    d.go('workspaces')
                  }}
                >
                  <i className="cm-sq" data-word={w.word} aria-hidden />
                  <span className="cm-wsname" data-ws={w.id}>
                    {w.name}
                  </span>
                  <Lead />
                  <span className="cm-soft">{w.word}</span>
                  <span className="cm-px cm-r">{n ? `${n} to do` : orWait(d, 'todos', 'to dos', 'clear')}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </Frame>
    </div>
  )
}

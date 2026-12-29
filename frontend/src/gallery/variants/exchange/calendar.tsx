// Terminal: Calendar. The week as seven columns from 8 AM to 10 PM, or the month; beside it the next event, the picked day, a
// small month, and Earth with the Moon and the Sun where they are now. Read only: Google Calendar opens in Chrome.

import { Fragment, useMemo, type CSSProperties } from 'react'
import { dayEvents, eventKey } from '../../demo'
import { loadOf } from '../../kit/hubLive'
import { wholeText, wholeWord } from '../../kit/dues'
import { useKeys } from '../../kit/keys'
import { DAY, addDays, sideBySide, weekOf } from '../../kit/rules'
import { RemoveCorner } from '../../kit/EventRemoval'
import { WeekPick } from '../../kit/WeekPick'
import type { SampleEvent } from '../../sample'
import { wait } from './ctx'
import { earth, FROM, TO } from './dots'
import { hours, hourTick, mondayOf, span, wsColor, wsOfEvent } from './helpers'
import { Cmd, NextPanel, Panel, Pic, PracticeButton, PracticeLine, Seg, type Ctx } from './parts'

const at = (h: number) => Math.max(0, Math.min(1, (h - FROM) / (TO - FROM)))
const pc = (n: number) => `${n * 100}%`
/** The least a block is tall, in hours: one line of text. */
const LEAST = 0.6
const isoOf = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`

export function CalendarPage({ ctx }: { ctx: Ctx }) {
  const { hub, d, run } = ctx
  const { v } = hub
  const { calView, weekOffset } = d.state
  const month = calView === 'month'
  useKeys(d, { w: () => run('cal week'), m: () => run('cal month'), ArrowLeft: () => run('cal prev'), ArrowRight: () => run('cal next') })
  const pickedDay = v.pickedEvent?.day ?? v.now.day
  const monday = mondayOf(v.now)
  const dayDate = addDays(v.pickedEvent?.week ?? monday, pickedDay)
  const on = dayEvents(d.state, dayDate)
  const dayState = weekOf(monday, dayDate) === 0 ? loadOf(d, 'week') : on.state
  // What the calendar on screen waits for: this week's own group, and every other week it shows.
  const shownStates = month
    ? [loadOf(d, 'week'), ...v.miniMonth.cells.map((c) => dayEvents(d.state, monthDate(ctx, c.day)).state)]
    : [weekOffset === 0 ? loadOf(d, 'week') : v.week.state]
  const failed = shownStates.includes('failed')
  const loading = !failed && shownStates.includes('loading')
  // `event <n>` counts this week's events; another week's is picked directly.
  const pick = (e: SampleEvent) => {
    const key = eventKey(e)
    const n = hub.events.findIndex((x) => eventKey(x) === key)
    if (d.state.pickedEvent === key) run('event off')
    else if (n >= 0) run(`event ${n + 1}`)
    else d.pickEvent(key)
  }
  const isToday = isoOf(dayDate) === v.now.iso
  // Earth starts from the hour it is; the clock's minutes do not start it over.
  const hour = Math.floor(d.state.data.now / 36e5)
  const sky = useMemo(() => earth(hour * 36e5), [hour])
  return (
    <div className="ex-cal">
      <section className="ex-panel ex-calmain" data-focal aria-label="Calendar">
        <div className="hd">
          <h1>{month ? v.miniMonth.label : v.week.label}</h1>
          <WeekPick d={d} label={month ? 'Pick a month' : v.week.range} className="ex-b" go={(iso) => run(`cal ${iso}`)} />
          {loading && <span className="dim">Loading…</span>}
          {failed && (
            <span className="dim" role="status">
              Couldn't load this week{' '}
              <button type="button" className="ex-b" onClick={() => void d.reload?.(['week'])}>
                Retry
              </button>
            </span>
          )}
          <span className="gap" />
          <Seg label="View" value={calView} of={[['week', 'Week'], ['month', 'Month']]} onPick={(x) => run(`cal ${x}`)} />
          <Cmd ctx={ctx} cmd="gcal" text="Google Calendar" main />
        </div>
        {month ? <Month ctx={ctx} pick={pick} /> : <Week ctx={ctx} pick={pick} />}
      </section>
      <div className="ex-col">
        <NextPanel ctx={ctx} list />
        <Panel name={isToday ? 'Today' : `${DAY[pickedDay]} ${dayDate.getDate()}`} label="The picked day" className="ex-picked">
          {!on.events.length && !on.allDay.length && <p className="dim">{dayState === 'ready' ? 'No events' : dayState === 'failed' ? 'Could not load' : 'Loading…'}</p>}
          {on.allDay.map((e, i) => (
            <div key={`${i}${e.title}`} className="ex-row">
              <span className="t">{e.title}</span>
              <span className="m">{wholeWord(e)}</span>
              <RemoveCorner d={d} e={e} />
            </div>
          ))}
          {on.events.map((e) => (
            <button key={eventKey(e)} type="button" className="ex-row go" data-past={(isToday && e.end <= v.now.hour) || undefined} aria-current={d.state.pickedEvent === eventKey(e) ? 'true' : undefined} onClick={() => pick(e)}>
              <span className="t" data-strike={d.state.eventDone[eventKey(e)] || undefined}>{e.title}</span>
              <span className="m">{hourTick(e.start)}</span>
            </button>
          ))}
        </Panel>
        <Mini ctx={ctx} />
        <Panel name="Practice" right={wait(ctx, 'prep') ?? v.prep.run}>
          <PracticeLine ctx={ctx} />
          <div className="ex-bs">
            <PracticeButton ctx={ctx} />
          </div>
        </Panel>
        <Pic draw={sky} className="grow sky" />
      </div>
      <span className="ex-sr" role="status">
        {month ? v.miniMonth.label : `${v.week.label}${weekOffset ? '' : ', this week'}`}
      </span>
    </div>
  )
}

/** A day of the shown month as a date, at noon. */
function monthDate({ hub, d }: Ctx, day: number): Date {
  const base = addDays(hub.v.now.iso, 0)
  return new Date(base.getFullYear(), base.getMonth() + d.state.miniMonth, day, 12)
}

function Week({ ctx, pick }: { ctx: Ctx; pick: (e: SampleEvent) => void }) {
  const { hub, d } = ctx
  const { v } = hub
  const { weekOffset, practice } = d.state
  const here = weekOffset === 0
  const { hour: now, day } = v.now
  const next = here ? v.week.events.filter((e) => e.day === day && e.kind === 'event' && e.start > now).sort((a, b) => a.start - b.start)[0] : undefined
  const sessions = here ? [...v.practice.sessions, ...(practice.running ? [{ day, start: now, minutes: Math.max(6, (practice.startedS ?? 0) / 60) }] : [])] : []
  return (
    <div className="ex-weekgrid">
      <div className="scale" aria-hidden>
        {Array.from({ length: TO - FROM }, (_, i) => (
          <span key={i} style={{ top: pc(i / (TO - FROM)) }}>
            {hourTick(FROM + i)}
          </span>
        ))}
      </div>
      <ol>
        {DAY.map((name, i) => {
          const date = addDays(mondayOf(v.now), weekOffset * 7 + i)
          const today = here && i === day
          const list = v.week.events.filter((e) => e.day === i)
          const cols = sideBySide(list, LEAST)
          const load = list.filter((e) => e.kind === 'event').reduce((n, e) => n + e.end - e.start, 0)
          const whole = v.week.allDay.filter((e) => e.day === i).map(wholeText)
          return (
            <li key={name} data-today={today || undefined} aria-label={date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}>
              <p className="name">
                <b>
                  {name} {date.getDate()}
                </b>
                <span>{load > 0 && hours(load)}</span>
              </p>
              {whole.length > 0 && (
                <p className="whole" title={whole.join(', ')}>
                  {whole.map((t, k) => (
                    <span key={`${k}${t}`}>{t}</span>
                  ))}
                </p>
              )}
              <div className="track">
                {today && now >= FROM && now <= TO && <i className="now" style={{ top: pc(at(now)) }} aria-hidden />}
                {list.map((e) => {
                  const key = eventKey(e)
                  const { col, cols: of } = cols.get(e) ?? { col: 0, cols: 1 }
                  const done = d.state.eventDone[key]
                  const tall = Math.max(LEAST, Math.min(TO, e.end) - Math.max(FROM, e.start))
                  return (
                    <Fragment key={key}>
                    <button
                      type="button"
                      className="ev"
                      data-past={(here && (i < day || (i === day && e.end <= now))) || done || undefined}
                      data-next={e === next || undefined}
                      data-due={e.kind === 'deadline' || undefined}
                      data-short={tall < 1 || undefined}
                      aria-pressed={d.state.pickedEvent === key}
                      title={`${hourTick(e.start)} ${e.title}`}
                      style={{ ...wsColor(wsOfEvent(e, hub.workspaces) ?? ''), top: pc(Math.min(at(e.start), 1 - LEAST / (TO - FROM))), height: pc(tall / (TO - FROM)), '--col': col, '--of': of } as CSSProperties}
                      onClick={() => pick(e)}
                    >
                      <span>{hourTick(e.start)}</span>
                      <b data-strike={done || undefined}>{e.title}</b>
                    </button>
                    <RemoveCorner d={d} e={e} className="on-block" style={{ top: pc(Math.min(at(e.start), 1 - LEAST / (TO - FROM))), '--col': col, '--of': of } as CSSProperties} />
                    </Fragment>
                  )
                })}
                {sessions
                  .filter((x) => x.day === i)
                  .map((x, k) => (
                    <i key={k} className="lane" role="img" aria-label={`Practice, ${hourTick(x.start)}, ${span(Math.round(x.minutes))}`} title={`Practice, ${hourTick(x.start)}, ${span(Math.round(x.minutes))}`} style={{ top: pc(at(x.start)), height: pc(at(x.start + x.minutes / 60) - at(x.start)) }} />
                  ))}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Month({ ctx, pick }: { ctx: Ctx; pick: (e: SampleEvent) => void }) {
  const { hub, d } = ctx
  const { lead, cells } = hub.v.miniMonth
  const rows = Math.ceil((lead + cells.length) / 7)
  const blank = (n: number, k: string) => Array.from({ length: n }, (_, i) => <span key={`${k}${i}`} className="out" />)
  return (
    <div className="ex-month">
      {DAY.map((x) => (
        <span key={x} className="dim">
          {x}
        </span>
      ))}
      <div className="grid" style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {blank(lead, 'l')}
        {cells.map((c) => {
          const date = monthDate(ctx, c.day)
          const { events: list, allDay } = dayEvents(d.state, date)
          // Three lines to a day, the all-day events first.
          const room = Math.max(0, 3 - allDay.length)
          const more = list.length + allDay.length - Math.min(3, allDay.length) - Math.min(room, list.length)
          const open = `cal ${isoOf(date)}`
          return (
            <div key={c.day} data-today={c.today || undefined}>
              <button type="button" className="d" title={open} aria-label={`Open the week of ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`} onClick={() => ctx.run(open)}>
                {c.day}
              </button>
              {allDay.slice(0, 3).map((e, i) => (
                <span key={`${i}${e.title}`} className="chip" title={e.title}>
                  <span className="dim">{wholeWord(e)}</span> {e.title}
                </span>
              ))}
              {list.slice(0, room).map((e) => (
                <button key={eventKey(e)} type="button" className="chip" title={e.title} style={wsColor(wsOfEvent(e, hub.workspaces) ?? '')} aria-pressed={d.state.pickedEvent === eventKey(e)} onClick={() => d.pickEvent(d.state.pickedEvent === eventKey(e) ? null : eventKey(e))}>
                  <span className="when">{hourTick(e.start)}</span> <span data-strike={d.state.eventDone[eventKey(e)] || undefined}>{e.title}</span>
                </button>
              ))}
              {more > 0 && (
                <button type="button" className="chip dim" onClick={() => (list[room] ? pick(list[room]) : ctx.run(open))}>
                  {more} more
                </button>
              )}
            </div>
          )
        })}
        {blank(rows * 7 - lead - cells.length, 't')}
      </div>
    </div>
  )
}

function Mini({ ctx }: { ctx: Ctx }) {
  const { hub, d } = ctx
  const { v } = hub
  const { lead, cells, label } = v.miniMonth
  return (
    <Panel
      name={label}
      right={
        <span className="ex-bs">
          <button type="button" className="ex-lk" aria-label="Previous month" title="cal prev month" onClick={() => ctx.run('cal prev month')}>
            Back
          </button>
          <button type="button" className="ex-lk" aria-label="Next month" title="cal next month" onClick={() => ctx.run('cal next month')}>
            Next
          </button>
        </span>
      }
    >
      <div className="ex-mini">
        {[...'MTWTFSS'].map((x, i) => (
          <span key={i} className="dim">
            {x}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`l${i}`} />
        ))}
        {cells.map((c) => {
          const date = monthDate(ctx, c.day)
          const off = weekOf(mondayOf(v.now), date)
          const on = dayEvents(d.state, date)
          const busy = on.events.length + on.allDay.length > 0
          return (
            <button key={c.day} type="button" data-today={c.today || undefined} data-busy={busy || undefined} aria-current={off === d.state.weekOffset ? 'true' : undefined} title={`cal ${isoOf(date)}`} aria-label={`${c.day}${busy ? ', busy' : ''}`} onClick={() => ctx.run(`cal ${isoOf(date)}`)}>
              {c.day}
            </button>
          )
        })}
      </div>
    </Panel>
  )
}

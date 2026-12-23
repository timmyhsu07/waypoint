// Cyber code: Calendar. The week is an array of seven rows, each a day's tape from 8 AM to 10 PM with its events on it
// and practice in a thin lane underneath. Read only: Google Calendar opens in Chrome.

import { eventKey } from '../../demo'
import { useKeys } from '../../kit/keys'
import { DAY, addDays, weekOf } from '../../kit/rules'
import type { SampleEvent } from '../../sample'
import { PageTools } from '../../../styles/pageTools'
import { crowded, along, clock12, hourTick, mondayOf, span } from './helpers'
import { wait } from './ctx'
import { Cmd, EventLines, Frame, Head, Practice, Seg, type Ctx } from './parts'

const FROM = 8
const TO = 22
const HOURS = Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i)
const pct = (h: number) => `${along(h, FROM, TO) * 100}%`
const isoOf = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`

export function CalendarPage({ ctx }: { ctx: Ctx }) {
  const { hub, d, run } = ctx
  const { v } = hub
  const { calView, weekOffset } = d.state
  const month = calView === 'month'
  useKeys(d, { w: () => run('cal week'), m: () => run('cal month'), ArrowLeft: () => run('cal prev'), ArrowRight: () => run('cal next') })
  const pickedDay = v.pickedEvent?.day ?? v.now.day
  const monday = mondayOf(v.now)
  const loading = wait(ctx, 'week')
  const list = hub.events.filter((e) => e.day === pickedDay).sort((a, b) => a.start - b.start)
  const cmdOf = (e: SampleEvent) => {
    const key = eventKey(e)
    return d.state.pickedEvent === key ? 'event off' : `event ${hub.events.findIndex((x) => eventKey(x) === key) + 1}`
  }
  return (
    <div className="cc-cal">
      <Frame tag={month ? 'MONTH' : 'WEEK'} label="Calendar" focal className="cc-calmain">
        <div className="cc-head">
          <h1 className="cc-h1">{month ? v.miniMonth.label : v.week.label}</h1>
          <span className="com">{!month && `// ${v.week.range}`}</span>
          <Seg label="View" value={calView} of={[['week', 'week'], ['month', 'month']]} onPick={(x) => run(`cal ${x}`)} />
          <span className="cc-cmds">
            <Cmd ctx={ctx} cmd="cal prev" text="prev" label={month ? 'Previous month' : 'Previous week'} />
            <Cmd ctx={ctx} cmd="cal now" text={month ? 'this month' : 'this week'} />
            <Cmd ctx={ctx} cmd="cal next" text="next" label={month ? 'Next month' : 'Next week'} />
            <Cmd ctx={ctx} cmd="gcal" text="google calendar ↗" />
          </span>
        </div>
        {loading && <div className="com">{loading}</div>}
        {d.live && (month || weekOffset !== 0) && (
          <div className="com">
            // only this week's events are read here. Other weeks: <PageTools className="cc-cmd" />
          </div>
        )}
        {month ? <Month ctx={ctx} cmdOf={cmdOf} /> : <Week ctx={ctx} cmdOf={cmdOf} />}
      </Frame>
      <div className="cc-side">
        <Frame tag="EVENT" label={v.pickedEvent ? 'Event' : 'Next event'}>
          <EventLines ctx={ctx} />
        </Frame>
        <Frame tag="DAY" label="The picked day">
          <Head title={pickedDay === v.now.day ? 'today' : `${DAY[pickedDay].toLowerCase()} ${addDays(monday, pickedDay).getDate()}`} />
          {!list.length && <div className="com">{loading ?? '// no events'}</div>}
          {list.map((e) => (
            <button key={eventKey(e)} type="button" className="cc-line row" aria-current={d.state.pickedEvent === eventKey(e) ? 'true' : undefined} onClick={() => run(cmdOf(e))}>
              <span className={`t${d.state.eventDone[eventKey(e)] ? ' dn' : ''}`}>{e.title}</span>
              <span className="m">{hourTick(e.start)}</span>
            </button>
          ))}
        </Frame>
        <Mini ctx={ctx} />
        <Frame tag="LC" label="Practice">
          <Practice ctx={ctx} cells={12} />
          {[...v.practice.sessions].sort((a, b) => a.day - b.day).map((x, i) => (
            <div key={i} className="cc-line row">
              <span className="t">
                {DAY[x.day].toLowerCase()} {hourTick(x.start)}
              </span>
              <span className="com">{span(x.minutes)}</span>
            </div>
          ))}
        </Frame>
      </div>
      <span className="cc-sr" role="status">
        {month ? v.miniMonth.label : `${v.week.label}${weekOffset ? '' : ', this week'}`}
      </span>
    </div>
  )
}

function Week({ ctx, cmdOf }: { ctx: Ctx; cmdOf: (e: SampleEvent) => string }) {
  const { hub, d } = ctx
  const { v } = hub
  const { weekOffset, practice } = d.state
  const here = weekOffset === 0
  const now = v.now.hour
  const day = v.now.day
  const next = here ? v.week.events.filter((e) => e.day === day && e.start > now).sort((a, b) => a.start - b.start)[0] : undefined
  const sessions = here ? [...v.practice.sessions, ...(practice.running ? [{ day, start: now, minutes: Math.max(6, (practice.startedS ?? 0) / 60) }] : [])] : []
  return (
    <div className="cc-weekrows">
      <div className="p">week = [</div>
      <div className="scale" aria-hidden>
        <span className="all">all day</span>
        <span className="hrs">
          {HOURS.map((h) => (
            <span key={h} style={{ left: pct(h) }}>
              {hourTick(h)}
            </span>
          ))}
        </span>
      </div>
      <ol>
        {DAY.map((name, i) => {
          const date = addDays(mondayOf(v.now), weekOffset * 7 + i)
          const today = here && i === day
          const line = crowded(v.week.events.filter((e) => e.day === i), 4.5)
          return (
            <li key={name} data-today={today || undefined} aria-label={date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}>
              <span className="day">
                <b>
                  {name.toLowerCase()} {date.getDate()}
                </b>
                {here && !wait(ctx, 'week', 'todos') && <span className="com">{v.weekLoad[i].text}</span>}
              </span>
              <span className="all com">[ ]</span>
              <div className="track">
                {v.week.events
                  .filter((e) => e.day === i)
                  .map((e) => {
                    const past = here && (i < day || (i === day && e.end <= now))
                    const done = d.state.eventDone[eventKey(e)]
                    // A label that would run off the end of the row hangs to the left of its block.
                    const back = e.start + e.title.length * 0.14 > TO
                    return (
                      <button key={eventKey(e)} type="button" className="ev" data-line={line.get(e)} data-past={past || done || undefined} data-back={(back && !line.has(e)) || undefined} data-next={(here && e === next) || undefined} data-due={e.kind === 'deadline' || undefined} aria-pressed={d.state.pickedEvent === eventKey(e)} style={{ left: pct(e.start), '--w': along(e.end, FROM, TO) - along(e.start, FROM, TO) } as React.CSSProperties} onClick={() => ctx.run(cmdOf(e))}>
                        <span className="l">
                          <span className="tm">{clock12(e.start).replace(':00', '')}</span>
                          <span className={done ? 'dn' : ''}>{e.title}</span>
                        </span>
                        <i />
                      </button>
                    )
                  })}
                {sessions
                  .filter((x) => x.day === i)
                  .map((x, k) => (
                    <span key={k} className="lane" role="img" aria-label={`Practice, ${hourTick(x.start)}, ${span(x.minutes)}`} title={`Practice, ${hourTick(x.start)}, ${span(x.minutes)}`} style={{ left: pct(x.start), width: `calc(${pct(x.start + x.minutes / 60)} - ${pct(x.start)})` }} />
                  ))}
                {today && (
                  <span className="now" style={{ left: pct(now) }}>
                    <b>now</b>
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      <div className="p">]</div>
    </div>
  )
}

function Month({ ctx, cmdOf }: { ctx: Ctx; cmdOf: (e: SampleEvent) => string }) {
  const { hub, d } = ctx
  const { v } = hub
  const base = addDays(v.now.iso, 0)
  const { lead, cells } = v.miniMonth
  const rows = Math.ceil((lead + cells.length) / 7)
  const blank = (n: number, k: string) => Array.from({ length: n }, (_, i) => <span key={`${k}${i}`} className="out" />)
  return (
    <div className="cc-month">
      {DAY.map((x) => (
        <span key={x} className="k">
          {x.toLowerCase()}
        </span>
      ))}
      <div className="grid" style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {blank(lead, 'l')}
        {cells.map((c) => {
          const date = new Date(base.getFullYear(), base.getMonth() + d.state.miniMonth, c.day, 12)
          const i = weekOf(mondayOf(v.now), date) === 0 ? (date.getDay() + 6) % 7 : -1
          const list = hub.events.filter((e) => e.day === i).sort((a, b) => a.start - b.start)
          const open = `cal ${isoOf(date)}`
          return (
            <div key={c.day} data-today={c.today || undefined}>
              <button type="button" className="d" title={open} aria-label={`Open the week of ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`} onClick={() => ctx.run(open)}>
                {c.day}
              </button>
              {list.slice(0, 3).map((e) => (
                <button key={eventKey(e)} type="button" className="chip" title={e.title} aria-pressed={d.state.pickedEvent === eventKey(e)} onClick={() => (d.pickEvent(d.state.pickedEvent === eventKey(e) ? null : eventKey(e)))}>
                  <span className="com">{hourTick(e.start).replace(' ', '').toLowerCase()}</span> <span className={d.state.eventDone[eventKey(e)] ? 'dn' : ''}>{e.title}</span>
                </button>
              ))}
              {list.length > 3 && (
                <button type="button" className="chip com" onClick={() => ctx.run(cmdOf(list[3]))}>
                  +{list.length - 3} more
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
  const base = addDays(v.now.iso, 0)
  const { lead, cells, label } = v.miniMonth
  return (
    <Frame tag="MONTH" label={label}>
      <Head title={label.toLowerCase()}>
        <span className="cc-cmds">
          <Cmd ctx={ctx} cmd="cal prev month" text="prev" label="Previous month" />
          <Cmd ctx={ctx} cmd="cal next month" text="next" label="Next month" />
        </span>
      </Head>
      <div className="cc-mini">
        {['m', 't', 'w', 't', 'f', 's', 's'].map((x, i) => (
          <span key={i} className="com">
            {x}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`l${i}`} />
        ))}
        {cells.map((c) => {
          const date = new Date(base.getFullYear(), base.getMonth() + d.state.miniMonth, c.day, 12)
          const off = weekOf(mondayOf(v.now), date)
          const i = (date.getDay() + 6) % 7
          const busy = off === 0 && hub.events.some((e) => e.day === i)
          const full = off === 0 && v.weekLoad[i].hours > 8
          return (
            <button key={c.day} type="button" data-today={c.today || undefined} aria-current={off === d.state.weekOffset ? 'true' : undefined} title={`cal ${isoOf(date)}`} onClick={() => ctx.run(`cal ${isoOf(date)}`)}>
              {c.day}
              <i aria-label={full ? 'over 8 hours' : busy ? 'busy' : undefined}>{full ? '▪' : busy ? '·' : ''}</i>
            </button>
          )
        })}
      </div>
    </Frame>
  )
}

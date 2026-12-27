// Cyber mono, Calendar: the week as scan-lined blocks on an hour grid, practice in its own lane at each day's edge.
// Read only: Google Calendar opens in Chrome.

import { dayEvents, eventKey } from '../../demo'
import type { SampleEvent } from '../../sample'
import { loadOf } from '../../kit/hubLive'
import { useKeys } from '../../kit/keys'
import { DAY, addDays, sideBySide, weekOf } from '../../kit/rules'
import { flagSide } from '../../kit/strip'
import { PlayedColumn, Spare } from './fx'
import { along, hour12, span, visit } from './helpers'
import { EventPanel, Frame, Head, Lead, Practice, Seg, type PageProps } from './parts'

const FROM = 8
const TO = 22
const HOURS = Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i)
const y = (h: number) => along(h, FROM, TO) * 100
/** The Monday of the week that holds `iso`, as a date text: the kit's week math counts from it. */
function mondayOf(iso: string, day: number): string {
  const m = addDays(iso, -day)
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`
}

type State = 'loading' | 'ready' | 'failed'
/** The shown week's own state: this week follows its group, another week its own read. */
const weekState = ({ d, hub }: PageProps): State => (d.state.weekOffset === 0 || !d.state.data.otherWeeks ? loadOf(d, 'week') : hub.v.week.state)
/** The shown month's weeks as one. */
function monthState({ d, hub }: PageProps): State {
  const { now, miniMonth } = hub.v
  const base = addDays(now.iso, 0)
  const monday = mondayOf(now.iso, now.day)
  const all = miniMonth.cells.map((x) => {
    const date = new Date(base.getFullYear(), base.getMonth() + d.state.miniMonth, x.day, 12)
    return weekOf(monday, date) === 0 || !d.state.data.otherWeeks ? loadOf(d, 'week') : dayEvents(d.state, date).state
  })
  return all.includes('failed') ? 'failed' : all.includes('loading') ? 'loading' : 'ready'
}

export function CalendarPage({ d, hub }: PageProps) {
  const { v } = hub
  const { calView, weekOffset, miniMonth, pickedEvent } = d.state
  const month = calView === 'month'
  const step = (by: number) => (month ? d.moveMiniMonth(by) : by < 0 ? d.prevWeek() : d.nextWeek())
  useKeys(d, { w: () => d.setCalView('week'), m: () => d.setCalView('month'), ArrowLeft: () => step(-1), ArrowRight: () => step(1) })
  const monday = mondayOf(v.now.iso, v.now.day)
  const goTo = (date: Date) => {
    d.thisWeek(weekOffset - weekOf(monday, date))
    d.setCalView('week')
  }
  const picked = v.pickedEvent?.day ?? v.now.day
  // A picked event of another week lists its own date.
  const other = v.pickedEvent?.week
  const pickedDate = addDays(other ?? monday, picked)
  const list = other ? dayEvents(d.state, pickedDate).events : hub.events.filter((e) => e.day === picked).sort((a, b) => a.start - b.start)
  const state = month ? monthState({ d, hub }) : weekState({ d, hub })
  const said = state === 'loading' ? 'Loading events' : "Couldn't load this week"
  const what = month ? 'month' : 'week'
  return (
    <div className="cm-cal">
      <Frame label={month ? 'Month' : 'Week'} spine={month ? 'Month' : state === 'ready' ? `${v.week.events.length} events` : said} share={weekOffset === 0 && !month ? (v.now.day + 1) / 7 : 0} focal className="cm-cal-main">
        <header className="cm-cal-head">
          <h1 className="cm-h1">{month ? v.miniMonth.label : v.week.label}</h1>
          {!month && <span className="cm-px">{v.week.range}</span>}
          <span className="cm-grow" />
          <Seg label="View" options={[{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }] as const} value={calView} onPick={d.setCalView} />
          <span className="cm-seg" role="group" aria-label="Move">
            <button type="button" aria-label={`Previous ${what}`} onClick={() => step(-1)}>
              ◀
            </button>
            <button type="button" onClick={() => (month ? d.moveMiniMonth(-miniMonth) : d.thisWeek(weekOffset))}>
              This {what}
            </button>
            <button type="button" aria-label={`Next ${what}`} onClick={() => step(1)}>
              ▶
            </button>
          </span>
          <button type="button" className="cm-btn" onClick={() => (d.live ? visit('https://calendar.google.com') : d.doAct('Opened', 'Google Calendar in Chrome'))}>
            Google Calendar ↗
          </button>
        </header>
        {state !== 'ready' && (
          <p className="cm-soft" role="status">
            {said}{' '}
            {state === 'failed' && (
              <button type="button" className="cm-btn cm-btn-low" onClick={() => void d.reload?.(['week'])}>
                Retry
              </button>
            )}
          </p>
        )}
        {month ? <Month d={d} hub={hub} goTo={goTo} /> : <Week d={d} hub={hub} />}
      </Frame>
      <Frame label="Beside the calendar" spine={v.pickedEvent ? 'Picked event' : 'Next'} share={v.pickedEvent ? 1 : 0} className="cm-cal-side">
        <Head n="01" title={v.pickedEvent ? 'Event' : 'Next event'} />
        <EventPanel d={d} hub={hub} />
        <Head n="02" title={!other && picked === v.now.day ? 'Today' : `${DAY[picked]} ${pickedDate.getDate()}`} />
        <ul className="cm-list cm-pairs">
          {list.map((e) => (
            <li key={eventKey(e)} data-done={d.state.eventDone[eventKey(e)] || undefined}>
              <button type="button" className="cm-wiki" aria-pressed={pickedEvent === eventKey(e)} onClick={() => d.pickEvent(eventKey(e))}>
                {e.title}
              </button>
              <Lead />
              <span className="cm-px">{hour12(e.start)}</span>
            </li>
          ))}
        </ul>
        <Mini d={d} hub={hub} goTo={goTo} />
        <Head n="04" title="Practice" />
        <Practice d={d} />
        <ul className="cm-list cm-pairs">
          {v.practice.sessions.map((x, i) => (
            <li key={i}>
              <span className="cm-lane-key" aria-hidden />
              <span>
                {DAY[x.day]} {hour12(x.start)}
              </span>
              <Lead />
              <span className="cm-px">{span(x.minutes)}</span>
            </li>
          ))}
        </ul>
        <Spare scene="sea" />
      </Frame>
    </div>
  )
}

function Week({ d, hub }: PageProps) {
  const { v } = hub
  const { weekOffset, pickedEvent, eventDone } = d.state
  const now = v.now.hour
  const flag = flagSide(hub.events.filter((e) => e.day === v.now.day), now)
  const here = weekOffset === 0
  const today = v.now.day
  const monday = mondayOf(v.now.iso, today)
  const running = v.prep.running
  const sessions = [...v.practice.sessions, ...(running ? [{ day: today, start: now, minutes: Math.max(8, (d.state.practice.startedS ?? 0) / 60) }] : [])]
  const past = (e: SampleEvent) => (here && (e.day < today || (e.day === today && e.end <= now))) || !!eventDone[eventKey(e)]
  const next = here ? hub.events.filter((e) => e.day === today && e.start > now).sort((a, b) => a.start - b.start)[0] : undefined
  return (
    <div className="cm-wk">
      <div className="cm-wk-heads">
        <span />
        {DAY.map((name, i) => (
          <div key={name} data-today={(here && i === today) || undefined}>
            <span>{name}</span>
            <span className="cm-px">{addDays(monday, weekOffset * 7 + i).getDate()}</span>
            {here && <span className="cm-wk-load">{v.weekLoad[i].text}</span>}
          </div>
        ))}
      </div>
      <div className="cm-wk-all" style={v.week.allDay.length ? { height: 'auto', minHeight: 24 } : undefined}>
        <span>All day</span>
        {v.week.allDay.length ? (
          DAY.map((name, i) => {
            const titles = v.week.allDay.filter((e) => e.day === i).map((e) => e.title).join(', ')
            return (
              <span key={name} className="cm-clip" title={titles || undefined} style={{ gridColumn: i + 2 }}>
                {titles}
              </span>
            )
          })
        ) : (
          <span>{weekState({ d, hub }) === 'ready' ? 'No all-day events' : ''}</span>
        )}
      </div>
      <div className="cm-wk-body">
        <div className="cm-wk-hours" aria-hidden>
          {HOURS.slice(0, -1).map((h) => (
            <span key={h} style={{ top: `${y(h)}%` }}>
              {hour12(h)}
            </span>
          ))}
        </div>
        {DAY.map((name, i) => {
          const at = sideBySide(v.week.events.filter((e) => e.day === i))
          return (
          <div key={name} className="cm-wk-day" data-today={(here && i === today) || undefined}>
            {here && i === today && <span className="cm-wk-played" aria-hidden style={{ height: `${y(now)}%` }}><PlayedColumn /></span>}
            {v.week.events
              .filter((e) => e.day === i)
              .map((e) => {
                const key = eventKey(e)
                const { col, cols } = at.get(e)!
                return (
                  <button
                    key={key}
                    type="button"
                    className="cm-blk"
                    data-past={past(e) || undefined}
                    data-next={e === next || undefined}
                    data-kind={e.kind}
                    aria-pressed={pickedEvent === key}
                    style={{ top: `${y(e.start)}%`, height: `${y(e.end) - y(e.start)}%`, ...(cols > 1 && { left: `calc(3px + (100% - 16px) * ${col / cols})`, right: 'auto', width: `calc((100% - 16px) / ${cols} - 2px)` }) }}
                    title={`${e.title}, ${hour12(e.start)}`}
                    onClick={() => d.pickEvent(pickedEvent === key ? null : key)}
                  >
                    <span className="cm-blk-when">{hour12(e.start)}</span>
                    <span>{e.title}</span>
                  </button>
                )
              })}
            {here &&
              sessions
                .filter((x) => x.day === i)
                .map((x, k) => {
                  const label = `Practice, ${hour12(x.start)}, ${span(x.minutes)}`
                  return <span key={k} className="cm-lane" role="img" aria-label={label} title={label} data-on={(running && x.start === now) || undefined} style={{ top: `${y(x.start)}%`, height: `${y(x.start + x.minutes / 60) - y(x.start)}%` }} />
                })}
            {here && i === today && (
              <span className="cm-wk-now" style={{ top: `${y(now)}%` }}>
                {flag ? <b data-side={flag}>Now</b> : <i />}
              </span>
            )}
          </div>
          )
        })}
      </div>
    </div>
  )
}

type Go = { goTo: (x: Date) => void }

function Month({ d, hub, goTo }: PageProps & Go) {
  const { v } = hub
  const base = addDays(v.now.iso, 0)
  const { lead, cells } = v.miniMonth
  const rows = Math.ceil((lead + cells.length) / 7)
  const blank = (n: number, k: string) => Array.from({ length: n }, (_, i) => <span key={`${k}${i}`} className="cm-mo-cell" data-out />)
  return (
    <div className="cm-mo">
      <div className="cm-mo-names">
        {DAY.map((x) => (
          <span key={x}>{x}</span>
        ))}
      </div>
      <div className="cm-mo-grid" style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {blank(lead, 'a')}
        {cells.map((x) => {
          const date = new Date(base.getFullYear(), base.getMonth() + d.state.miniMonth, x.day, 12)
          const { events: list, allDay } = dayEvents(d.state, date)
          const total = allDay.length + list.length
          const max = total > 3 ? 2 : 3
          const whole = allDay.slice(0, max)
          return (
            <div key={x.day} className="cm-mo-cell" data-today={x.today || undefined}>
              <button type="button" className="cm-mo-day" aria-label={`Open the week of ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`} onClick={() => goTo(date)}>
                {x.day}
              </button>
              {whole.map((e, k) => (
                <span key={`${k}${e.title}`} className="cm-mo-chip cm-clip" title={`All day, ${e.title}`}>
                  {e.title}
                </span>
              ))}
              {list.slice(0, max - whole.length).map((e) => (
                <button key={eventKey(e)} type="button" className="cm-mo-chip" title={`${hour12(e.start)} ${e.title}`} aria-pressed={d.state.pickedEvent === eventKey(e)} data-past={d.state.eventDone[eventKey(e)] || undefined} onClick={() => d.pickEvent(eventKey(e))}>
                  {e.title}
                </button>
              ))}
              {total > max && (
                <button type="button" className="cm-wiki" onClick={() => goTo(date)}>
                  +{total - max} more
                </button>
              )}
            </div>
          )
        })}
        {blank(rows * 7 - lead - cells.length, 'z')}
      </div>
    </div>
  )
}

function Mini({ d, hub, goTo }: PageProps & Go) {
  const { v } = hub
  const base = addDays(v.now.iso, 0)
  return (
    <>
      <Head n="03" title={v.miniMonth.label}>
        <span className="cm-seg cm-seg-low" role="group" aria-label="Month">
          <button type="button" aria-label="Previous month" onClick={() => d.moveMiniMonth(-1)}>
            ◀
          </button>
          <button type="button" aria-label="Next month" onClick={() => d.moveMiniMonth(1)}>
            ▶
          </button>
        </span>
      </Head>
      <div className="cm-mini">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => (
          <span key={i}>{x}</span>
        ))}
        {Array.from({ length: v.miniMonth.lead }, (_, i) => (
          <span key={`l${i}`} />
        ))}
        {v.miniMonth.cells.map((x) => {
          const date = new Date(base.getFullYear(), base.getMonth() + d.state.miniMonth, x.day, 12)
          const off = weekOf(mondayOf(v.now.iso, v.now.day), date)
          const i = (date.getDay() + 6) % 7
          const on = dayEvents(d.state, date)
          const busy = on.events.length > 0 || on.allDay.length > 0
          const full = busy && off === 0 && v.weekLoad[i].hours > 8
          return (
            <button key={x.day} type="button" data-today={x.today || undefined} data-shown={off === d.state.weekOffset || undefined} onClick={() => goTo(date)}>
              {x.day}
              {busy && <i data-full={full || undefined} role="img" aria-label={full ? 'over 8 hours' : 'busy'} />}
            </button>
          )
        })}
      </div>
    </>
  )
}

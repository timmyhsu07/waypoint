// Topographic: Today stands at the trailhead, looking up the river valley. The day is the trail's profile:
// busy hours rise as plateaus (tinted by the land's own elevation colors), free time is flat ground, the part
// already walked is drawn as the trail, and Now is a flag where you stand. The to dos are the ground below.

import { useTodoDraft } from '../../../styles/todoDraft'
import { useRef, type FormEvent } from 'react'
import { DAY_END, DAY_START, hourLabel12, type DemoData } from '../../sample'
import { wsName } from '../../demo'
import type { Demo } from '../../useDemo'
import { tintK } from './ground'
import { Place, PlateHead, Tint } from './place'
import { useAKey } from './keys'
import { Sec, TodoRow, Urgent } from './parts'
import { blockProfile, closeBelow, durationLabel } from './profiles'
import { BAND } from './frames'
import { dayName, nowOf, type Now } from './now'
import type { Look } from './spatial'
import { TodayRequirements } from './requirements-ui'

const SPAN = DAY_END - DAY_START

function freeLeft(data: DemoData, now: Now): number {
  return data.free.filter((f) => f.end > now.hour).reduce((s, f) => s + f.end - Math.max(f.start, now.hour), 0)
}

/** The day's profile for a width: geometry shared by the line, the fill and the labels. */
function dayGeom(w: number, compact: boolean) {
  const pad = compact ? 14 : 48
  const x = (h: number) => pad + ((h - DAY_START) / SPAN) * Math.max(1, w - pad * 2)
  const base = compact ? 92 : 150
  const top = compact ? 46 : 52
  return { x, base, top, pad }
}

export function TodayScreen({ d, compact, look }: { d: Demo; compact: boolean; look: Look }) {
  const data = d.state.data
  const NOW = nowOf(data)
  const { events: EVENTS, free: FREE, stats: STATS } = data
  const urgent = d.view.todos.filter((t) => t.urgent && !t.done).length
  const silH = compact ? 132 : 200
  const p = look.palette
  return (
    <Place
      id="today"
      compact={compact}
      look={look}
      band={BAND.today}
      silH={silH}
      plate={
        <PlateHead
          title={NOW.dateLong}
          sub={`${NOW.weekLabel}. ${STATS.freeHours.toFixed(1)} h free today, ${durationLabel(freeLeft(data, NOW))} of it still ahead. ${urgent} urgent to dos.`}
        />
      }
      sil={(w, topo) => {
        const { x, base, top } = dayGeom(w, compact)
        const line = blockProfile(EVENTS, x, base, top, top, DAY_START, DAY_END)
        const fill = closeBelow(`M 0 ${base} L ${line.slice(2)} L ${w} ${base}`, 0, w, silH + 2)
        const nowX = x(NOW.hour)
        const ticks = compact ? [8, 12, 16, 20] : [8, 10, 12, 14, 16, 18, 20, 22]
        return (
          <>
            <defs>
              <Tint id="tp-day-tint" p={p} yLow={base - 6} yHigh={top} e0={0.1} e1={0.44} k={tintK(p)} yFade={base} />
              <clipPath id="tp-day-clip">
                <path d={fill} />
              </clipPath>
              <clipPath id="tp-day-walked">
                <rect x={0} y={0} width={nowX} height={silH} />
              </clipPath>
            </defs>
            <path d={fill} fill="url(#tp-day-tint)" />
            <g clipPath="url(#tp-day-clip)">{topo}</g>
            <path d={`M 0 ${base} L ${x(DAY_START)} ${base}`} className="tp-sil-line" />
            <path d={line} className="tp-sil-line" />
            <path d={line} className="tp-trail" clipPath="url(#tp-day-walked)" />
            {d.view.focus.running && (
              <g>
                <rect x={nowX} y={base - 6} width={Math.max(2, x(NOW.hour + d.state.focus.leftS / 3600) - nowX)} height={6} rx={2} className="tp-focus-band" />
                {!compact && (
                  <text x={nowX + 6} y={base - 11} className="tp-sil-m tp-halo-band">
                    Focus until {hourLabel12(NOW.hour + d.state.focus.leftS / 3600)}
                  </text>
                )}
              </g>
            )}
            <line x1={nowX} x2={nowX} y1={compact ? 10 : 18} y2={base} className="tp-now-line" />
            <circle cx={nowX} cy={base} r={4.5} className="tp-now-dot" />
            {!compact &&
              FREE.map((f) => {
                const inside = NOW.hour > f.start && NOW.hour < f.end
                const cx = inside ? Math.max((x(f.start) + x(f.end)) / 2, nowX + 78) : (x(f.start) + x(f.end)) / 2
                return (
                  <text key={f.start} x={cx} y={base + 20} textAnchor="middle" className="tp-sil-t tp-halo">
                    {durationLabel(f.end - f.start)} free
                  </text>
                )
              })}
            {ticks.map((h) => (
              <text
                key={h}
                x={x(h)}
                y={silH - 8}
                textAnchor={h === DAY_START ? 'start' : h === DAY_END ? 'end' : 'middle'}
                className="tp-sil-m tp-halo"
              >
                {hourLabel12(h, true)}
              </text>
            ))}
          </>
        )
      }}
      over={(w) => {
        const { x, top, base } = dayGeom(w, compact)
        const nowX = x(NOW.hour)
        return (
          <>
            {!compact &&
              EVENTS.map((e) => (
                <div
                  key={e.title}
                  className={`tp-plateau${e.end <= NOW.hour ? ' is-past' : ''}`}
                  style={{ left: x(e.start), width: x(e.end) - x(e.start), top: top + 8, height: base - top - 10 }}
                >
                  <span className="tp-plateau-t">{e.title}</span>
                  <span className="tp-plateau-m">{hourLabel12(e.start)}</span>
                </div>
              ))}
            <p className="tp-flag" style={{ left: nowX, top: compact ? 2 : 6 }}>
              Now {NOW.time}
            </p>
          </>
        )
      }}
    >
      {compact && <DayAgenda data={data} now={NOW} />}
      <div className="tp-cols tp-today-cols">
        <TodoSection d={d} />
        <div className="tp-col-stack">
          <NextEvent data={data} now={NOW} />
          <Deadlines data={data} />
        </div>
      </div>
      <TodayRequirements d={d} />
    </Place>
  )
}

/** Phones: the day as a list under the strip (the profile has no room for names). */
function DayAgenda({ data, now: NOW }: { data: DemoData; now: Now }) {
  const { events: EVENTS, free: FREE } = data
  const rows = [
    ...EVENTS.map((e) => ({ key: e.title, at: e.start, text: e.title, sub: `until ${hourLabel12(e.end)}`, free: false })),
    ...FREE.map((f) => ({ key: `f${f.start}`, at: f.start, text: `${durationLabel(f.end - f.start)} free`, sub: '', free: true })),
  ].sort((a, b) => a.at - b.at)
  return (
    <Sec title="The day" aside={`Now ${NOW.time}`} id="tp-day-h">
      <ul className="tp-agenda">
        {rows.map((r) => (
          <li key={r.key} className={r.free ? 'is-free' : undefined}>
            <span className="tp-mono">{hourLabel12(r.at)}</span>
            <span>
              {r.text} {r.sub && <span className="tp-ink3">{r.sub}</span>}
            </span>
          </li>
        ))}
      </ul>
    </Sec>
  )
}

function TodoSection({ d }: { d: Demo }) {
  const [text, setText] = useTodoDraft()
  const ref = useRef<HTMLInputElement>(null)
  useAKey(ref, d)
  const dc = d.view.doneCount
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    d.addTodo(text)
    setText('')
  }
  return (
    <Sec title="To do" aside={`${dc.done} of ${dc.total} done, urgent first`} className="tp-today-todo" id="tp-todo-h">
      <form className="tp-add" onSubmit={submit}>
        <label className="tp-sr" htmlFor="tp-add-todo">
          Add a to do
        </label>
        <input
          ref={ref}
          id="tp-add-todo"
          className="tp-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') { setText(''); e.currentTarget.blur() } }}
          placeholder="Add a to do"
          aria-describedby={d.live ? undefined : 'tp-add-hint'}
        />
        <button type="submit" className="tp-btn">
          Add
        </button>
      </form>
      {text.trim() && <p className="tp-preview" role="status">Will save: {text}</p>}
      {!d.live && <p className="tp-help" id="tp-add-hint">
        <span className="tp-mono tp-grammar">Title #research fri 90m !</span> a workspace, a day, a length, ! for urgent, ~ for low.{' '}
        <kbd className="tp-mono">A</kbd> to type here.
      </p>}
      <ul className="tp-todos">
        {d.view.todos.map((t) => (
          <TodoRow key={t.id} t={t} d={d} showLength start manage />
        ))}
      </ul>
    </Sec>
  )
}

function NextEvent({ data, now: NOW }: { data: DemoData; now: Now }) {
  const next = data.events.find((e) => e.start > NOW.hour)
  return (
    <Sec title="Next event" id="tp-next-h">
      {next ? (
        <div className="tp-next">
          <p className="tp-big tp-mono">{hourLabel12(next.start)}</p>
          <p className="tp-next-title">{next.title}</p>
          <p className="tp-ink2">
            In {durationLabel(next.start - NOW.hour)}, until {hourLabel12(next.end)}
          </p>
          <p className="tp-ink2">{wsName(next.ws, data.workspaces)} calendar</p>
        </div>
      ) : (
        <p className="tp-ink2">Nothing else today.</p>
      )}
      <dl className="tp-kv">
        <div>
          <dt>Free time left today</dt>
          <dd className="tp-mono">{durationLabel(freeLeft(data, NOW))}</dd>
        </div>
      </dl>
    </Sec>
  )
}

function Deadlines({ data }: { data: DemoData }) {
  const list = data.week.filter((e) => e.kind === 'deadline')
  return (
    <Sec title="Deadlines this week" id="tp-dl-h">
      <ul className="tp-list">
        {list.map((e) => (
          <li key={e.title} className="tp-line">
            <span className="tp-line-main">
              {e.title} {e.day <= 2 && <Urgent />}
              <span className="tp-ink2 tp-block">{e.day === 0 ? 'Today' : e.day === 1 ? 'Tomorrow' : `In ${e.day} days`}</span>
            </span>
            <span className="tp-mono tp-ink2">
              {dayName(data.weekDays, e.day).slice(0, 3)} {hourLabel12(e.start)}
            </span>
          </li>
        ))}
      </ul>
    </Sec>
  )
}

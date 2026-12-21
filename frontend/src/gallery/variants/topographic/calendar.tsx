// Topographic: Calendar faces the far ranges. The week is a stack of elevation profiles, one per day, read
// top to bottom: events rise as plateaus tinted by the land's colors, deadlines as sharp peaks, today's
// profile carries the Now line. Adding an event in plain words puts a new plateau on its day.

import type { FormEvent } from 'react'
import { DAY_END, DAY_START, NOW, WEEK_DAYS, hourLabel12, type SampleEvent } from '../../sample'
import type { Demo } from '../../useDemo'
import { tintK, useSize } from './ground'
import { LandSil, Place, PlateHead, Tint } from './place'
import { blockProfile, closeBelow } from './profiles'
import { BAND } from './frames'
import type { Look } from './spatial'
import type { Palette } from './terrain/palette'
import { fitLabels } from './weeklabels'

const SPAN = DAY_END - DAY_START
const TICKS = [8, 10, 12, 14, 16, 18, 20, 22]

function weekDays(offset: number): string[] {
  if (offset === 0) return WEEK_DAYS
  return WEEK_DAYS.map((label, i) => {
    const dt = new Date(2026, 11, 14 + 7 * offset + i)
    return `${label.slice(0, 3)} ${dt.getDate()}`
  })
}

export function CalendarScreen({ d, compact, look }: { d: Demo; compact: boolean; look: Look }) {
  const wk = d.view.week
  const off = d.state.weekOffset
  const submit = (e: FormEvent) => {
    e.preventDefault()
    d.addEvent()
  }
  const nav = (
    <div className="tp-seg" role="group" aria-label="Week">
      <button type="button" onClick={d.prevWeek}>
        Previous
      </button>
      <button type="button" aria-pressed={off === 0} onClick={() => d.thisWeek(off)}>
        This week
      </button>
      <button type="button" onClick={d.nextWeek}>
        Next
      </button>
    </div>
  )
  const add = (
    <form className="tp-add tp-add-event" onSubmit={submit}>
      <label className="tp-sr" htmlFor="tp-add-event">
        Add an event in plain words
      </label>
      <input
        id="tp-add-event"
        className="tp-input"
        value={d.state.eventText}
        onChange={(e) => d.setEventText(e.target.value)}
        placeholder="Lunch with lab Friday 12:30"
        aria-describedby="tp-add-event-hint"
      />
      <button type="submit" className="tp-btn">
        Add to calendar
      </button>
      <p className="tp-help" id="tp-add-event-hint">
        Write it as you would say it, with a day and a time.
      </p>
    </form>
  )
  const count = wk.events.filter((e) => e.kind === 'event').length
  const due = wk.events.filter((e) => e.kind === 'deadline').length
  return (
    <Place
      id="calendar"
      compact={compact}
      look={look}
      band={BAND.calendar}
      silH={compact ? 64 : 84}
      plate={
        <PlateHead title={wk.label} sub={wk.sample ? `${wk.range}. ${count} events and ${due} deadlines.` : `${wk.range}. Nothing scheduled yet.`}>
          {nav}
        </PlateHead>
      }
      tools={compact ? undefined : add}
      sil={(w, topo) => <LandSil id="tp-cal" p={look.palette} a={[-4, 31]} b={[44, 36]} w={w} h={compact ? 64 : 84} topo={topo} />}
    >
      {compact && <div className="tp-cal-add-m">{add}</div>}
      <WeekRanges days={weekDays(off)} events={wk.events} today={wk.sample ? 0 : null} p={look.palette} compact={compact} />
    </Place>
  )
}

function WeekRanges({ days, events, today, p, compact }: { days: string[]; events: SampleEvent[]; today: number | null; p: Palette; compact: boolean }) {
  const [ref, { w }] = useSize<HTMLDivElement>()
  if (compact) {
    return (
      <div ref={ref} className="tp-week-m">
        <ul className="tp-agenda tp-agenda-week">
          {days.map((day, i) => {
            const list = events.filter((e) => e.day === i).sort((a, b) => a.start - b.start)
            return (
              <li key={day} className={today === i ? 'is-today' : undefined}>
                <span className="tp-agenda-day">
                  {day}
                  {today === i && <span className="tp-ink2"> Today, now {NOW.time}</span>}
                </span>
                {list.length ? (
                  <ul>
                    {list.map((e) => (
                      <li key={e.title + e.start} className={e.kind === 'deadline' ? 'is-due' : undefined}>
                        <span className="tp-mono">{hourLabel12(e.start)}</span>
                        <span>
                          {e.title}
                          {e.kind === 'deadline' && <span className="tp-due-word">, deadline</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="tp-ink2">Nothing scheduled</span>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    )
  }
  const labelW = 120
  const rowH = 74
  const H = days.length * rowH + 26
  const x = (h: number) => labelW + ((h - DAY_START) / SPAN) * Math.max(1, w - labelW - 8)
  const k = tintK(p)
  return (
    <div ref={ref} className="tp-week">
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label="The week as stacked profiles: events rise as plateaus, deadlines as sharp peaks">
          {TICKS.map((h) => (
            <line key={h} x1={x(h)} x2={x(h)} y1={0} y2={H - 22} className="tp-week-tick" />
          ))}
          {days.map((day, i) => {
            const y0 = i * rowH
            const base = y0 + rowH - 14
            const top = base - 26
            const peakTop = base - 46
            const list = events.filter((e) => e.day === i)
            const blocks = list.map((e) => ({ start: e.start, end: e.end, peak: e.kind === 'deadline' }))
            const line = blockProfile(blocks, x, base, top, peakTop, DAY_START, DAY_END)
            const fill = closeBelow(line, x(DAY_START), x(DAY_END), base + 1)
            const isToday = today === i
            return (
              <g key={day}>
                {isToday && <rect x={0} y={y0 + 2} width={w} height={rowH - 4} rx={8} className="tp-week-today" />}
                <defs>
                  <Tint id={`tp-wk-${i}`} p={p} yLow={base - 4} yHigh={peakTop} e0={0.12} e1={0.62} k={k} yFade={base} />
                </defs>
                <path d={fill} fill={`url(#tp-wk-${i})`} />
                <path d={line} className={`tp-week-line${isToday ? ' is-today' : ''}`} />
                <text x={0} y={base - 18} className="tp-week-day">
                  {day}
                </text>
                <text x={0} y={base - 1} className="tp-week-sub">
                  {isToday ? 'Today' : list.length ? `${list.length} ${list.length === 1 ? 'item' : 'items'}` : 'Nothing scheduled'}
                </text>
                {fitLabels(list, x, w).map(({ e, title, cx, anchor }) =>
                  e.kind === 'deadline' ? (
                    <g key={e.title}>
                      <text x={cx} y={peakTop + 12} textAnchor={anchor} className="tp-week-ev tp-week-due tp-halo">
                        <title>{`${e.title}, ${hourLabel12(e.start)}, deadline`}</title>
                        {title} <tspan className="tp-week-time">{hourLabel12(e.start)}</tspan>
                        <tspan className="tp-sr-svg">, deadline</tspan>
                      </text>
                      <path d={`M ${x((e.start + e.end) / 2) - 4} ${peakTop - 7} l 4 -5 l 4 5 z`} className="tp-week-due-mark" />
                    </g>
                  ) : (
                    <text key={e.title + e.start} x={cx} y={top - 7} className="tp-week-ev tp-halo">
                      <title>{`${e.title}, ${hourLabel12(e.start)} to ${hourLabel12(e.end)}`}</title>
                      {title} <tspan className="tp-week-time">{hourLabel12(e.start)}</tspan>
                    </text>
                  ),
                )}
                {isToday && (
                  <g>
                    <line x1={x(NOW.hour)} x2={x(NOW.hour)} y1={y0 + 6} y2={base} className="tp-now-line" />
                    <circle cx={x(NOW.hour)} cy={base} r={4} className="tp-now-dot" />
                    <text x={x(NOW.hour) + 7} y={y0 + 13} className="tp-week-now tp-halo">
                      Now {NOW.time}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
          {TICKS.map((h) => (
            <text key={h} x={x(h)} y={H - 6} textAnchor={h === DAY_START ? 'start' : h === DAY_END ? 'end' : 'middle'} className="tp-sil-m tp-halo">
              {hourLabel12(h, true)}
            </text>
          ))}
        </svg>
      )}
    </div>
  )
}

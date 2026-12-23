// Contour: the cross-sections. Each is drawn at its measured width in pixels, so type stays its real size on a
// phone. The day (events stand as ridges, free time lies as water in the valleys), the week (seven profiles
// stacked), pattern coverage (strata, weakest on top), tokens over 14 days, and a workspace's summit seen from
// above (one band of rings per window, as wide as its memory; saved tabs as dotted rings outside).

import { useId } from 'react'
import type { TabView, WindowView } from '../../demo'
import { DAY_END, DAY_START, hourLabel12, type SampleEvent } from '../../sample'
import { useMedia, useWidth } from './hooks'
import { bands, labelRows, ringPath, ringPoint } from './layout'
import { daySpan } from './now'
import { dayBlocks, durationLabel, profilePath, seriesPath, strataPath, type Stratum } from './profile'

const SPAN = DAY_END - DAY_START
/** Room for a window's callout beside its summit, in pixels. */
const RING_LABEL_W = 158
/** Widest event label on a phone's week, in pixels. */
const LABEL_MAX = 100

/** Rough text width for label rows (mono and sans at 12 to 13 px). */
const textW = (s: string, px = 7.2) => s.length * px

function Hatch({ id, look = 'ground' }: { id: string; look?: 'ground' | 'water' }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform={look === 'ground' ? 'rotate(45)' : undefined}>
      <line x1="0" y1="0" x2={look === 'ground' ? 0 : 6} y2={look === 'ground' ? 6 : 0} className={look === 'ground' ? 'ct-hatch' : 'ct-hatch-water'} />
    </pattern>
  )
}

// ---- the day

export function DayProfile({ events, free, nowH, nowTime, narrow }: { events: SampleEvent[]; free: { start: number; end: number }[]; nowH: number; nowTime: string; narrow: boolean }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const uid = useId().replace(/:/g, '')
  const blocks = dayBlocks(events, free)
  const H = 196
  const left = 4
  const right = 4
  const x = (h: number) => left + ((h - DAY_START) / SPAN) * Math.max(1, W - left - right)
  const top = 64 // event plateau
  const ground = 112
  const floor = 142
  const base = 162
  const y = (lv: number) => (lv >= 1 ? top : lv <= 0 ? floor : ground)
  const nowX = Math.max(0, x(nowH)) // before 8 AM, now is left of the drawing
  const evs = blocks.filter((b) => b.kind === 'event')
  const evW = evs.map((b) => textW(b.title, 7.6))
  const evX = evs.map((b, i) => Math.max(0, Math.min(x(b.start), W - 2 - evW[i])))
  const rows = labelRows(evX, evW)
  const hours = narrow ? [8, 12, 16, 20] : [8, 10, 12, 14, 16, 18, 20, 22]

  return (
    <div ref={ref} className="ct-profile ct-day">
      {W > 0 ? (
        <svg width={W} height={H} role="img" aria-label={`The day from 8 AM to 10 PM: ${evs.length} events, ${durationLabel(free.reduce((s, f) => s + f.end - f.start, 0))} free, now ${nowTime}`}>
          <defs>
            <Hatch id={`g${uid}`} />
            <clipPath id={`past${uid}`}>
              <rect x="0" y="0" width={nowX} height={H} />
            </clipPath>
            <clipPath id={`rest${uid}`}>
              <rect x={nowX} y="0" width={W - nowX} height={H} />
            </clipPath>
          </defs>
          {/* Ground in section, hatched. */}
          <path d={profilePath(blocks, x, y, 0.14, { base })} fill={`url(#g${uid})`} className="ct-sect-fill" />
          {/* Water in each free valley: shore-parallel lines, shorter toward the bottom. */}
          {blocks
            .filter((b) => b.kind === 'free')
            .map((b) =>
              [0, 1, 2].map((k) => {
                const inset = 0.14 + 0.1 * k
                const x1 = x(b.start + inset)
                const x2 = x(b.end - inset)
                return x2 - x1 > 6 ? <line key={`${b.start}-${k}`} x1={x1} x2={x2} y1={floor - 12 + k * 5} y2={floor - 12 + k * 5} className="ct-water-line" /> : null
              }),
            )}
          <path d={profilePath(blocks, x, y, 0.14)} className="ct-sect-line is-past" clipPath={`url(#past${uid})`} />
          <path d={profilePath(blocks, x, y, 0.14)} className="ct-sect-line" clipPath={`url(#rest${uid})`} />
          <line x1={0} x2={W} y1={base} y2={base} className="ct-axis" />
          {hours.map((h) => (
            <g key={h}>
              <line x1={x(h)} x2={x(h)} y1={base} y2={base + 5} className="ct-axis" />
              <text x={x(h)} y={base + 18} textAnchor={h === DAY_START ? 'start' : h === DAY_END ? 'end' : 'middle'} className="ct-svg-meta">
                {hourLabel12(h, true)}
              </text>
            </g>
          ))}
          <line x1={nowX} x2={nowX} y1={14} y2={base} className="ct-now" />
          <text x={nowX} y={10} textAnchor={nowX > W - 90 ? 'end' : 'middle'} className="ct-svg-now">
            Now {nowTime}
          </text>
          {evs.map((b, i) => (
            <text key={b.title} x={evX[i]} y={top - 10 - rows[i] * 16} className={b.end <= nowH ? 'ct-svg-label is-past' : 'ct-svg-label'}>
              {b.title}
            </text>
          ))}
          {blocks
            .filter((b) => b.kind === 'free' && x(b.end) - x(b.start) > 88)
            .map((b) => (
              <text key={b.start} x={(x(b.start) + x(b.end)) / 2} y={floor - 18} textAnchor="middle" className="ct-svg-free">
                {durationLabel(b.end - b.start)}
              </text>
            ))}
        </svg>
      ) : null}
    </div>
  )
}

// ---- the week: seven profiles stacked, today on top

export function WeekRidges({
  events,
  sample,
  days: WEEK_DAYS,
  nowH,
  selected,
  onSelect,
  narrow,
}: {
  events: SampleEvent[]
  sample: boolean
  /** The day labels of the shown week. */
  days: string[]
  nowH: number
  selected: SampleEvent | null
  onSelect: (e: SampleEvent) => void
  narrow: boolean
}) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const uid = useId().replace(/:/g, '')
  const dayW = narrow ? 52 : 78
  const rowH = narrow ? 70 : 74
  const axisH = 22
  const x0 = dayW
  const x = (h: number) => x0 + ((h - DAY_START) / SPAN) * Math.max(1, W - x0 - 6)
  const lift = narrow ? 16 : 20
  const hours = narrow ? [8, 12, 16, 20] : [8, 10, 12, 14, 16, 18, 20, 22]
  const H = axisH + rowH * 7

  return (
    <div ref={ref} className="ct-profile ct-week" style={{ height: H }}>
      {W > 0 ? (
        <>
          <svg width={W} height={H} aria-hidden="true">
            <defs>
              <Hatch id={`w${uid}`} />
            </defs>
            {hours.map((h) => (
              <g key={h}>
                <line x1={x(h)} x2={x(h)} y1={axisH - 5} y2={H} className="ct-grid" />
                <text x={x(h)} y={12} textAnchor={h === DAY_START ? 'start' : h === DAY_END ? 'end' : 'middle'} className="ct-svg-meta">
                  {hourLabel12(h, true)}
                </text>
              </g>
            ))}
            {WEEK_DAYS.map((_, day) => {
              const baseY = axisH + rowH * (day + 1) - 10
              const dayEvents = events.filter((e) => e.day === day)
              const blocks = dayBlocks(dayEvents, [])
              const y = (lv: number) => (lv >= 1 ? baseY - lift : baseY)
              return (
                <g key={day} className={sample && day === 0 ? 'is-today' : undefined}>
                  <path d={profilePath(blocks, x, y, 0.16, { base: baseY + 6 })} fill={`url(#w${uid})`} className="ct-sect-fill" />
                  <path d={profilePath(blocks, x, y, 0.16)} className="ct-sect-line" />
                  {dayEvents
                    .filter((e) => e.kind === 'deadline')
                    .map((e) => (
                      <path
                        key={e.title}
                        d={`M${x(e.start) - 7} ${baseY} L${x(e.start)} ${baseY - lift - 12} L${x(e.start) + 7} ${baseY}`}
                        className="ct-deadline-peak"
                      />
                    ))}
                  {sample && day === 0 ? (
                    <line x1={x(nowH)} x2={x(nowH)} y1={axisH + rowH * day + 2} y2={baseY + 6} className="ct-now" />
                  ) : null}
                </g>
              )
            })}
          </svg>
          {WEEK_DAYS.map((label, day) => {
            const top = axisH + rowH * day
            const dayEvents = events.filter((e) => e.day === day).sort((a, b) => a.start - b.start)
            // On a phone a long title is cut to LABEL_MAX (the full title is in its name and on Selected).
            const widths = dayEvents.map((e) => Math.min(narrow ? LABEL_MAX : 1e9, textW(e.title, 7.6) + (e.kind === 'deadline' ? 14 : 0)))
            // A label that would run past the right edge ends at it instead.
            const starts = dayEvents.map((e, i) => Math.max(x0, Math.min(x(e.start) - (e.kind === 'deadline' ? 7 : 0), W - 4 - widths[i])))
            const rows = labelRows(starts, widths, 6)
            return (
              <div key={label} className="ct-week-row" style={{ top, height: rowH }} data-today={(sample && day === 0) || undefined}>
                <div className="ct-week-day" style={{ width: dayW - 8 }}>
                  <span>{label}</span>
                  {sample && day === 0 ? <span className="ct-week-today">Today</span> : null}
                </div>
                {dayEvents.map((e, i) => (
                  <button
                    key={`${e.title}-${e.start}`}
                    type="button"
                    className="ct-ev"
                    data-kind={e.kind}
                    aria-pressed={selected === e}
                    style={{ left: starts[i], top: rowH - 10 - lift - 20 - rows[i] * 17 - (e.kind === 'deadline' ? 12 : 0), maxWidth: narrow ? LABEL_MAX : undefined }}
                    onClick={() => onSelect(e)}
                    aria-label={`${e.title}, ${label}, ${hourLabel12(e.start)} to ${hourLabel12(e.end)}${e.kind === 'deadline' ? ', deadline' : ''}`}
                  >
                    {e.kind === 'deadline' ? <span className="ct-ev-mark" aria-hidden="true" /> : null}
                    <span className="ct-ev-text">{e.title}</span>
                  </button>
                ))}
              </div>
            )
          })}
          {sample ? (
            <span className="ct-week-now" style={{ left: x(nowH), top: axisH + 2 }}>
              Now
            </span>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

// ---- tokens: 14 days as one profile against nothing but its own scale

export function TokenProfile({ values, now, height = 54, today = true }: { values: number[]; now: number; height?: number; today?: boolean }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const uid = useId().replace(/:/g, '')
  // Never 0: with no use yet every day sits on the axis.
  const top = Math.max(...values, 1e-9)
  const [first, last] = daySpan(now, values.length)
  const d = seriesPath(values, W, height - 4, top)
  const lastX = W
  const lastY = height - 4 - (values[values.length - 1] / top) * (height - 4)
  return (
    <div ref={ref} className="ct-profile ct-tokens">
      {W > 0 && values.length > 0 ? (
        <svg width={W} height={height + 16} aria-hidden="true">
          <defs>
            <Hatch id={`t${uid}`} />
          </defs>
          <path d={`${d} L${W} ${height} L0 ${height} Z`} fill={`url(#t${uid})`} className="ct-sect-fill" />
          <path d={d} className="ct-sect-line" />
          <line x1="0" x2={W} y1={height} y2={height} className="ct-axis" />
          {today ? <circle cx={lastX - 2} cy={lastY} r="3" className="ct-today-dot" /> : null}
          <text x="0" y={height + 13} className="ct-svg-meta">
            {first}
          </text>
          <text x={W} y={height + 13} textAnchor="end" className="ct-svg-meta">
            {last}
          </text>
        </svg>
      ) : null}
    </div>
  )
}

// ---- a workspace's summit from above: one band per window, labeled by callouts on either side

export function SummitRings({
  windows,
  tabs,
  interval,
  seed,
  narrow,
  liveGb,
  onFlip,
}: {
  windows: WindowView[]
  tabs: TabView[]
  interval: number
  seed: number
  narrow: boolean
  liveGb: number
  onFlip: (i: number) => void
}) {
  const [ref, W] = useWidth<HTMLDivElement>()
  // Asleep windows lie at the foot (outermost, dashed); live ones build the peak, largest first.
  const order = [...windows].sort((a, b) => Number(a.mode === 'live') - Number(b.mode === 'live') || b.memGb - a.memGb)
  const short = useMedia('(max-height: 840px)')
  const H = narrow ? 240 : short ? 268 : 330
  const cx = W / 2
  const cy = H / 2
  const tabGap = 8
  const wob = 0.07
  // Leave room for the callouts on both sides (LABEL_W each) on a desktop.
  const roomX = narrow ? W * 0.4 : W / 2 - RING_LABEL_W - tabs.length * tabGap - 18
  const outer = Math.max(48, Math.min(narrow ? W * 0.4 : W * 0.21, roomX, (H / 2 - 12) / 0.86 - tabs.length * tabGap))
  const core = 14
  const b = bands(
    order.map((w) => w.memGb),
    core,
    outer - core,
  )
  const rim = outer + tabs.length * tabGap + 18
  const sides = order.map((_, i) => (i % 2 === 0 ? 1 : -1))
  const callouts = order.map((_, i) => {
    const side = sides[i]
    const same = order.map((__, j) => j).filter((j) => sides[j] === side)
    const k = same.indexOf(i)
    const y = cy + (k - (same.length - 1) / 2) * 62
    const r = b[i].mid
    const t = Math.asin(Math.max(-0.9, Math.min(0.9, (y - cy) / (0.86 * r))))
    const p = ringPoint(cx, cy, r, seed, side > 0 ? t : Math.PI - t, wob)
    return { side, y, p, edge: cx + side * rim }
  })

  return (
    <div ref={ref} className="ct-summit" style={{ height: H }}>
      {W > 0 ? (
        <>
          <svg width={W} height={H} aria-hidden="true">
            {/* Saved tabs: dotted rings outside the windows, by their Close mode. */}
            {tabs.map((t, i) => (
              <path key={`t${i}`} d={ringPath(cx, cy, outer + tabGap * (i + 1), seed, wob)} className="ct-tab-ring" data-mode={t.mode} />
            ))}
            {order.map((w, i) => {
              const band = b[i]
              // Inner lines every contour interval of this window's memory.
              const n = Math.max(0, Math.round(w.memGb / interval) - 1)
              return (
                <g key={w.title} className={w.mode === 'live' ? 'ct-band is-live' : 'ct-band'}>
                  <path d={ringPath(cx, cy, band.outer, seed, wob)} className="ct-band-edge" />
                  {Array.from({ length: n }, (_, k) => {
                    const r = band.outer - ((k + 1) / (n + 1)) * (band.outer - band.inner)
                    return <path key={k} d={ringPath(cx, cy, r, seed, wob)} className="ct-band-line" />
                  })}
                </g>
              )
            })}
            <path d={`M${cx} ${cy - 7} L${cx + 6} ${cy + 4} L${cx - 6} ${cy + 4} Z`} className="ct-peak-mark" />
            {narrow
              ? null
              : callouts.map((c, i) => (
                  <g key={i} className={order[i].mode === 'live' ? 'ct-callout is-live' : 'ct-callout'}>
                    <path d={`M${c.p.x.toFixed(1)} ${c.p.y.toFixed(1)} L${(c.edge - c.side * 14).toFixed(1)} ${c.y.toFixed(1)} L${c.edge.toFixed(1)} ${c.y.toFixed(1)}`} className="ct-leader" />
                    <circle cx={c.p.x} cy={c.p.y} r="3.2" className="ct-callout-dot" />
                  </g>
                ))}
          </svg>
          <span className="ct-summit-spot" style={{ left: cx + 9, top: cy - 9 }}>
            {liveGb.toFixed(2)} GB live
          </span>
          {narrow
            ? null
            : order.map((w, i) => {
                const c = callouts[i]
                return (
                  <button
                    key={w.title}
                    type="button"
                    className="ct-ring-label"
                    data-side={c.side > 0 ? 'right' : 'left'}
                    aria-pressed={w.mode === 'live'}
                    style={{ left: c.edge, top: c.y }}
                    onClick={() => onFlip(w.index)}
                    title={w.mode === 'live' ? 'Live. Click to put it to sleep.' : 'Asleep. Click to wake it.'}
                  >
                    <span className="ct-ring-name">{w.title}</span>
                    <span className="ct-ring-meta">
                      {w.app}, {w.memGb.toFixed(2)} GB, <span className="ct-ring-state">{w.mode === 'live' ? 'Live' : 'Asleep'}</span>
                    </span>
                  </button>
                )
              })}
        </>
      ) : null}
    </div>
  )
}

// ---- pattern coverage as strata: one layer per pattern, weakest on top, each as wide as its share solved

export function Strata({ rows }: { rows: Stratum[] }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const uid = useId().replace(/:/g, '')
  const rowH = 22
  const H = rows.length * rowH
  return (
    <div className="ct-strata">
      <div className="ct-strata-scale" aria-hidden="true">
        <span />
        <span className="ct-strata-ticks">
          <span style={{ left: '0%' }}>0</span>
          <span style={{ left: '50%' }}>Half</span>
          <span style={{ left: '100%' }}>All</span>
        </span>
        <span />
      </div>
      <div className="ct-strata-body" style={{ height: H }}>
        <div ref={ref} className="ct-strata-plot" aria-hidden="true">
          {W > 0 ? (
            <svg width={W} height={H}>
              <defs>
                <Hatch id={`s${uid}`} />
              </defs>
              <line x1={W / 2} x2={W / 2} y1={0} y2={H} className="ct-grid" />
              <line x1={W} x2={W} y1={0} y2={H} className="ct-grid" />
              <path d={strataPath(rows, W, rowH)} fill={`url(#s${uid})`} className="ct-sect-fill" />
              <path d={strataPath(rows, W, rowH)} className="ct-sect-line" />
            </svg>
          ) : null}
        </div>
        <ol className="ct-strata-rows" aria-label="Pattern coverage, weakest first">
          {rows.map((r) => (
            <li key={r.name} style={{ height: rowH }} data-weak={r.share < 0.35 || undefined}>
              <span className="ct-strata-name">{r.name}</span>
              <span className="ct-strata-val ct-num">
                {r.solved} of {r.total}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

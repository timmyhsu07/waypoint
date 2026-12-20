// Topographic: landform charts. The day as a profile (busy hours rise as plateaus, free time is the valley),
// the week as one ridgeline per day (deadlines are sharp peaks), and pattern coverage as a range of peaks.
// Drawn in SVG at the element's real width so text never stretches.

import { useWidth } from './useWidth'
import { DAY_END, DAY_START, hourLabel12, type SampleEvent, type SamplePattern } from '../../sample'

const SPAN = DAY_END - DAY_START

function durationLabel(h: number): string {
  const m = Math.round(h * 60)
  const hh = Math.floor(m / 60)
  const mm = m % 60
  if (hh === 0) return `${mm} min`
  return mm === 0 ? `${hh} h` : `${hh} h ${mm} min`
}

/** Profile path: flat at `base`, rising to `top` over each block with sloped shoulders. */
function profile(blocks: { start: number; end: number; peak?: boolean }[], x: (h: number) => number, base: number, top: number, peakTop: number) {
  const sorted = [...blocks].sort((a, b) => a.start - b.start)
  const sh = 0.18
  let d = `M ${x(DAY_START)} ${base}`
  for (const b of sorted) {
    if (b.peak) {
      const m = (b.start + b.end) / 2
      d += ` L ${x(m - 0.45)} ${base} L ${x(m)} ${peakTop} L ${x(m + 0.45)} ${base}`
    } else {
      d += ` L ${x(Math.max(DAY_START, b.start - sh))} ${base}`
      d += ` C ${x(b.start - sh / 2)} ${base} ${x(b.start - sh / 2)} ${top} ${x(b.start)} ${top}`
      d += ` L ${x(b.end)} ${top}`
      d += ` C ${x(b.end + sh / 2)} ${top} ${x(b.end + sh / 2)} ${base} ${x(Math.min(DAY_END, b.end + sh))} ${base}`
    }
  }
  return d + ` L ${x(DAY_END)} ${base}`
}

const TICKS = [8, 10, 12, 14, 16, 18, 20, 22]

export function DayProfile({ events, free, now }: { events: SampleEvent[]; free: { start: number; end: number }[]; now: number }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const H = 230
  const padL = 8
  const padR = 8
  const x = (h: number) => padL + ((h - DAY_START) / SPAN) * Math.max(1, w - padL - padR)
  const base = 168
  const top = 78
  const narrow = w > 0 && w < 600
  const ticks = narrow ? [8, 12, 16, 20] : TICKS
  const d = profile(events, x, base, top, top)
  const area = `${d} L ${x(DAY_END)} ${base + 26} L ${x(DAY_START)} ${base + 26} Z`
  return (
    <div ref={ref} className="tp-chart">
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label="Today from 8 AM to 10 PM: busy hours rise, free time is the valley">
          <defs>
            <linearGradient id="tp-day-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--chart-hi)" stopOpacity="0.55" />
              <stop offset="0.55" stopColor="var(--chart-mid)" stopOpacity="0.38" />
              <stop offset="1" stopColor="var(--chart-lo)" stopOpacity="0.2" />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#tp-day-fill)" />
          {[0.25, 0.5, 0.75].map((k) => (
            <path
              key={k}
              d={profile(events, x, base, top + (base - top) * k, top)}
              fill="none"
              stroke="var(--ink-3)"
              strokeOpacity={0.28}
              strokeWidth={0.8}
            />
          ))}
          <path d={d} fill="none" stroke="var(--ink)" strokeWidth={1.4} />
          {!narrow &&
            events.map((e) => (
              <g key={e.title + e.start}>
                <text x={x(e.start)} y={top - 26} className="tp-svg-t">
                  {e.title}
                </text>
                <text x={x(e.start)} y={top - 10} className="tp-svg-m">
                  {hourLabel12(e.start)} to {hourLabel12(e.end)}
                </text>
              </g>
            ))}
          {!narrow &&
            free.map((f) => {
              // Keep the label clear of the "now" line when now falls inside this free block.
              const inside = now > f.start && now < f.end
              const cx = inside ? Math.max((x(f.start) + x(f.end)) / 2, x(now) + 62) : (x(f.start) + x(f.end)) / 2
              return (
                <text key={f.start} x={cx} y={base - 12} textAnchor="middle" className="tp-svg-m">
                  {durationLabel(f.end - f.start)} free
                </text>
              )
            })}
          <line x1={x(now)} x2={x(now)} y1={22} y2={base + 26} stroke="var(--urgent)" strokeWidth={1.5} />
          <text x={x(now) + 6} y={30} className="tp-svg-m tp-svg-now">
            Now {hourLabel12(now)}
          </text>
          <line x1={padL} x2={w - padR} y1={base + 26} y2={base + 26} stroke="var(--line)" />
          {ticks.map((h) => (
            <text key={h} x={x(h)} y={H - 6} textAnchor={h === DAY_START ? 'start' : h === DAY_END ? 'end' : 'middle'} className="tp-svg-m">
              {hourLabel12(h, true)}
            </text>
          ))}
        </svg>
      )}
      {narrow && (
        <ul className="tp-agenda">
          {[
            ...events.map((e) => ({ key: e.title + e.start, at: e.start, text: e.title, free: false })),
            ...free.map((f) => ({ key: `f${f.start}`, at: f.start, text: `${durationLabel(f.end - f.start)} free`, free: true })),
          ]
            .sort((a, b) => a.at - b.at)
            .map((r) => (
              <li key={r.key} className={r.free ? 'tp-ink3' : undefined}>
                <span className="tp-mono">{hourLabel12(r.at)}</span> {r.text}
              </li>
            ))}
        </ul>
      )}
    </div>
  )
}

export function WeekRidges({ days, events, nowDay, now }: { days: string[]; events: SampleEvent[]; nowDay: number | null; now: number }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const labelW = w < 520 ? 56 : 84
  const rowH = 62
  const H = days.length * rowH + 30
  const x = (h: number) => labelW + ((h - DAY_START) / SPAN) * Math.max(1, w - labelW - 10)
  if (w > 0 && w < 600) {
    return (
      <div ref={ref} className="tp-chart">
        <ul className="tp-agenda tp-agenda-week">
          {days.map((day, i) => {
            const list = events.filter((e) => e.day === i).sort((a, b) => a.start - b.start)
            return (
              <li key={day}>
                <span className="tp-agenda-day">{day}</span>
                {list.length ? (
                  <ul>
                    {list.map((e) => (
                      <li key={e.title + e.start} className={e.kind === 'deadline' ? 'is-due' : undefined}>
                        <span className="tp-mono">{hourLabel12(e.start)}</span> {e.title}
                        {e.kind === 'deadline' && <span className="tp-sr">, deadline</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="tp-ink3">Nothing scheduled</span>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    )
  }
  return (
    <div ref={ref} className="tp-chart">
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label="The week as ridgelines: events rise as plateaus, deadlines as sharp peaks">
          {days.map((day, i) => {
            const base = 20 + (i + 1) * rowH - 12
            const list = events.filter((e) => e.day === i)
            const blocks = list.map((e) => ({
              start: e.start,
              end: e.end,
              peak: e.kind === 'deadline',
            }))
            return (
              <g key={day}>
                <text x={0} y={base - 4} className="tp-svg-t">
                  {day}
                </text>
                <path d={profile(blocks, x, base, base - 18, base - 30)} fill="none" stroke="var(--ink)" strokeOpacity={0.85} strokeWidth={1.2} />
                <path d={profile(blocks, x, base, base - 9, base - 15)} fill="none" stroke="var(--ink-3)" strokeOpacity={0.35} strokeWidth={0.8} />
                {list.map((e) =>
                  e.kind === 'deadline' ? (
                    <text
                      key={e.title}
                      x={x((e.start + e.end) / 2) + (x((e.start + e.end) / 2) > w - 220 ? -10 : 8)}
                      y={base - 24}
                      textAnchor={x((e.start + e.end) / 2) > w - 220 ? 'end' : 'start'}
                      className="tp-svg-m tp-svg-due"
                    >
                      {e.title}, {hourLabel12(e.start)}
                    </text>
                  ) : (
                    <text key={e.title + e.start} x={x(e.start)} y={base - 23} className="tp-svg-m">
                      {e.title} {hourLabel12(e.start)}
                    </text>
                  ),
                )}
                {nowDay === i && <line x1={x(now)} x2={x(now)} y1={base - 40} y2={base + 4} stroke="var(--urgent)" strokeWidth={1.5} />}
              </g>
            )
          })}
          {TICKS.map((h) => (
            <text key={h} x={x(h)} y={H - 4} textAnchor={h === DAY_START ? 'start' : h === DAY_END ? 'end' : 'middle'} className="tp-svg-m">
              {hourLabel12(h, true)}
            </text>
          ))}
        </svg>
      )}
    </div>
  )
}

export function PatternPeaks({ patterns }: { patterns: SamplePattern[] }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const H = 170
  const base = 150
  const n = patterns.length
  const step = Math.max(1, w) / n
  return (
    <div className="tp-peaks">
      <div ref={ref} className="tp-chart">
        {w > 0 && (
          <svg width={w} height={H} role="img" aria-label="Pattern coverage as peaks: height is the share solved">
            {patterns.map((p, i) => {
              const share = p.solved / p.total
              const cx = step * (i + 0.5)
              const top = base - 18 - share * 100
              const half = step * 0.78
              const d = `M ${cx - half} ${base} C ${cx - half * 0.45} ${base} ${cx - half * 0.3} ${top} ${cx} ${top} C ${cx + half * 0.3} ${top} ${cx + half * 0.45} ${base} ${cx + half} ${base}`
              const weak = share < 1 / 3
              return (
                <g key={p.name}>
                  <path d={`${d} Z`} fill="var(--chart-mid)" fillOpacity={weak ? 0.12 : 0.22 + share * 0.3} />
                  <path
                    d={d}
                    fill="none"
                    stroke={weak ? 'var(--urgent)' : 'var(--ink)'}
                    strokeWidth={1.2}
                    strokeDasharray={weak ? '3 3' : undefined}
                  />
                  <text x={cx} y={top - 7} textAnchor="middle" className="tp-svg-m">
                    {p.solved}/{p.total}
                  </text>
                </g>
              )
            })}
            <line x1={0} x2={w} y1={base} y2={base} stroke="var(--line)" />
          </svg>
        )}
      </div>
      <ol className="tp-peak-names" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {patterns.map((p) => (
          <li key={p.name} className={p.solved / p.total < 1 / 3 ? 'is-weak' : undefined}>
            {p.name}
            {p.solved / p.total < 1 / 3 && <span className="tp-weak">Weak</span>}
          </li>
        ))}
      </ol>
    </div>
  )
}

export function TokenRidge({ values, capK }: { values: number[]; capK: number }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const H = 64
  const max = Math.max(...values, 1)
  const pts = values.map((v, i) => [(i / (values.length - 1)) * Math.max(1, w - 2) + 1, H - 6 - (v / max) * (H - 16)] as const)
  const d = pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0]} ${p[1]}`).join(' ')
  return (
    <div ref={ref} className="tp-chart">
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label={`Tokens per day for 14 days, highest ${max}K, cap ${capK}K`}>
          <path d={`${d} L ${w - 1} ${H - 6} L 1 ${H - 6} Z`} fill="var(--chart-mid)" fillOpacity={0.3} />
          <path d={d} fill="none" stroke="var(--ink)" strokeWidth={1.2} />
          <line x1={0} x2={w} y1={H - 6} y2={H - 6} stroke="var(--line)" />
        </svg>
      )}
    </div>
  )
}

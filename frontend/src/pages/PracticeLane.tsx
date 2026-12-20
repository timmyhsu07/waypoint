import type { PracticeSession } from '../api'

/** DEC4: one day column's practice lane, a narrow hatched strip at the left edge with a block per session. */
export function PracticeLane({
  sessions,
  date,
  from,
  to,
}: {
  sessions: PracticeSession[]
  /** The column's day, YYYY-MM-DD. */
  date: string
  from: number
  to: number
}) {
  const [y, m, d] = date.split('-').map(Number)
  const lo = new Date(y, m - 1, d, from).getTime()
  const hi = new Date(y, m - 1, d, to).getTime()
  const span = hi - lo
  const blocks = sessions
    .map((s) => ({ s, a: Math.max(s.start_ms, lo), b: Math.min(s.end_ms, hi) }))
    .filter((x) => x.b > x.a)
  if (blocks.length === 0) return null
  return (
    <div className="cal-lane" aria-hidden="true">
      {blocks.map(({ s, a, b }) => (
        <span
          key={s.start_ms}
          className="cal-lane-block"
          title={`Practice ${Math.round(s.minutes)}m`}
          style={{ top: `${((a - lo) / span) * 100}%`, height: `${((b - a) / span) * 100}%` }}
        />
      ))}
    </div>
  )
}

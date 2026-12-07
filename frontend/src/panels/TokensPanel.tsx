import { useState } from 'react'
import type { Usage } from '../api'
import { capLine, colWidth, dayLine, dayName, jobBars, jobName, tokenChart } from './tokens'

export type Range = 7 | 14 | 30
const RANGES: Range[] = [7, 14, 30]

function k(tokens: number): string {
  return `${(tokens / 1000).toFixed(1)}K`
}

/**
 * K11 Tokens (07): [7D] [14D] [30D], tokens per day as a block chart (today in --today, the picked day in the
 * accent), the picked day's line and its jobs one per line, each job's share of the range as a bar with its %,
 * and the cap spelled out. Every part has a label saying what it shows.
 */
export function Tokens({ usage, range, onRange }: { usage: Usage | null; range: Range; onRange: (r: Range) => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  if (usage === null) return <div className="sb k">Loading</div>
  const days = usage.days
  const chart = tokenChart(days)
  const w = colWidth(days.length)
  const gap = days.length >= 30 ? '' : ' '
  const sel = picked !== null && picked < days.length ? picked : days.length - 1
  const total = days.reduce((n, d) => n + d.tokens, 0)
  const day = days[sel]

  return (
    <div className="sb">
      <div className="tok-ranges">
        {RANGES.map((r) => (
          <button
            key={r}
            className={r === range ? 'opt on' : 'opt'}
            aria-pressed={r === range}
            onClick={() => {
              setPicked(null)
              onRange(r)
            }}
          >
            [{r}D]
          </button>
        ))}
        <span className="k" style={{ marginLeft: 'auto' }}>
          {k(total)} · avg {k(total / Math.max(1, days.length))}/d
        </span>
      </div>
      <div className="tok-label">Tokens per day · highest {chart.top / 1000}K</div>
      <div style={{ display: 'flex', gap: 6 }}>
        <div className="k tok-y">
          <span>{chart.top / 1000}K</span>
          <span>{chart.top / 2000}K</span>
          <span>0</span>
        </div>
        <div className="tchart" role="group" aria-label="Tokens per day">
          {chart.cols.map((c, i) => (
            <button
              key={days[i].date}
              className={i === sel ? 'tcol sel' : i === days.length - 1 ? 'tcol today' : 'tcol'}
              aria-label={c.aria}
              aria-pressed={i === sel}
              onClick={() => setPicked(i)}
            >
              {c.cells.map((cell, r) => (
                <span key={r}>{cell.repeat(w) + gap}</span>
              ))}
            </button>
          ))}
        </div>
      </div>
      <div className="k tok-x">
        <span>{days.length ? dayName(days[0].date) : ''}</span>
        <span>Today</span>
      </div>
      {day ? (
        <div className="tok-part">
          <div className="tok-label">Picked day · click a column</div>
          <div className="tok-day">{dayLine(day)}</div>
          {Object.entries(day.jobs)
            .sort((a, b) => b[1] - a[1])
            .map(([job, n]) => (
              <div key={job} className="tok-row">
                <span className="k">{jobName(job)}</span>
                <span>{k(n)}</span>
              </div>
            ))}
          {Object.keys(day.jobs).length === 0 ? <div className="k tok-row">No model calls</div> : null}
        </div>
      ) : null}
      <div className="tok-part">
        <div className="tok-label">By job · last {days.length} days · bar = share of all tokens</div>
        {jobBars(days).map((j) => (
          <div key={j.name} className="tok-job">
            <span className="k">{j.name}</span>
            <span className="bar">{j.bar}</span>
            <span className="tok-n">{j.v}</span>
            <span className="k tok-n">{j.pct}</span>
          </div>
        ))}
        {jobBars(days).length === 0 ? <div className="k tok-row">No model calls in this range</div> : null}
      </div>
      <div className="k tok-part">{capLine(days, usage.cap.daily_token_cap)}</div>
    </div>
  )
}

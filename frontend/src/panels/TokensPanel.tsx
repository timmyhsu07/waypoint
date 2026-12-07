import { useState } from 'react'
import type { Usage } from '../api'
import { capLine, colWidth, dayLine, dayName, jobBars, tokenChart } from './tokens'

export type Range = 7 | 14 | 30
const RANGES: Range[] = [7, 14, 30]

function k(tokens: number): string {
  return `${(tokens / 1000).toFixed(1)}K`
}

/**
 * K11 Tokens (07): [7D] [14D] [30D], tokens per day as a block chart (today in --today, the picked day in the
 * accent), the picked day's line and its jobs, per-job bars over the range, and the cap.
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
        <>
          <div className="tok-day">{dayLine(day)}</div>
          <div className="k" style={{ marginBottom: 4 }}>
            {Object.entries(day.jobs)
              .map(([job, n]) => `${job} ${k(n)}`)
              .join(' · ') || 'No model calls'}
          </div>
        </>
      ) : null}
      {jobBars(days).map((j) => (
        <div key={j.name} className="tok-job">
          <span className="k">{j.name}</span>
          <span className="bar">{j.bar}</span>
          <span style={{ textAlign: 'right' }}>{j.v}</span>
        </div>
      ))}
      <div className="k" style={{ marginTop: 4 }}>
        {capLine(days, usage.cap.daily_token_cap)}
      </div>
    </div>
  )
}

// Topographic: tokens per day as a small ridge, today's day marked. The cap is drawn as a level
// line when it is within reach of the chart; when it is far above, the chart says how far instead of
// squashing the days.

import { closeBelow, smoothPath } from './profiles'
import { useWidth } from './useWidth'

export function TokenRidge({ values, capK, height = 74 }: { values: number[]; capK: number; height?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  if (!values.length) return <div ref={ref} className="tp-tokens" />
  const max = Math.max(...values)
  const top = Math.max(0.1, max * 1.25)
  const capIn = capK <= top * 1.6
  const scaleTop = capIn ? Math.max(top, capK * 1.08) : top
  const H = height
  const base = H - 18
  const y = (v: number) => base - (v / scaleTop) * (base - 6)
  const pts = values.map((v, i) => ({ x: 4 + (values.length === 1 ? 0.5 : i / (values.length - 1)) * Math.max(1, w - 8), y: y(v) }))
  const line = smoothPath(pts, 0.35)
  const last = pts[pts.length - 1]
  const peak = values.indexOf(max)
  return (
    <div ref={ref} className="tp-tokens">
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label={`Tokens per day, last ${values.length} days, highest ${max}K, today ${values[values.length - 1]}K, cap ${capK}K`}>
          <path d={closeBelow(line, pts[0].x, last.x, base)} className="tp-tok-fill" />
          <path d={line} className="tp-tok-line" />
          <line x1={0} x2={w} y1={base} y2={base} className="tp-tok-base" />
          {capIn && (
            <>
              <line x1={0} x2={w} y1={y(capK)} y2={y(capK)} className="tp-tok-cap" />
              <text x={0} y={y(capK) - 4} className="tp-sil-m">
                Cap {capK}K
              </text>
            </>
          )}
          <circle cx={pts[peak].x} cy={pts[peak].y} r={2.5} className="tp-summit" />
          <text x={pts[peak].x} y={pts[peak].y - 6} textAnchor="middle" className="tp-sil-m">
            {max}K
          </text>
          <circle cx={last.x} cy={last.y} r={4} className="tp-now-dot" />
          <text x={0} y={H - 3} className="tp-sil-m">
            {values.length > 1 ? `${values.length - 1}d ago` : ''}
          </text>
          <text x={w} y={H - 3} textAnchor="end" className="tp-sil-m">
            Today {values[values.length - 1]}K
          </text>
        </svg>
      )}
      {!capIn && max > 0 && <p className="tp-tok-note">The {capK}K cap is {Math.round(capK / max)}x the busiest day, above this chart.</p>}
    </div>
  )
}

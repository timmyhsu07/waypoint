// The Now panel's sun (sun.ts draws the frames). The text is changed in place about eight times a second, without React,
// and only while it can be seen: not in a hidden window, with Control's switch off, or with reduced motion.

import { useEffect, useMemo, useRef } from 'react'
import { clock12, hourTick } from './helpers'
import type { Ctx } from './parts'
import { FROM, sunFrame, TO, WATER, WIDE, type Frame } from './sunrise'

const CW = 7.8
const H = 14
const LEFT = 42
const LAYERS = ['corona', 'ahead', 'past', 'event'] as const
const STEP_MS = 120

export function Sun({ ctx }: { ctx: Ctx }) {
  const { now } = ctx.hub.v
  const moves = ctx.c.values.motion
  const events = ctx.hub.events.filter((e) => e.day === now.day)
  const spans = JSON.stringify(events.map((e) => ({ start: e.start, end: e.end })))
  const still = useMemo(() => sunFrame(0, now.hour, JSON.parse(spans)), [now.hour, spans])
  const root = useRef<SVGSVGElement>(null)
  const rows = TO - FROM

  useEffect(() => {
    const svg = root.current
    if (!svg || !moves) return
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const lines = (name: string) => [...svg.querySelectorAll<SVGTextElement>(`[data-layer="${name}"] text`)]
    const texts = [...LAYERS, 'water' as const].map((name) => ({ name, at: lines(name) }))
    const seen = JSON.parse(spans)
    const t0 = performance.now()
    let timer = 0
    const draw = (f: Frame) => texts.forEach(({ name, at }) => at.forEach((el, i) => {
      if (el.textContent !== f[name][i]) el.textContent = f[name][i]
    }))
    const set = () => {
      window.clearInterval(timer)
      timer = 0
      if (!document.hidden && !calm?.matches) timer = window.setInterval(() => draw(sunFrame((performance.now() - t0) / 1000, now.hour, seen)), STEP_MS)
      else draw(still)
    }
    set()
    document.addEventListener('visibilitychange', set)
    calm?.addEventListener('change', set)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', set)
      calm?.removeEventListener('change', set)
      draw(still)
    }
  }, [moves, now.hour, spans, still])

  const wide = LEFT + WIDE * CW + 2
  return (
    <svg ref={root} className="cc-sun" viewBox={`0 0 ${wide} ${(rows + WATER) * H + 5}`} role="img" data-moves={moves || undefined}
      aria-label={`The day, 8 AM to 10 PM: ${events.map((e) => `${e.title} ${clock12(e.start)} to ${clock12(e.end)}`).join(', ')}`}>
      <defs>
        <linearGradient id="cc-sun" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={rows * H}>
          <stop offset="0" stopColor="var(--sunTop)" />
          <stop offset="0.8" stopColor="var(--sunLow)" />
        </linearGradient>
      </defs>
      {Array.from({ length: rows }, (_, i) => (
        <text key={i} className="hr" x={LEFT - 6} y={i * H + 11} textAnchor="end" data-now={still.now?.row === i || undefined}>
          {hourTick(FROM + i).replace(' ', '').toLowerCase()}
        </text>
      ))}
      {LAYERS.map((name) => (
        <g key={name} data-layer={name}>
          {still[name].map((line, i) => (
            <text key={i} x={LEFT} y={i * H + 11}>
              {line}
            </text>
          ))}
        </g>
      ))}
      <g data-layer="water">
        {still.water.map((line, i) => (
          <text key={i} x={LEFT} y={(rows + i) * H + 15}>
            {line}
          </text>
        ))}
      </g>
      {still.now && <rect className="cur" x={LEFT + still.now.cell * CW} y={still.now.row * H} width="3" height={H} />}
    </svg>
  )
}

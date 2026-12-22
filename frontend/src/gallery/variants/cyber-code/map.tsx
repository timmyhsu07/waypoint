// Cyber code: the Map. The Now panel on the left and the workspace deck beside it, drawn on a character grid:
// box frames in each workspace's color, and a wire from each box into Now that carries its next event. A window is
// a line of code; an asleep one is commented out.

import type { CSSProperties, ReactNode } from 'react'
import { bar, clock12, evWhen, hourTick, liveMem, nextFor, span, sunRows, tagOf, wsColor } from './helpers'
import { Cmd, Frame, KV, Tear, type Ctx } from './parts'

const COLS = 133
const BOX = 41
const COLX = [4, 48, 92]
/** Where a wire meets its box, from the box's left edge. */
const PORT = 36
const FROM = 8
const TO = 22

/** Places text on the grid: x and w in columns, y in rows. */
function At({ x, y, w, className = '', style, children }: { x: number; y: number; w?: number; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <div className={`cc-at ${className}`} style={{ '--x': x, '--y': y, '--w': w, ...style } as CSSProperties}>
      {children}
    </div>
  )
}

/** The day as a sun: a row per hour, solid once it has passed, in the workspace's color where something is on. */
function Sun({ ctx }: { ctx: Ctx }) {
  const { now, week } = ctx.d.view
  const events = week.events.filter((e) => e.day === 0)
  const rows = sunRows(TO - FROM, 24)
  const H = 14
  const CW = 7.8
  return (
    <svg
      className="cc-sun"
      viewBox={`0 0 236 ${rows.length * H}`}
      role="img"
      aria-label={`The day, 8 AM to 10 PM: ${events.map((e) => `${e.title} ${clock12(e.start)} to ${clock12(e.end)}`).join(', ')}`}
    >
      <defs>
        <linearGradient id="cc-sun" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={rows.length * H}>
          <stop offset="0" stopColor="var(--sunTop)" />
          <stop offset="0.75" stopColor="var(--sunLow)" />
        </linearGradient>
        <pattern id="cc-ahead" width="3.9" height="4" patternUnits="userSpaceOnUse">
          <rect width="1.5" height="1.5" fill="var(--sunLow)" />
        </pattern>
      </defs>
      {rows.map((cells, i) => {
        const h = FROM + i
        const w = cells * CW
        const x = 142 - w / 2
        // Below the middle the slats thin out, like the old HUD's sun.
        const th = i < 7 ? H - 1 : H - 2 - (i - 6) * 0.9
        const past = Math.max(0, Math.min(1, now.hour - h))
        const pw = Math.round(past * cells) * CW
        const on = events.filter((e) => e.start < h + 1 && e.end > h)
        return (
          <g key={h}>
            <text x="36" y={i * H + 11} textAnchor="end" data-now={Math.floor(now.hour) === h || undefined}>
              {hourTick(h).replace(' ', '').toLowerCase()}
            </text>
            <rect x={x} y={i * H} width={w} height={th} fill="url(#cc-ahead)" />
            <rect x={x} y={i * H} width={pw} height={th} fill="url(#cc-sun)" />
            {on.map((e) => {
              const a = Math.max(0, e.start - h)
              const b = Math.min(1, e.end - h)
              return <rect key={e.title} x={x + a * w} y={i * H} width={(b - a) * w} height={th} fill={`var(--${e.ws})`} />
            })}
          </g>
        )
      })}
    </svg>
  )
}

function Now({ ctx }: { ctx: Ctx }) {
  const v = ctx.d.view
  const today = v.week.events.filter((e) => e.day === 0).sort((a, b) => a.start - b.start)
  const next = today.find((e) => e.start > v.now.hour)
  return (
    <Frame tag="NOW" label="Now" focal className="cc-now">
      <div className="cc-date">{v.now.dateLong}</div>
      <div className="cc-clock">{v.now.time}</div>
      <Sun ctx={ctx} />
      <ul className="cc-events" aria-label="Today's events">
        {today.map((e) => {
          const past = e.end <= v.now.hour
          return (
            <li key={`${e.start}${e.title}`} style={wsColor(e.ws)} className={past ? 'com' : ''}>
              {past && '// '}
              <span className="wc">{hourTick(e.start)}</span> {e === next ? <b className="nx">{e.title}</b> : e.title}
            </li>
          )
        })}
      </ul>
      <div className="cc-buf">
        {next ? (
          <KV k="next in">
            <span className="num">{span(Math.round((next.start - v.now.hour) * 60))}</span>
          </KV>
        ) : (
          <div className="com">// nothing else today</div>
        )}
        <KV k="due today">
          <span className="num">{span(v.freeTime.dueMin)}</span>
        </KV>
        <KV k="done">
          <Tear value={v.doneCount.done} className="num">
            {v.doneCount.done} of {v.doneCount.total}
          </Tear>
        </KV>
        <div className="cc-cmds">
          <Cmd ctx={ctx} cmd="today" />
          <Cmd ctx={ctx} cmd="focus" label={v.focus.running ? 'Stop the focus timer' : 'Start the focus timer'} />
        </div>
      </div>
    </Frame>
  )
}

function Box({ ctx, i, x, y, h }: { ctx: Ctx; i: number; x: number; y: number; h: number }) {
  const ws = ctx.d.view.workspaces[i]
  const t = tagOf(ws.short)
  const mem = liveMem(ws.windows)
  const [on, off] = bar(mem / ctx.d.view.memBudgetGb, 12)
  const mine = ctx.todos.filter((q) => q.ws === ws.id).sort((a, b) => Number(a.done) - Number(b.done))
  const shown = mine.slice(0, 2)
  const sel = ctx.d.state.wsIndex === i
  return (
    <section className="cc-ws" aria-label={ws.name} data-sel={sel || undefined} style={wsColor(ws.id)}>
      <At x={x + 2} y={y} className="ttl">
        <button type="button" aria-pressed={sel} onClick={() => ctx.run(`ws ${t}`)}>
          {' '}
          {ws.name.toLowerCase()}{' '}
        </button>
      </At>
      <At x={x + BOX - 14} y={y} w={12} className="st">
        <span className="com"> {`${ws.live} of ${ws.windows.length} open`} </span>
      </At>
      <At x={x + 1.4} y={y + 1} className="cc-boxtag">
        <span aria-hidden>{ws.short}</span>
      </At>
      <At x={x + 5} y={y + 1} w={34} className="com">
        // {ws.sub}
      </At>
      <At x={x + 5} y={y + 2} w={34}>
        <span className="k">mem </span>
        <span className="wc">{on}</span>
        <span className="off">{off}</span>
        <Tear value={mem} className="num">
          {' '}
          {mem.toFixed(1)} GB
        </Tear>
      </At>
      {ws.windows.map((w, k) => {
        const live = w.mode === 'live'
        return (
          <At key={w.index} x={x + 5} y={y + 3 + k} w={35}>
            <button
              type="button"
              className="cc-line"
              data-off={!live || undefined}
              aria-label={`${w.app}, ${w.title}: ${live ? 'open, click to sleep' : 'asleep, click to wake'}`}
              title={live ? 'Open' : 'Asleep'}
              onClick={() => ctx.run(`win ${t} ${k + 1}`)}
            >
              <span className="gut">{k + 1} </span>
              {!live && '// '}
              <span className="fn">{w.app.toLowerCase().replace(/\s+/g, '')}</span>
              <span className="p">(</span>
              <span className="str">"{w.title}"</span>
              <span className="p">)</span>
            </button>
          </At>
        )
      })}
      {shown.map((q, k) => (
        <At key={q.id} x={x + 2} y={y + h - 5 + k} w={37}>
          <button type="button" className="cc-line cc-td" role="checkbox" aria-checked={q.done} aria-label={`${q.text}, ${q.when}`} onClick={() => ctx.run(`done ${q.n}`)}>
            <span className="wc">{q.done ? '[x]' : '[ ]'} </span>
            <span className={q.done ? 'dn' : ''}>{q.text}</span>
            <span className={`when ${q.urgent && !q.done ? 'hot' : 'num'}`}>{q.when.replace('Stale ', '')}{q.when.startsWith('Stale') ? ' late' : ''}</span>
          </button>
        </At>
      ))}
      <At x={x + 2} y={y + h - 2} w={38} className="cc-cmds">
        {ws.state !== 'Live' && <Cmd ctx={ctx} cmd={`wake ${t}`} />}
        {ws.state !== 'Asleep' && <Cmd ctx={ctx} cmd={`sleep ${t}`} />}
        {mine.length > shown.length && <Cmd ctx={ctx} cmd="todos" label={`${mine.length - shown.length} more to dos, list them`} />}
      </At>
    </section>
  )
}

export function MapPage({ ctx }: { ctx: Ctx }) {
  const v = ctx.d.view
  const wins = (ids: number[]) => Math.max(...ids.map((i) => v.workspaces[i].windows.length))
  const h1 = 9 + wins([0, 1, 2])
  const h2 = 9 + wins([3, 4])
  const y2 = h1 + 7
  const rows = y2 + h2
  const place = v.workspaces.map((_, i) => ({ x: COLX[i % 3], y: i < 3 ? 0 : y2, h: i < 3 ? h1 : h2 }))
  // One row each in the gap between the decks, ordered so no wire crosses another.
  const lane = [h1 + 1, h1 + 2, h1 + 3, h1 + 5, h1 + 4]
  return (
    <div className="cc-map">
      <Now ctx={ctx} />
      <div className="cc-grid" style={{ '--cols': COLS, '--rows': rows } as CSSProperties}>
        <svg viewBox={`0 0 ${COLS} ${rows}`} preserveAspectRatio="none" aria-hidden>
          {v.workspaces.map((ws, i) => {
            const { x, y, h } = place[i]
            const px = x + PORT
            const ly = lane[i] + 0.5
            const top = y + 0.5
            const bot = y + h - 0.5
            return (
              <g key={ws.id} style={wsColor(ws.id)} data-sel={ctx.d.state.wsIndex === i || undefined}>
                <path d={`M${x + 0.5} ${top}H${x + BOX - 0.5}V${bot}H${x + 0.5}Z`} />
                <path d={`M0 ${ly}H${px}V${i < 3 ? bot : top}`} />
              </g>
            )
          })}
          <path className="log" d={`M${COLX[2] + 0.5} ${y2 + 0.5}H${COLX[2] + BOX - 0.5}V${y2 + h2 - 0.5}H${COLX[2] + 0.5}Z`} />
        </svg>
        {v.workspaces.map((ws, i) => {
          const e = nextFor(v.week.events, ws.id, v.now.hour)
          return (
            <At key={ws.id} x={2} y={lane[i]} className="cc-wire" style={wsColor(ws.id)}>
              {e ? (
                <>
                  {' '}
                  <span className={e.day === 0 ? 'nx' : 'num'}>{evWhen(e)}</span> <span className="wc">{e.title}</span>{' '}
                </>
              ) : (
                <span className="com"> // no events this week </span>
              )}
            </At>
          )
        })}
        {v.workspaces.map((ws, i) => (
          <Box key={ws.id} ctx={ctx} i={i} {...place[i]} />
        ))}
        <section aria-label="Log">
          <At x={COLX[2] + 2} y={y2} className="ttl plain">
            <h2> log </h2>
          </At>
          <div className="cc-at cc-log" style={{ '--x': COLX[2] + 2, '--y': y2 + 1, '--w': 37, '--h': h2 - 2 } as CSSProperties}>
            {ctx.d.state.log.map((l, i) => (
              <div key={`${ctx.d.state.log.length - i}${l.what}`}>
                <span className="com">{l.time.padStart(8)}</span> <span className="k">{l.verb.toLowerCase()}</span> {l.what}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

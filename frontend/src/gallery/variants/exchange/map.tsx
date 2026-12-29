// Terminal: the Map. The day stands at the left: the time, the sun over water (8 AM at the top, 10 PM at the water), the
// schedule, what is playing and three numbers. The workspaces have the rest, and a line runs from each one's next event
// to its box. A window dragged onto another box is filed there.

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { wholeDays } from '../../demo'
import { track } from '../../kit/drag'
import { wholeWord } from '../../kit/dues'
import type { Win, Ws } from '../../kit/hub'
import { aboutOpen } from '../../kit/memory'
import { Clock } from './Clock'
import { wait } from './ctx'
import { sun } from './dots'
import { evWhen, hourTick, hours, inOrder, liveMem, nextLines, span, wsColor } from './helpers'
import { SystemBar } from './panels'
import { Cmd, Meter, Panel, Pic, Playing, TodoRow, type Ctx } from './parts'

/** Rows a box shows before it says how many more there are. */
const WINDOWS = 5
const TODOS = 3

/** A window as a line: a filled square is open, an empty one hidden or closed. */
export function WinLine({ ctx, w, ws, n, memory, grab, dragged }: { ctx: Ctx; w: Win; ws: string; n: number; memory?: boolean; grab?: (e: RPointerEvent) => void; dragged?: () => boolean }) {
  const word = { open: 'open', asleep: 'hidden', closed: 'closed' }[w.status]
  return (
    <button
      type="button"
      className="ex-win"
      data-off={w.status !== 'open' || undefined}
      data-memory={memory || undefined}
      data-win={w.key}
      title={`${w.title}, ${w.app}: ${word}${w.locked ? ', locked' : ''}`}
      aria-label={`${w.app}, ${w.title}, ${word}. ${w.status === 'open' ? 'Go to it' : w.status === 'closed' ? 'Reopen it' : 'Show it'}`}
      onPointerDown={grab}
      onClick={() => !dragged?.() && ctx.run(`win ${ctx.tag(ws)} ${n}`)}
    >
      <i aria-hidden />
      <b>{w.title}</b>
      <span>
        {w.app}
        {w.locked && ', locked'}
      </span>
      {memory && (
        <>
          <Meter share={w.status === 'open' ? w.memGb / 0.7 : 0} color="c" />
          <span className="gb">{w.status === 'open' ? `${w.estimated ? '≈' : ''}${w.memGb.toFixed(1)} GB` : word}</span>
        </>
      )}
    </button>
  )
}

type Grab = (e: RPointerEvent, ws: Ws, w: Win, n: number) => void

function Box({ ctx, ws, drop, grab, dragged, style }: { ctx: Ctx; ws: Ws; drop: boolean; grab: Grab; dragged: () => boolean; style: CSSProperties }) {
  const t = ctx.tag(ws.id)
  const mem = liveMem(ws.windows)
  const open = ws.windows.filter((w) => w.status === 'open').length
  const todos = inOrder(ctx.todos.filter((q) => q.ws === ws.id), ctx.hub.v.now.day)
  const left = todos.filter((q) => !q.done).length
  const rows = ws.windows.length > WINDOWS ? WINDOWS - 1 : WINDOWS
  const details = () => {
    ctx.hub.select(ws.id)
    ctx.d.go('workspaces')
  }
  const awake = ws.word === 'Live' || ws.word === 'Mixed'
  return (
    <section className="ex-box" data-ws={ws.id} data-drop={drop || undefined} aria-label={ws.name} style={{ ...wsColor(ws.id), ...style }}>
      <header>
        <button type="button" className="name" title={`ws ${t}`} aria-label={`Details of ${ws.name}`} onClick={details}>
          {ws.name}
        </button>
        <span className="ex-bs">
          {ws.word !== 'Live' && ws.windows.length > 0 && <Cmd ctx={ctx} cmd={`wake ${t}`} text="Show all" label={`Show all windows of ${ws.name}`} main />}
          {awake && <Cmd ctx={ctx} cmd={`sleep ${t}`} text="Hide all" label={`Hide all windows of ${ws.name}`} />}
        </span>
      </header>
      {ws.windows.length ? (
        <span className="ex-line">
          <span className="dim">
            {open} of {ws.windows.length} open
          </span>
          <Meter share={mem / ctx.hub.v.memBudgetGb} color="c" /> {aboutOpen(ws.windows)}
          {mem.toFixed(1)} GB
        </span>
      ) : (
        <p className="dim">No windows here</p>
      )}
      <div className="wins">
        {ws.windows.slice(0, rows).map((w, i) => (
          <WinLine key={w.key} ctx={ctx} w={w} ws={ws.id} n={i + 1} dragged={dragged} grab={(e) => grab(e, ws, w, i + 1)} />
        ))}
        {ws.windows.length > rows && (
          <button type="button" className="ex-lk" title={`box ${t}`} onClick={() => ctx.run(`box ${t}`)}>
            {ws.windows.length - rows} more windows
          </button>
        )}
      </div>
      {todos.length > 0 && (
        <ul className="todos">
          {todos.slice(0, TODOS).map((q) => (
            <TodoRow key={q.id} ctx={ctx} t={q} brief />
          ))}
          {left > TODOS && (
            <li>
              <button type="button" className="ex-lk" onClick={details}>
                {left - TODOS} more to do
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  )
}

/** Three in a row, and a last row that fills its width. In sixths of it. */
const spanOf = (i: number, n: number) => (i < n - (n % 3) || n % 3 === 0 ? 2 : 6 / (n % 3))

type Wire = { id: string; d: string; at: [number, number][] }
type Drag = { label: string; x: number; y: number; over: string | null }

export function MapPage({ ctx }: { ctx: Ctx }) {
  const { hub, c } = ctx
  const { v, events, workspaces } = hub
  const { hour, day } = v.now
  const root = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const moved = useRef(false)

  const today = events.filter((e) => e.day === day && e.kind === 'event').sort((a, b) => a.start - b.start)
  // Drawn anew when the minute or an event changes, not each time the page is.
  const seen = JSON.stringify(today.map((e) => ({ start: e.start, end: e.end })))
  const draw = useMemo(() => sun(JSON.parse(seen) as { start: number; end: number }[], hour), [seen, hour])
  const lines = nextLines(events, workspaces, hour, day)

  const [wires, setWires] = useState<Wire[]>([])
  const measure = useCallback(() => {
    const m = root.current
    const left = m?.querySelector('.ex-day')
    if (!m || !left || !m.offsetWidth) return
    const z = m.getBoundingClientRect()
    // The page can be zoomed: a rect is in screen pixels, the picture in the page's own.
    const k = z.width / m.offsetWidth
    const at = (e: Element) => {
      const b = e.getBoundingClientRect()
      return { l: (b.left - z.left) / k, r: (b.right - z.left) / k, t: (b.top - z.top) / k, b: (b.bottom - z.top) / k }
    }
    const from = Math.round(at(left).r) + 6
    const next = [...m.querySelectorAll<HTMLElement>('[data-wire]')].flatMap((p, i): Wire[] => {
      const a = at(p)
      // Stacked on a small window there is nothing to join.
      if (a.l < from) return []
      const id = p.dataset.wire ?? ''
      const y = Math.round((a.t + a.b) / 2) + 0.5
      const box = id && m.querySelector(`.ex-box[data-ws="${CSS.escape(id)}"]`)
      if (!box) return [{ id, d: `M${from} ${y}H${a.l}`, at: [[from, y]] }]
      const to = at(box)
      const up = to.b < y
      const x = Math.round(Math.min(to.r - 12, Math.max(a.r + 20, to.l + (to.r - to.l) * 0.66 + i * 10))) + 0.5
      const end = up ? to.b : to.t
      return [{ id, d: `M${from} ${y}H${a.l}M${a.r} ${y}H${x}V${end}`, at: [[from, y], [x, end]] }]
    })
    setWires((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next))
  }, [])
  useLayoutEffect(measure)
  useLayoutEffect(() => {
    const m = root.current
    if (!m || typeof ResizeObserver === 'undefined') return
    const o = new ResizeObserver(measure)
    o.observe(m)
    for (const e of m.querySelectorAll('.ex-box')) o.observe(e)
    void document.fonts?.ready.then(measure)
    return () => o.disconnect()
  }, [measure, workspaces.length])

  const dragged = () => {
    const was = moved.current
    moved.current = false
    return was
  }
  /** Follows a press: moves nothing until it has gone 5 px, so a click stays a click. */
  const grab: Grab = (e, from, w, n) => {
    const m = root.current
    if (e.button !== 0 || !m) return
    const { clientX: x0, clientY: y0 } = e
    const over = (p: PointerEvent) => document.elementFromPoint(p.clientX, p.clientY)?.closest<HTMLElement>('.ex-box')?.dataset.ws ?? null
    moved.current = false
    track(
      (p) => {
        if (!moved.current && Math.hypot(p.clientX - x0, p.clientY - y0) < 5) return
        moved.current = true
        const r = m.getBoundingClientRect()
        const k = r.width / m.offsetWidth
        setDrag({ label: w.title, x: (p.clientX - r.left) / k, y: (p.clientY - r.top) / k, over: over(p) })
      },
      (p) => {
        setDrag(null)
        const to = moved.current ? over(p) : null
        if (to && to !== from.id) ctx.run(`move ${ctx.tag(from.id)} ${n} ${ctx.tag(to)}`)
      },
    )
  }

  const boxes = workspaces.map((ws, i) => <Box key={ws.id} ctx={ctx} ws={ws} drop={drag?.over === ws.id} grab={grab} dragged={dragged} style={{ '--span': spanOf(i, workspaces.length) } as CSSProperties} />)
  const loading = wait(ctx, 'week')
  const allDay = wholeDays(ctx.d.state.data).filter((e) => e.day === day)
  return (
    <div className="ex-map" ref={root}>
      <Panel name="Today" focal className="ex-day">
        <div className="ex-now">
          <Clock time={v.now.time} />
          <span className="dim">{v.now.dateLong}</span>
        </div>
        <Pic draw={draw} className="sun" font="11px 'B612 Mono'" />
        <h3>Schedule</h3>
        <ul className="ex-plan">
          {allDay.map((e, i) => (
            <li key={`${i}${e.title}`}>
              <span>{wholeWord(e)}</span>
              <b>{e.title}</b>
            </li>
          ))}
          {today.map((e) => (
            <li key={`${e.start}${e.title}`} data-past={e.end <= hour || undefined}>
              <span>{hourTick(e.start)}</span>
              <b title={e.title}>{e.title}</b>
            </li>
          ))}
          {!today.length && !allDay.length && <li className="dim">{loading ?? 'Nothing on the calendar'}</li>}
        </ul>
        {c.values.playing && (
          <>
            <h3>Now playing</h3>
            <Playing ctx={ctx} />
          </>
        )}
        {c.values.stats && (
          <dl className="ex-stats" aria-label="Stats">
            <div>
              <dt>free</dt>
              <dd>{wait(ctx, 'week') ?? span(v.freeTime.freeMin).replace(' min', '')}</dd>
            </div>
            <div>
              <dt>practice</dt>
              <dd>{wait(ctx, 'prep') ?? hours(v.prep.hours)}</dd>
            </div>
            <div>
              <dt>done</dt>
              <dd>{wait(ctx, 'todos') ?? `${ctx.todos.filter((t) => t.done).length} of ${ctx.todos.length}`}</dd>
            </div>
          </dl>
        )}
      </Panel>
      <div className="ex-area">
        {boxes.slice(0, 3)}
        <ul className="ex-lane" aria-label="What is next">
          {lines.map(({ e, ws }, i) => (
            <li key={i}>
              <span data-wire={ws ?? ''}>
                <i>{evWhen(e, day)}</i> {e.title}
              </span>
            </li>
          ))}
          {!lines.length && <li className="dim">{loading ?? 'Nothing else this week'}</li>}
        </ul>
        {boxes.slice(3)}
        {!workspaces.length && <p className="ex-panel dim none">{wait(ctx, 'workspaces') ?? 'No workspaces yet'}</p>}
      </div>
      <SystemBar ctx={ctx} />
      <svg className="ex-wires" aria-hidden>
        {wires.map((w, i) => (
          <g key={i} style={wsColor(w.id)}>
            <path d={w.d} />
            {w.at.map(([x, y]) => (
              <rect key={`${x} ${y}`} x={x - 2.5} y={y - 2.5} width={5} height={5} />
            ))}
          </g>
        ))}
      </svg>
      {drag && (
        <span className="ex-carry" style={{ left: drag.x + 12, top: drag.y + 10 }}>
          {drag.label}
        </span>
      )}
    </div>
  )
}

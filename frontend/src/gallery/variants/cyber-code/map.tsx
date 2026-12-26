// Cyber code: the Map. The Now panel on the left (Today's hub) and the workspace deck beside it, drawn on a character
// grid: a box per workspace, and a wire from each into Now that carries its next event. A window is a call; an asleep
// one is commented out. The panels at the lower right and under the deck close from their own heads.

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { appZoom, track } from '../../kit/drag'
import type { Win, Ws } from '../../kit/hub'
import { count } from '../../kit/rules'
import { aboutOpen } from '../../kit/memory'
import { Board } from './Board'
import { bar, clock12, evWhen, hourTick, isUrgent, liveMem, nextFor, span, sunRows, whenText, wsColor } from './helpers'
import { MapPanels } from './panels'
import { wait } from './ctx'
import { Cmd, Frame, KV, Tear, type Ctx } from './parts'
import { readPlaces, type Box as Place } from './settings'

const CW = 7.8
const COLS = 173
const ROWS = 32
const NOW_W = 40
/** Where a wire meets its box, from the box's left edge. */
const PORT = 36
/** Rows of the upper boxes, then the five lanes the wires run in, then the lower boxes. */
const UPPER = 10
const LOWER = 16
const HOME: Record<string, Place> = {
  research: { x: 44, y: 0 },
  academic: { x: 88, y: 0 },
  internships: { x: 132, y: 0 },
  realtorch: { x: 44, y: LOWER },
  prep: { x: 88, y: LOWER },
}
/** One lane each, ordered so no wire crosses another. */
const LANE: Record<string, number> = { research: 0, academic: 1, internships: 2, realtorch: 4, prep: 3 }
const FROM = 8
const TO = 22
const SHOWN = 5
/** Today's events listed in the Now panel; the rest are counted. */
const LISTED = 8

/** The day as a sun: a row per hour, solid once it has passed; an event's part of its row burns brighter. */
function Sun({ ctx }: { ctx: Ctx }) {
  const { now } = ctx.hub.v
  const events = ctx.hub.events.filter((e) => e.day === now.day)
  const rows = sunRows(TO - FROM, 24)
  const H = 14
  return (
    <svg className="cc-sun" viewBox={`0 0 236 ${rows.length * H}`} role="img" aria-label={`The day, 8 AM to 10 PM: ${events.map((e) => `${e.title} ${clock12(e.start)} to ${clock12(e.end)}`).join(', ')}`}>
      <defs>
        <linearGradient id="cc-sun" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={rows.length * H}>
          <stop offset="0" stopColor="var(--sunTop)" />
          <stop offset="0.8" stopColor="var(--sunLow)" />
        </linearGradient>
        <pattern id="cc-ahead" width="3.9" height="4" patternUnits="userSpaceOnUse">
          <rect width="1.5" height="1.5" fill="var(--sunTop)" />
        </pattern>
      </defs>
      {rows.map((cells, i) => {
        const h = FROM + i
        const w = cells * CW
        const x = 142 - w / 2
        // Below the middle the slats thin out, like the old HUD's sun.
        const th = i < 7 ? H - 1 : H - 2 - (i - 6) * 0.9
        const pw = Math.round(Math.max(0, Math.min(1, now.hour - h)) * cells) * CW
        const on = Math.floor(now.hour) === h
        return (
          <g key={h}>
            <text x="36" y={i * H + 11} textAnchor="end" data-now={on || undefined}>
              {hourTick(h).replace(' ', '').toLowerCase()}
            </text>
            <rect x={x} y={i * H} width={w} height={th} fill="url(#cc-ahead)" />
            <rect x={x} y={i * H} width={pw} height={th} fill="url(#cc-sun)" />
            {events
              .filter((e) => e.start < h + 1 && e.end > h)
              .map((e, k) => {
                const a = Math.max(0, e.start - h)
                return <rect key={k} x={x + a * w} y={i * H} width={(Math.min(1, e.end - h) - a) * w} height={th} fill="var(--sunOn)" />
              })}
            {on && <rect x={x + pw - 1.5} y={i * H - 1} width="3" height={th + 2} fill="var(--now)" />}
          </g>
        )
      })}
    </svg>
  )
}

function Now({ ctx, grab, dragged }: { ctx: Ctx; grab: (e: RPointerEvent) => void; dragged: () => boolean }) {
  const { v, events, mail, unread } = ctx.hub
  const today = events.filter((e) => e.day === v.now.day).sort((a, b) => a.start - b.start)
  // Over the limit, what has passed gives way first.
  const from = Math.max(0, Math.min(today.length - LISTED, today.findIndex((e) => e.end > v.now.hour)))
  const next = today.find((e) => e.start > v.now.hour)
  return (
    <Frame tag="NOW" label="Now" focal className="cc-now">
      <button type="button" className="cc-date" onPointerDown={grab} onClick={() => !dragged() && ctx.run('today')}>
        {v.now.dateLong}
      </button>
      <div className="cc-clock">{v.now.time}</div>
      <Sun ctx={ctx} />
      <ul className="cc-events" aria-label="Today's events">
        {today.slice(from, from + LISTED).map((e) => {
          const past = e.end <= v.now.hour
          return (
            <li key={`${e.start}${e.title}`} className={past ? 'com' : ''}>
              {past && '// '}
              {hourTick(e.start)} {e === next ? <b className="nx">{e.title}</b> : e.title}
            </li>
          )
        })}
        {today.length > LISTED && <li className="com">+{today.length - LISTED} more</li>}
      </ul>
      <div className="cc-buf">
        {next ? <KV k="next in">{span(Math.round((next.start - v.now.hour) * 60))}</KV> : <div className="com">{wait(ctx, 'week') ?? '// nothing else today'}</div>}
        <KV k="to dos left">{wait(ctx, 'todos') ?? ctx.todos.filter((t) => !t.done).length}</KV>
        <KV k="events left">{wait(ctx, 'week') ?? today.filter((e) => e.end > v.now.hour).length}</KV>
        <KV k="unread">{wait(ctx, 'mail') ?? mail.filter((m) => unread(m.id)).length}</KV>
        {!ctx.hub.workspaces.length && <div className="com">{wait(ctx, 'workspaces') ?? '// no workspaces'}</div>}
        <div className="cc-cmds">
          <Cmd ctx={ctx} cmd="today" />
          <Cmd ctx={ctx} cmd="inbox" />
        </div>
      </div>
    </Frame>
  )
}

/** A window as a line of code: open is a call, asleep is commented out, closed says so. */
export function WinLine({ ctx, w, ws, n, grab, dragged }: { ctx: Ctx; w: Win; ws: string; n: number; grab?: (e: RPointerEvent) => void; dragged?: () => boolean }) {
  const word = { open: 'open', asleep: 'hidden', closed: 'closed' }[w.status]
  return (
    <button
      type="button"
      className="cc-line cc-win"
      data-off={w.status !== 'open' || undefined}
      data-win={w.key}
      title={`${w.title}, ${w.app}: ${word}${w.locked ? ', locked' : ''}`}
      aria-label={`${w.app}, ${w.title}, ${word}. ${w.status === 'open' ? 'Go to it' : w.status === 'closed' ? 'Reopen it' : 'Wake it'}`}
      onPointerDown={grab}
      onClick={() => !dragged?.() && ctx.run(`win ${ctx.tag(ws)} ${n}`)}
    >
      <span className="gut">{n} </span>
      {w.status !== 'open' && '// '}
      {w.status === 'closed' && 'closed '}
      <span className="fn">{w.app.toLowerCase().replace(/\s+/g, '')}</span>
      <span className="p">(</span>
      <span className="str">"{w.title}"</span>
      <span className="p">)</span>
      {w.locked && <span className="com"> locked</span>}
    </button>
  )
}

function Deck({ ctx, ws, at, h, drop, grab, dragged, drag }: { ctx: Ctx; ws: Ws; at: Place; h: number; drop: boolean; grab: (e: RPointerEvent) => void; dragged: () => boolean; drag: (e: RPointerEvent, w: Win, label: string) => void }) {
  const t = ctx.tag(ws.id)
  const mem = liveMem(ws.windows)
  const [on, off] = bar(mem / ctx.hub.v.memBudgetGb, 12)
  const mine = ctx.todos.filter((q) => q.ws === ws.id).sort((a, b) => Number(a.done) - Number(b.done))
  const open = mine.filter((q) => !q.done).length
  const closed = ws.windows.filter((w) => w.status === 'closed').length
  // Two to dos and the actions need their rows too: a full box gives up a window row for them.
  const room = mine.length > 1 ? SHOWN - 1 : SHOWN
  const rows = ws.windows.length > room ? room - 1 : room
  const more = open - mine.slice(0, 2).filter((q) => !q.done).length
  return (
    <section className="cc-ws" data-solid data-ws={ws.id} data-sel={ctx.hub.ws?.id === ws.id || undefined} data-drop={drop || undefined} aria-label={ws.name} style={{ ...wsColor(ws.id), '--x': at.x, '--y': at.y, '--h': h } as CSSProperties}>
      <header onPointerDown={grab}>
        <button type="button" onClick={() => !dragged() && ctx.run(`box ${t}`)} aria-label={`${ws.name}, search inside it`}>
          {ws.name.toLowerCase()}
        </button>
        <span>
          {ws.windows.length} win{closed > 0 && `, ${closed} closed`}, {open} to do
        </span>
      </header>
      <span className="cc-boxtag" aria-hidden>
        {t}
      </span>
      <div className="in">
        <span className="k">mem </span>
        <span className={mem ? '' : 'off'}>{on}</span>
        <span className="off">{off}</span>
        <Tear value={mem}> {aboutOpen(ws.windows)}{mem.toFixed(1)} GB</Tear>
      </div>
      <div className="in">
        {ws.windows.slice(0, rows).map((w, k) => (
          <WinLine key={w.key} ctx={ctx} w={w} ws={ws.id} n={k + 1} dragged={dragged} grab={(e) => drag(e, w, w.title)} />
        ))}
        {ws.windows.length > rows && <Cmd ctx={ctx} cmd={`box ${t}`} text={`+${ws.windows.length - rows} more`} />}
      </div>
      <div className="low">
        {mine.slice(0, 2).map((q) => (
          <button key={q.id} type="button" className="cc-line cc-td" role="checkbox" aria-checked={q.done} aria-label={`${q.text}, ${q.when}`} onClick={() => ctx.run(`done ${q.n}`)}>
            <span className="osd">{q.done ? '[x]' : '[ ]'} </span>
            <span className={q.done ? 'dn' : ''}>{q.text}</span>
            <span className={`when ${isUrgent(q) ? 'hot' : 'com'}`}>{whenText(q.when)}</span>
          </button>
        ))}
        <div className="cc-cmds">
          {ws.word !== 'Live' && ws.windows.length > 0 && <Cmd ctx={ctx} cmd={`wake ${t}`} text="wake" label={`Wake ${ws.name}`} />}
          {(ws.word === 'Live' || ws.word === 'Mixed') && <Cmd ctx={ctx} cmd={`sleep ${t}`} text="sleep" label={`Sleep ${ws.name}`} />}
          <Cmd ctx={ctx} cmd={`ws ${t}`} text="open" label={`Select ${ws.name}`} />
          {more > 0 && <Cmd ctx={ctx} cmd="todos" text={`+${more}`} label={`${count(more, 'more to do')}`} />}
        </div>
      </div>
    </section>
  )
}

type Drag = { id: string; dx: number; dy: number } | { win: Win; label: string; x: number; y: number; over: string | null }

export function MapPage({ ctx }: { ctx: Ctx }) {
  const { hub, c, ui, setUi } = ctx
  const [drag, setDrag] = useState<Drag | null>(null)
  const moved = useRef(false)
  const own = readPlaces(c.values.places)
  const extra = hub.workspaces.filter((w) => !HOME[w.id])
  const tall = (ws: Ws) => Math.max(HOME[ws.id]?.y === 0 ? UPPER : HOME[ws.id] ? UPPER - 1 : 5, 3 + Math.min(SHOWN, ws.windows.length) + Math.min(2, ws.todos.length))
  // A workspace made here starts in a row over the deck, rows of three stacked upward by their tallest; `new` fits the canvas so it shows.
  const rowTop = (row: number) => -Array.from({ length: row + 1 }, (_, r) => Math.max(...extra.slice(r * 3, r * 3 + 3).map(tall)) + 1).reduce((a, b) => a + b, 0)
  const placeOf = (id: string): Place => {
    const i = extra.findIndex((w) => w.id === id)
    return own[id] ?? HOME[id] ?? (id === 'now' || i < 0 ? { x: 0, y: 0 } : { x: 44 + 44 * (i % 3), y: rowTop(Math.floor(i / 3)) })
  }
  // Live, those rows are there from the start: the canvas fits them.
  const { board } = ctx
  const above = ctx.d.live ? extra.length : 0
  useEffect(() => {
    if (above) board.get()?.fit()
  }, [above, board])
  const live = (id: string): Place => {
    const p = placeOf(id)
    return drag && 'id' in drag && drag.id === id ? { x: p.x + drag.dx, y: p.y + drag.dy } : p
  }
  const dragged = () => {
    const was = moved.current
    moved.current = false
    return was
  }

  /** Follows a press: moves nothing until it has gone 5 px, so a click stays a click. */
  const follow = (e: RPointerEvent, step: (dx: number, dy: number, m: PointerEvent) => void, end: (dx: number, dy: number, m: PointerEvent) => void) => {
    if (e.button !== 0) return
    const { clientX: x0, clientY: y0 } = e
    const k = ui.mapView.z * appZoom(e.currentTarget)
    moved.current = false
    track(
      (m) => {
        if (!moved.current && Math.hypot(m.clientX - x0, m.clientY - y0) < 5) return
        moved.current = true
        step((m.clientX - x0) / k, (m.clientY - y0) / k, m)
      },
      (m) => {
        setDrag(null)
        if (moved.current) end((m.clientX - x0) / k, (m.clientY - y0) / k, m)
      },
    )
  }
  const grab = (id: string) => (e: RPointerEvent) => {
    const lh = parseFloat(getComputedStyle(e.currentTarget.closest('.cc-world') ?? document.body).lineHeight) || 22
    const p = placeOf(id)
    follow(
      e,
      (dx, dy) => setDrag({ id, dx: dx / CW, dy: dy / lh }),
      (dx, dy) => c.set('places', JSON.stringify({ ...own, [id]: { x: Math.round(p.x + dx / CW), y: Math.round(p.y + dy / lh) } })),
    )
  }
  const overAt = (m: PointerEvent) => document.elementFromPoint(m.clientX, m.clientY)?.closest<HTMLElement>('[data-ws]')?.dataset.ws ?? null
  const dragWin = (from: Ws, n: number) => (e: RPointerEvent, win: Win, label: string) => {
    e.stopPropagation()
    const root = e.currentTarget.closest('.cc-board')
    const r = root?.getBoundingClientRect()
    const k = appZoom(root ?? null)
    follow(
      e,
      (_x, _y, m) => setDrag({ win, label, x: (m.clientX - (r?.left ?? 0)) / k, y: (m.clientY - (r?.top ?? 0)) / k, over: overAt(m) }),
      (_x, _y, m) => {
        const to = overAt(m)
        if (to && to !== from.id) ctx.run(`move ${ctx.tag(from.id)} ${n} ${ctx.tag(to)}`)
      },
    )
  }

  const now = live('now')
  const boxes = hub.workspaces.map((ws, i) => {
    const at = live(ws.id)
    const h = tall(ws)
    const e = nextFor(hub.events, ws.id, hub.v.now.hour, hub.v.now.day)
    const lane = now.y + UPPER + (LANE[ws.id] ?? 5 + i)
    return { ws, at, h, e, lane }
  })
  return (
    <Board
      ctx={ctx}
      view={ui.mapView}
      onView={(mapView) => setUi({ mapView })}
      label="Map"
      className="cc-map"
      style={{ '--cols': COLS, '--rows': ROWS } as CSSProperties}
      over={
        drag && 'win' in drag ? (
          <span className="cc-carry" style={{ left: drag.x + 12, top: drag.y + 10 }}>
            {drag.label}
          </span>
        ) : undefined
      }
    >
      <svg viewBox={`0 0 ${COLS} ${ROWS}`} preserveAspectRatio="none" aria-hidden>
        {boxes.map(({ ws, at, h, lane, e }) => {
          if (!e && (!HOME[ws.id] || ctx.d.live)) return null
          const px = at.x + PORT
          const y = lane + 0.5
          const end = at.y + h - 0.5 <= y ? at.y + h - 0.5 : at.y + 0.5
          return <path key={ws.id} style={wsColor(ws.id)} data-sel={hub.ws?.id === ws.id || undefined} d={`M${now.x + NOW_W} ${y}H${px}V${end}`} />
        })}
      </svg>
      <MapPanels ctx={ctx} />
      <div className="hub" data-solid style={{ '--x': now.x, '--y': now.y } as CSSProperties}>
        <Now ctx={ctx} grab={grab('now')} dragged={dragged} />
      </div>
      {boxes.map(({ ws, lane, e }) =>
        e || (HOME[ws.id] && !ctx.d.live) ? (
          <div key={ws.id} className="cc-wire" data-lane={ws.id} style={{ '--x': now.x + NOW_W + 1.5, '--y': lane } as CSSProperties}>
            {e ? (
              <>
                <span className={e.day === hub.v.now.day ? 'nx' : 'com'}>{evWhen(e, hub.v.now.day)}</span> {e.title}
              </>
            ) : (
              <span className="com">// no events this week</span>
            )}
          </div>
        ) : null,
      )}
      {boxes.map(({ ws, at, h }) => (
        <Deck
          key={ws.id}
          ctx={ctx}
          ws={ws}
          at={at}
          h={h}
          drop={!!drag && 'win' in drag && drag.over === ws.id}
          grab={grab(ws.id)}
          dragged={dragged}
          drag={(e, w, label) => dragWin(ws, ws.windows.indexOf(w) + 1)(e, w, label)}
        />
      ))}
    </Board>
  )
}

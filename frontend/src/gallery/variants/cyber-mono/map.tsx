// Cyber mono, Map: Today on the left is the source; one trunk line leaves it and a right-angle wire drops to each
// workspace. A wire is as thick as the workspace has windows open, dashed when all sleep, lit for the selected one.

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import type { Demo } from '../../useDemo'
import { DAY_FROM, DAY_TO, along, clock12, dayBefore, layout, liveMem, moved, readPlaces, wire, type Rect } from './helpers'
import { Due, Frame, Head, Meter, Spine } from './parts'
import { Sun } from './sun'
import { Tear } from './tear'

const SNAP = 10
const MAX_TODOS = 2
type Ws = Demo['view']['workspaces'][number]

const openTodos = (ws: Ws) => ws.todos.filter((t) => !t.done)
/** Rows a box draws: subtitle, memory, windows, then its to dos (or one line saying there are none). */
function lineCount(ws: Ws): number {
  const n = openTodos(ws).length
  return 2 + ws.windows.length + Math.max(1, Math.min(n, MAX_TODOS)) + (n > MAX_TODOS ? 1 : 0)
}

function Hub({ d, ink }: { d: Demo; ink: string }) {
  const now = d.view.now
  const events = d.view.week.events.filter((e) => e.day === 0).sort((a, b) => a.start - b.start)
  const next = events.find((e) => e.start > now.hour)
  const dc = d.view.doneCount
  return (
    <Frame label="Today" spine={`${dc.done} of ${dc.total} to dos done`} share={dc.done / dc.total} focal className="cm-hub">
      <Sun gone={along(now.hour, DAY_FROM, DAY_TO)} ink={ink} />
      <div className="cm-hub-in">
        <h1 className="cm-hub-date">
          <span>{now.weekday}</span>
          <span>{now.dateLong.replace(`${now.weekday}, `, '')}</span>
        </h1>
        <ul className="cm-hub-events" aria-label="Today's events">
          {events.map((e) => (
            <li key={`${e.start}${e.title}`} data-past={e.end <= now.hour || undefined} data-next={e === next || undefined}>
              <span className="cm-px">{clock12(e.start)}</span>
              <span>{e.title}</span>
            </li>
          ))}
        </ul>
        <p className="cm-hub-free">{d.view.freeTime.text}</p>
        <button type="button" className="cm-btn cm-btn-solid" onClick={() => d.go('today')}>
          Open Today
        </button>
      </div>
    </Frame>
  )
}

function Tokens({ d, rect }: { d: Demo; rect: Rect }) {
  const days = d.view.tokens14d
  const max = Math.max(...days)
  const [pick, setPick] = useState(days.indexOf(max))
  const name = (i: number) => (i === days.length - 1 ? 'Today' : dayBefore(d.view.now.iso, days.length - 1 - i))
  return (
    <section className="cm-tokens" aria-label="Tokens per day" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}>
      <Head n="06" title="Tokens">
        14 days
      </Head>
      <p className="cm-tokens-pick">
        <span className="cm-px cm-big">{days[pick]}K</span> {name(pick)}
        {days[pick] === max && ', the highest'}
      </p>
      <div className="cm-cols">
        {days.map((k, i) => (
          <button key={i} type="button" aria-pressed={i === pick} aria-label={`${name(i)}: ${k}K tokens`} onClick={() => setPick(i)}>
            <i style={{ height: `${(k / max) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className="cm-cols-x">
        <span>{name(0)}</span>
        <span>Today</span>
      </div>
    </section>
  )
}

type Drag = { id: string; px: number; py: number; from: [number, number]; at: [number, number]; live: boolean }

function Box({ d, ws, i, rect, dragging, onDown, onMove, onUp, onKey }: {
  d: Demo
  ws: Ws
  i: number
  rect: Rect
  dragging: boolean
  onDown: (e: PointerEvent<HTMLButtonElement>) => void
  onMove: (e: PointerEvent<HTMLButtonElement>) => void
  onUp: () => void
  onKey: (e: KeyboardEvent) => void
}) {
  const on = d.state.wsIndex === i
  const mem = liveMem(ws.windows)
  const todos = openTodos(ws)
  return (
    <section
      className="cm-frame cm-box"
      aria-label={ws.name}
      data-focal={on || undefined}
      data-state={ws.state}
      data-drag={dragging || undefined}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
    >
      <Spine text={`${ws.live} of ${ws.windows.length} open`} share={ws.live / ws.windows.length} />
      <div className="cm-body">
        <button
          type="button"
          className="cm-box-head"
          aria-pressed={on}
          aria-label={`${ws.name}, ${ws.state}. Arrow keys move the box`}
          onClick={() => d.selectWorkspace(i)}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey}
        >
          <span>
            <span className="cm-box-n" aria-hidden>
              0{i + 1}
            </span>
            {ws.name}
          </span>
          <span className="cm-box-state">{ws.state}</span>
        </button>
        <div className="cm-box-in">
          <div className="cm-line cm-soft">{ws.sub}</div>
          <div className="cm-line cm-box-mem">
            <Meter share={mem / d.view.memBudgetGb} />
            <span>
              <Tear value={mem} className="cm-px">{mem.toFixed(1)}</Tear> GB
            </span>
          </div>
          {ws.windows.map((w) => (
            <button
              key={w.index}
              type="button"
              className="cm-line cm-win"
              data-mode={w.mode}
              aria-label={`${w.app}, ${w.title}: ${w.mode === 'live' ? 'open, click to sleep' : 'asleep, click to wake'}`}
              onClick={() => d.flipWindow(ws.id, w.index)}
            >
              <i aria-hidden />
              <span className="cm-clip">{w.title}</span>
              <span className="cm-soft">{w.app}</span>
              <span className="cm-win-mode">{w.mode === 'live' ? 'Open' : 'Asleep'}</span>
            </button>
          ))}
          <div className="cm-box-todos">
            {todos.slice(0, MAX_TODOS).map((t) => (
              <div key={t.id} className="cm-line cm-box-todo">
                <span className="cm-clip" title={t.text}>{t.text}</span>
                <Due when={t.when} urgent={t.urgent} />
              </div>
            ))}
            {todos.length > MAX_TODOS && <div className="cm-line cm-soft">{todos.length - MAX_TODOS} more to do</div>}
            {todos.length === 0 && <div className="cm-line cm-soft">Nothing to do</div>}
          </div>
        </div>
      </div>
    </section>
  )
}

export function MapPage({ d, ink, places, setPlaces }: { d: Demo; ink: string; places: string; setPlaces: (text: string) => void }) {
  const field = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 1020, h: 720 })
  const [drag, setDrag] = useState<Drag | null>(null)
  const skipClick = useRef(false)

  useEffect(() => {
    const el = field.current
    if (!el) return
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const all = d.view.workspaces
  const saved = readPlaces(places)
  const { trunk, rowH, rects } = layout(size.w, size.h, [...all.map(lineCount), 8])
  const boxes = all.map((ws, i) => {
    const by = drag?.id === ws.id && drag.live ? drag.at : saved[ws.id]
    const r = moved(rects[i], by, size.w, size.h)
    return { ws, i, r, w: wire(r, trunk) }
  })
  // The selected wire is drawn last, over the shared trunk; sleeping ones first.
  const order = [...boxes].sort((a, b) => Number(a.i === d.state.wsIndex) - Number(b.i === d.state.wsIndex) || a.ws.live - b.ws.live)

  /** Saves the box where it is drawn, so an offset never runs past the board's edge. */
  const place = (id: string, by: [number, number]) => {
    const i = all.findIndex((w) => w.id === id)
    const r = moved(rects[i], by, size.w, size.h)
    const at: [number, number] = [r.x - rects[i].x, r.y - rects[i].y]
    const next = { ...saved, [id]: at }
    if (!at[0] && !at[1]) delete next[id]
    setPlaces(Object.keys(next).length ? JSON.stringify(next) : '')
  }
  const snap = (n: number) => Math.round(n / SNAP) * SNAP

  return (
    <div className="cm-map">
      <Hub d={d} ink={ink} />
      <div
        ref={field}
        className="cm-field"
        style={{ '--rh': `${rowH}px` } as CSSProperties}
        onClickCapture={(e) => {
          // The click that ends a drag only drops the box.
          if (!skipClick.current) return
          skipClick.current = false
          e.stopPropagation()
        }}
      >
        <svg className="cm-wires" width={size.w} height={size.h} aria-hidden>
          {order.map(({ ws, i, w }) => (
            <g key={ws.id} data-on={i === d.state.wsIndex || undefined} data-asleep={ws.live === 0 || undefined}>
              <path d={w.d} strokeWidth={ws.live === 0 ? 1.5 : 1 + ws.live * 1.5} />
              <rect x={w.x - 5} y={w.y - 5} width={10} height={10} />
            </g>
          ))}
          <rect className="cm-port" x={0} y={trunk - 9} width={8} height={18} />
        </svg>
        <Tokens d={d} rect={rects[all.length]} />
        {boxes.map(({ ws, i, r }) => (
          <Box
            key={ws.id}
            d={d}
            ws={ws}
            i={i}
            rect={r}
            dragging={drag?.id === ws.id && drag.live}
            onDown={(e) => {
              if (e.button !== 0) return
              skipClick.current = false
              e.currentTarget.setPointerCapture(e.pointerId)
              const from = saved[ws.id] ?? [0, 0]
              setDrag({ id: ws.id, px: e.clientX, py: e.clientY, from, at: from, live: false })
            }}
            onMove={(e) => {
              if (!drag || drag.id !== ws.id) return
              const dx = e.clientX - drag.px
              const dy = e.clientY - drag.py
              if (!drag.live && Math.hypot(dx, dy) < 5) return
              setDrag({ ...drag, live: true, at: [snap(drag.from[0] + dx), snap(drag.from[1] + dy)] })
            }}
            onUp={() => {
              if (drag?.live) {
                skipClick.current = true
                place(ws.id, drag.at)
              }
              setDrag(null)
            }}
            onKey={(e) => {
              const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
              if (!step || d.state.switcherOpen) return
              e.preventDefault()
              const at = saved[ws.id] ?? [0, 0]
              place(ws.id, [at[0] + step[0] * SNAP * 2, at[1] + step[1] * SNAP * 2])
            }}
          />
        ))}
      </div>
    </div>
  )
}

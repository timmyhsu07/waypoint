// Cyber mono, Map: Today on the left is the source; one trunk line leaves it and a right-angle wire drops to each
// workspace. A wire is as thick as the workspace has windows open, dashed when none is, lit for the selected one.
// Everything moves by its header, and a dropped box settles beside what is there, never over it.

import { Fragment, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { HOME, track, type View } from '../../kit/drag'
import type { Win, Ws } from '../../kit/hub'
import { loadOf } from '../../kit/hubLive'
import { STATUS_WORD } from '../../kit/rules'
import { useSmall } from '../../kit/useSmall'
import { aboutOpen, guessTitle } from '../../kit/memory'
import { Board } from './board'
import { useItemDrag, useSize } from './drag'
import { DAY_FROM, DAY_TO, along, clock12, liveMem, orWait } from './helpers'
import { fitView, layout, readPlaces, settle, settleAll, wire, type Rect } from './layout'
import { Log, Playing, Stats, Status, Tokens } from './panels'
import { Due, Frame, IconBtn, Meter, Pulse, Spine, type PageProps } from './parts'
import type { Custom } from './settings'
import { Sun } from './sun'
import { Tear } from './tear'

const SNAP = 10
const snap = (n: number) => Math.round(n / SNAP) * SNAP
const MAX_TODOS = 2
const MAX_WINS = 5
type RowDrag = { key: string; title: string; x: number; y: number }

const openTodos = (ws: Ws) => ws.todos.filter((t) => !t.done)
const isOpen = (w: Win) => w.status === 'open'
/** Rows a box draws: its line, memory, windows, then its to dos (or one line saying there are none). */
function lineCount(ws: Ws): number {
  const n = openTodos(ws).length
  const w = ws.windows.length
  return 2 + Math.max(1, Math.min(w, MAX_WINS)) + (w > MAX_WINS ? 1 : 0) + Math.max(1, Math.min(n, MAX_TODOS)) + (n > MAX_TODOS ? 1 : 0)
}
/** The workspace box under a pointer. */
const boxAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-box]')?.dataset.box

function Today({ d, hub, onDown, wasDrag, onKey }: PageProps & { onDown: (e: PointerEvent) => void; wasDrag: () => boolean; onKey: (e: KeyboardEvent) => void }) {
  const now = d.view.now
  const events = hub.events.filter((e) => e.day === now.day).sort((a, b) => a.start - b.start)
  const next = events.find((e) => e.start > now.hour)
  const done = hub.todos.filter((t) => t.done).length
  const counts: [number | string, string][] = [
    [loadOf(d, 'todos') === 'ready' ? hub.todos.length - done : '…', 'to do'],
    [loadOf(d, 'week') === 'ready' ? events.filter((e) => e.end > now.hour).length : '…', 'events to go'],
    [loadOf(d, 'mail') === 'ready' ? hub.mail.filter((m) => hub.unread(m.id)).length : '…', 'unread'],
  ]
  return (
    <Frame label="Today" spine={`${done} of ${hub.todos.length} to dos done`} share={done / hub.todos.length} focal className="cm-hub">
      <button type="button" className="cm-hub-head" aria-label="Open Today. Arrow keys move it" onPointerDown={onDown} onClick={() => !wasDrag() && d.go('today')} onKeyDown={onKey}>
        <Sun gone={along(now.hour, DAY_FROM, DAY_TO)} />
        <span className="cm-hub-date">
          <span>{now.weekday}</span>
          <span>{now.dateLong.replace(`${now.weekday}, `, '')}</span>
        </span>
      </button>
      <div className="cm-hub-in">
        <ul className="cm-hub-counts">
          {counts.map(([n, what]) => (
            <li key={what}>
              <span className="cm-px">{n}</span> {what}
            </li>
          ))}
        </ul>
        <ul className="cm-hub-events" aria-label="Today's events">
          {events.map((e) => (
            <li key={`${e.start}${e.title}`} data-past={e.end <= now.hour || undefined} data-next={e === next || undefined}>
              <span className="cm-px">{clock12(e.start)}</span>
              <span>{e.title}</span>
            </li>
          ))}
        </ul>
        <p className="cm-hub-free">{orWait(d, 'week', 'your day', d.view.freeTime.text)}</p>
        <button type="button" className="cm-btn cm-btn-solid" onClick={() => d.go('today')}>
          Open Today
        </button>
      </div>
    </Frame>
  )
}

function WinRow({ hub, w, onDrag }: { hub: PageProps['hub']; w: Win; onDrag: (d: RowDrag | null) => void }) {
  const dragged = useRef(false)
  return (
    <button
      type="button"
      className="cm-line cm-win"
      data-mode={w.status}
      aria-label={`${w.app}, ${w.title}: ${STATUS_WORD[w.status]}, ${w.status === 'closed' ? 'reopen it' : 'go to it'}`}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        const { clientX, clientY } = e
        dragged.current = false
        track(
          (m) => {
            if (!dragged.current && Math.hypot(m.clientX - clientX, m.clientY - clientY) < 6) return
            dragged.current = true
            onDrag({ key: w.key, title: w.title, x: m.clientX, y: m.clientY })
          },
          (m) => {
            if (!dragged.current) return
            onDrag(null)
            const to = boxAt(m.clientX, m.clientY)
            if (to) hub.fileWindow(w.key, to)
          },
        )
      }}
      onClick={() => !dragged.current && hub.openWindow(w)}
    >
      <i aria-hidden />
      <span className="cm-clip">{w.title}</span>
      <span className="cm-soft">{w.app}</span>
      <span className="cm-win-mode">{STATUS_WORD[w.status]}</span>
    </button>
  )
}

function Box({ hub, ws, i, rect, on, dragging, target, onDown, wasDrag, onGo, onOpen, onKey, onDrag }: {
  hub: PageProps['hub']
  ws: Ws
  i: number
  rect: Rect
  on: boolean
  dragging: boolean
  target: boolean
  onDown: (e: PointerEvent) => void
  wasDrag: () => boolean
  /** The name goes to the workspace; the magnifier searches inside it. */
  onGo: () => void
  onOpen: () => void
  onKey: (e: KeyboardEvent) => void
  onDrag: (d: RowDrag | null) => void
}) {
  const mem = liveMem(ws.windows)
  const todos = openTodos(ws)
  const open = ws.windows.filter(isOpen).length
  const closed = ws.windows.filter((w) => w.status === 'closed').length
  return (
    <section
      className="cm-frame cm-box"
      aria-label={ws.name}
      data-solid
      data-box={ws.id}
      data-ws={ws.id}
      data-focal={on || undefined}
      data-state={ws.word}
      data-drag={dragging || undefined}
      data-target={target || undefined}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
    >
      <Spine text={ws.windows.length ? `${open} of ${ws.windows.length} open` : 'No windows'} share={open / ws.windows.length} />
      <div className="cm-body">
        <button type="button" className="cm-box-head" aria-label={`${ws.name}, ${ws.word}. Open the workspace. Arrow keys move the box`} onClick={() => !wasDrag() && onGo()} onPointerDown={onDown} onKeyDown={onKey}>
          <span>
            <span className="cm-box-n" aria-hidden>
              0{i + 1}
            </span>
            {ws.name}
          </span>
          <span className="cm-box-state">{ws.word}</span>
        </button>
        <IconBtn icon="search" label={`Search in ${ws.name}`} onClick={onOpen} />
        <div className="cm-box-in">
          <div className="cm-line cm-soft">
            <span className="cm-clip cm-grow">{ws.sub}</span>
            <span className="cm-box-count">
              {closed > 0 && `${closed} closed, `}
              {todos.length} to do
            </span>
          </div>
          <div className="cm-line cm-box-mem">
            <Meter share={mem / hub.v.memBudgetGb} />
            <span title={guessTitle(aboutOpen(ws.windows))}>
              <Tear value={mem} className="cm-px">{aboutOpen(ws.windows)}{mem.toFixed(1)}</Tear> GB
            </span>
          </div>
          {ws.windows.slice(0, MAX_WINS).map((w) => (
            <WinRow key={w.key} hub={hub} w={w} onDrag={onDrag} />
          ))}
          {ws.windows.length > MAX_WINS && (
            <button type="button" className="cm-line cm-more" onClick={onOpen}>
              +{ws.windows.length - MAX_WINS} more
            </button>
          )}
          {ws.windows.length === 0 && <div className="cm-line cm-soft">No windows</div>}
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

export function MapPage({ d, hub, c, slot, onBox }: PageProps & { c: Custom; slot: HTMLElement | null; onBox: (id: string) => void }) {
  const field = useRef<HTMLDivElement>(null)
  const size = useSize(field, { w: 1340, h: 788 })
  const [own, setView] = useState<View | null>(null)
  const [row, setRow] = useState<RowDrag | null>(null)
  const all = hub.workspaces
  const on = c.values
  const low = on.stats || on.playing
  // In a small window (or a large app zoom) the board keeps its size and is shown whole, smaller.
  const L = layout(Math.max(1330, size.w), Math.max(660, size.h), all.map(lineCount), low)
  const fixed: Rect[] = [...(on.tokens || on.status || on.log ? [L.dock] : []), ...L.strips.filter((_, i) => (i === 0 ? on.stats : on.playing))]
  const items = [{ id: 'today', home: L.hub }, ...all.map((w, i) => ({ id: w.id, home: L.rects[i] }))]
  const saved = readPlaces(on.places)
  const settled = settleAll(items, saved, fixed)
  // The width narrow.css puts the boxes in one column at.
  const flow = useSmall('(max-width: 65rem)')
  const view = own ? (flow ? { ...HOME, z: own.z } : own) : flow ? HOME : fitView([...Object.values(settled), ...fixed, L.hub], size.w, size.h)

  /** Where a thing lands when moved by (dx, dy) from where it is. */
  const landing = (id: string, dx: number, dy: number): Rect => {
    const r = settled[id]
    const others = Object.entries(settled).filter(([k]) => k !== id).map(([, x]) => x)
    return settle({ ...r, x: snap(r.x + dx), y: snap(r.y + dy) }, [...fixed, ...others])
  }
  const place = (id: string, dx: number, dy: number) => {
    const to = landing(id, dx, dy)
    const home = items.find((x) => x.id === id)?.home
    if (!home) return
    const next = { ...saved, [id]: [to.x - home.x, to.y - home.y] as [number, number] }
    if (to.x === home.x && to.y === home.y) delete next[id]
    c.set('places', Object.keys(next).length ? JSON.stringify(next) : '')
    // Pushed to a spot out of sight, it is brought back into view with everything else.
    const x = to.x * view.z + view.x
    const y = to.y * view.z + view.y
    const pushed = Math.hypot(to.x - settled[id].x - dx, to.y - settled[id].y - dy) > SNAP * 2
    if (pushed && (x < 0 || y < 0 || x + to.w * view.z > size.w || y + to.h * view.z > size.h)) setView(null)
  }
  const { drag, down, wasDrag } = useItemDrag(view.z, (x) => place(x.id, x.dx, x.dy))
  // In one column a press only opens: boxes keep their rows, and a finger scrolls the page.
  const press = (id: string) => (flow ? () => {} : down(id))
  const at = (id: string): Rect => (drag?.id === id ? { ...settled[id], x: settled[id].x + drag.dx, y: settled[id].y + drag.dy } : settled[id])
  const onKey = (id: string) => (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!step || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    place(id, step[0] * SNAP * 2, step[1] * SNAP * 2)
  }

  const today = at('today')
  const port = { x: today.x + today.w, y: today.y + L.trunk }
  const wires = all.map((ws) => ({ ws, live: ws.windows.filter(isOpen).length, w: wire(at(ws.id), port) }))
  // The selected wire is drawn last, over the shared trunk; sleeping ones first.
  wires.sort((a, b) => Number(a.ws === hub.ws) - Number(b.ws === hub.ws) || a.live - b.live)
  const over = row ? boxAt(row.x, row.y) : undefined
  const ghost = drag && landing(drag.id, drag.dx, drag.dy)
  const num = (n: number) => String(all.length + n).padStart(2, '0')

  return (
    <div className="cm-map" style={{ '--rh': `${L.rowH}px` } as CSSProperties}>
      <Board label="Map of workspaces" view={view} onView={setView} box={field} size={size} slot={slot} flow={flow}>
        {all.length === 0 && (
          <p className="cm-soft" style={{ position: 'absolute', left: L.hub.w + 40, top: L.trunk - 40 }}>
            {orWait(d, 'workspaces', 'workspaces', 'No workspaces yet')}
          </p>
        )}
        <svg className="cm-wires" width={size.w} height={size.h} aria-hidden>
          {wires.map(({ ws, live, w }) => (
            <g key={ws.id} data-on={ws === hub.ws || undefined} data-asleep={live === 0 || undefined}>
              <path d={w.d} strokeWidth={live === 0 ? 1.5 : 1 + live * 1.5} />
              {live > 0 && <Pulse d={w.d} width={1 + live * 1.5} />}
              <rect x={w.x - 5} y={w.y - 5} width={10} height={10} />
            </g>
          ))}
          <rect className="cm-port" x={port.x} y={port.y - 9} width={8} height={18} />
          {ghost && <rect className="cm-ghost" x={ghost.x} y={ghost.y} width={ghost.w} height={ghost.h} rx={12} />}
        </svg>
        <div className="cm-dock" data-solid style={{ left: L.dock.x, top: L.dock.y, width: L.dock.w, height: fixed.includes(L.dock) ? L.dock.h : 0 }}>
          {on.tokens && <Tokens d={d} hub={hub} c={c} n={num(1)} />}
          {on.status && <Status d={d} hub={hub} c={c} n={num(4)} />}
          {on.log && <Log d={d} hub={hub} c={c} n={num(5)} />}
        </div>
        {L.strips.map((r, i) =>
          (i === 0 ? on.stats : on.playing) ? (
            <div key={i} className="cm-strip" data-solid style={{ left: r.x, top: r.y, width: r.w, height: r.h }}>
              {i === 0 ? <Stats d={d} hub={hub} c={c} n={num(2)} /> : <Playing d={d} hub={hub} c={c} n={num(3)} />}
            </div>
          ) : null,
        )}
        <div className="cm-hub-at" data-solid data-drag={drag?.id === 'today' || undefined} style={{ left: today.x, top: today.y, width: today.w, height: today.h }}>
          <Today d={d} hub={hub} onDown={press('today')} wasDrag={wasDrag} onKey={onKey('today')} />
        </div>
        {all.map((ws, i) => (
          <Fragment key={ws.id}>
          {flow && <i className="cm-flowline" data-ws={ws.id} data-on={ws === hub.ws || undefined} data-asleep={!ws.windows.some(isOpen) || undefined} style={{ '--w': `${1 + ws.windows.filter(isOpen).length * 1.5}px` } as CSSProperties} aria-hidden />}
          <Box
            hub={hub}
            ws={ws}
            i={i}
            rect={at(ws.id)}
            on={ws === hub.ws}
            dragging={drag?.id === ws.id}
            target={over === ws.id}
            onDown={press(ws.id)}
            wasDrag={wasDrag}
            onKey={onKey(ws.id)}
            onDrag={setRow}
            onGo={() => {
              hub.select(ws.id)
              d.go('workspaces')
            }}
            onOpen={() => {
              hub.select(ws.id)
              onBox(ws.id)
            }}
          />
          </Fragment>
        ))}
      </Board>
      {row && (
        <div className="cm-carry" style={{ left: row.x, top: row.y }}>
          {row.title}
        </div>
      )}
    </div>
  )
}

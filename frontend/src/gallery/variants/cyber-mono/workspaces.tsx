// Cyber mono, Workspaces: every workspace is a card in the rack, and the selected one is wired to its card opened out
// beside it. Cards move by their header and resize by their corner; they settle around the open card and each other.

import { useRef, useState, type PointerEvent } from 'react'
import { appZoom, track, type View } from '../../kit/drag'
import type { Ws } from '../../kit/hub'
import { STATUS_WORD, count } from '../../kit/rules'
import { aboutOpen, guessTitle } from '../../kit/memory'
import { Board } from './board'
import { Spare } from './fx'
import { useItemDrag, useSize } from './drag'
import { liveMem, orWait } from './helpers'
import { fitView, readCards, settle, type Rect } from './layout'
import { Frame, Meter, Pulse, Spine, type PageProps } from './parts'
import type { Custom } from './settings'
import { Sheet } from './sheet'

const SNAP = 5
const snap = (n: number) => Math.round(n / SNAP) * SNAP
const CARD_W = 290
const GAP = 12
const SHEET_X = CARD_W + 44
/** From this height a card lists its windows. */
const TALL = 176

function Card({ hub, ws, i, rect, on, dragging, onDown, wasDrag, onSize }: {
  hub: PageProps['hub']
  ws: Ws
  i: number
  rect: Rect
  on: boolean
  dragging: boolean
  onDown: (e: PointerEvent) => void
  wasDrag: () => boolean
  onSize: (e: PointerEvent) => void
}) {
  const open = ws.windows.filter((w) => w.status === 'open').length
  const todos = ws.todos.filter((t) => !t.done).length
  const mem = liveMem(ws.windows)
  const tall = rect.h >= TALL
  return (
    <section className="cm-frame cm-box cm-card" aria-label={ws.name} data-solid data-ws={ws.id} data-state={ws.word} data-focal={on || undefined} data-drag={dragging || undefined} style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}>
      <Spine text={ws.windows.length ? `${open} of ${ws.windows.length}` : 'None'} share={open / ws.windows.length} />
      <div className="cm-body" onClick={() => !wasDrag() && hub.select(ws.id)}>
        <button type="button" className="cm-box-head" aria-pressed={on} onPointerDown={onDown}>
          <span>
            <span className="cm-box-n" aria-hidden>
              0{i + 1}
            </span>
            {ws.name}
          </span>
          <span className="cm-box-state">{ws.word}</span>
        </button>
        <div className="cm-card-in">
          <p className="cm-card-counts">
            <span className="cm-px">{ws.windows.length}</span> windows <span className="cm-px">{todos}</span> to do <span className="cm-px">{ws.tabs.length}</span> tabs
          </p>
          <div className="cm-pair">
            <Meter share={mem / hub.v.memBudgetGb} />
            <span className="cm-px" title={guessTitle(aboutOpen(ws.windows))}>{aboutOpen(ws.windows)}{mem.toFixed(1)}</span> GB
          </div>
          {tall &&
            ws.windows.map((w) => (
              <button key={w.key} type="button" className="cm-line cm-win" data-mode={w.status} onClick={(e) => (e.stopPropagation(), hub.openWindow(w))}>
                <i aria-hidden />
                <span className="cm-clip">{w.title}</span>
                <span className="cm-win-mode">{STATUS_WORD[w.status]}</span>
              </button>
            ))}
        </div>
      </div>
      <span className="cm-corner" aria-hidden onPointerDown={onSize} />
    </section>
  )
}

export function WorkspacesPage({ d, hub, c, slot }: PageProps & { c: Custom; slot: HTMLElement | null }) {
  const { workspaces } = hub
  const ws = hub.ws as Ws | undefined
  const field = useRef<HTMLDivElement>(null)
  const size = useSize(field, { w: 1340, h: 788 })
  const [seen, setView] = useState<View | null>(null)
  const [adding, setAdding] = useState<string | null>(null)
  const [sizing, setSizing] = useState<{ id: string; w: number; h: number } | null>(null)

  const opened = useRef<HTMLDivElement>(null)
  const sheetH = useSize(opened, { w: 1006, h: 600 }).h
  const n = workspaces.length
  const h = Math.max(100, Math.min(150, Math.floor((size.h - GAP * (n - 1)) / n)))
  const sheet: Rect = { x: SHEET_X, y: 0, w: Math.max(1000, size.w - SHEET_X), h: sheetH }
  const own = readCards(c.values.cards)
  // Cards never moved keep their rack slot; moved ones settle around them and the open card.
  const rects: Record<string, Rect> = {}
  workspaces.forEach((w, i) => {
    if (!own[w.id]) rects[w.id] = { x: 0, y: i * (h + GAP), w: CARD_W, h }
  })
  for (const w of workspaces) if (own[w.id]) rects[w.id] = settle(own[w.id], [sheet, ...Object.values(rects)], GAP)

  const view = seen ?? fitView([sheet, ...Object.values(rects)], size.w, size.h)

  const landing = (id: string, r: Rect) => settle(r, [sheet, ...Object.entries(rects).filter(([k]) => k !== id).map(([, x]) => x)], GAP)
  const place = (id: string, r: Rect) => {
    const to = landing(id, { x: snap(r.x), y: snap(r.y), w: snap(r.w), h: snap(r.h) })
    c.set('cards', JSON.stringify({ ...Object.fromEntries(Object.entries(own).map(([k, x]) => [k, [x.x, x.y, x.w, x.h]])), [id]: [to.x, to.y, to.w, to.h] }))
  }
  const { drag, down, wasDrag } = useItemDrag(view.z, (x) => place(x.id, { ...rects[x.id], x: rects[x.id].x + x.dx, y: rects[x.id].y + x.dy }))
  const at = (id: string): Rect => {
    const r = rects[id]
    if (drag?.id === id) return { ...r, x: r.x + drag.dx, y: r.y + drag.dy }
    return sizing?.id === id ? { ...r, w: sizing.w, h: sizing.h } : r
  }
  const onSize = (id: string) => (e: PointerEvent) => {
    e.stopPropagation()
    const { clientX, clientY } = e
    const k = view.z * appZoom(e.currentTarget)
    const to = (m: globalThis.PointerEvent) => ({ w: Math.max(240, rects[id].w + (m.clientX - clientX) / k), h: Math.max(100, rects[id].h + (m.clientY - clientY) / k) })
    track(
      (m) => setSizing({ id, ...to(m) }),
      (m) => {
        setSizing(null)
        place(id, { ...rects[id], ...to(m) })
      },
    )
  }
  const from = ws ? at(ws.id) : sheet
  const fy = Math.round(from.y + from.h / 2)
  const ty = Math.max(24, Math.min(sheet.h - 24, fy))
  const fx = from.x < sheet.x ? from.x + from.w : from.x
  const tx = from.x < sheet.x ? sheet.x : sheet.x + sheet.w
  const mid = Math.round((fx + tx) / 2)
  const ghost = drag && landing(drag.id, { ...rects[drag.id], x: snap(rects[drag.id].x + drag.dx), y: snap(rects[drag.id].y + drag.dy) })
  const open = ws?.windows.filter((w) => w.status === 'open').length ?? 0

  return (
    <div className="cm-works">
      <Board
        label="Workspaces board"
        ground={<Spare scene="ridges" className="cm-ground" />}
        view={view}
        onView={setView}
        box={field}
        size={size}
        slot={slot}
        tools={
          adding === null ? (
            <button type="button" className="cm-btn" onClick={() => setAdding('')}>
              + Workspace
            </button>
          ) : (
            <form
              className="cm-row"
              onSubmit={(e) => {
                e.preventDefault()
                if (!adding.trim()) return
                hub.addWorkspace(adding.trim())
                setAdding(null)
              }}
            >
              <input className="cm-input" aria-label="Workspace name" autoFocus value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setAdding(null)} />
              <button type="submit" className="cm-btn" disabled={!adding.trim()}>
                Add
              </button>
            </form>
          )
        }
      >
        <svg className="cm-wires" width={size.w} height={size.h} aria-hidden>
          {ws && (
            <g data-on data-asleep={open === 0 || undefined}>
              <path d={`M${fx} ${fy}H${mid}V${ty}H${tx}`} strokeWidth={open === 0 ? 1.5 : 1 + open * 1.5} />
              {open > 0 && <Pulse d={`M${fx} ${fy}H${mid}V${ty}H${tx}`} width={1 + open * 1.5} />}
              <rect x={fx - 3} y={fy - 9} width={8} height={18} />
              <rect x={tx - 6} y={ty - 5} width={10} height={10} />
            </g>
          )}
          {ghost && <rect className="cm-ghost" x={ghost.x} y={ghost.y} width={ghost.w} height={ghost.h} rx={12} />}
        </svg>
        {workspaces.map((w, i) => (
          <Card key={w.id} hub={hub} ws={w} i={i} rect={at(w.id)} on={w.id === ws?.id} dragging={drag?.id === w.id} onDown={down(w.id)} wasDrag={wasDrag} onSize={onSize(w.id)} />
        ))}
        <div ref={opened} className="cm-sheet-at" data-solid data-ws={ws?.id} style={{ left: sheet.x, top: sheet.y, width: sheet.w, maxHeight: Math.max(560, size.h) }}>
          {ws ? (
            <Frame label={`${ws.name}, opened out`} spine={ws.windows.length ? `${open} of ${ws.windows.length} windows open` : 'No windows yet'} share={open / ws.windows.length} focal className="cm-sheet">
              <Sheet key={ws.id} d={d} hub={hub} ws={ws} />
            </Frame>
          ) : (
            <p className="cm-soft">{orWait(d, 'workspaces', 'workspaces', 'No workspaces yet')}</p>
          )}
        </div>
      </Board>
      <span className="cm-sr" role="status">
        {ws && `${ws.name}, ${count(ws.windows.length, 'window')}`}
      </span>
    </div>
  )
}

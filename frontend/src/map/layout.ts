// N1: the static map's layout. Boxes sit on a grid of 300 x 200 px cells around the Today hub, filled in
// rings (next to the hub first, then the diagonals, then the next ring), in the order given. Roads are
// horizontal and vertical only (design.md): a box next to the hub gets a straight road; any other road runs
// in the gaps between boxes (out of the hub's side, along the column gap, along the row gap, then a short
// stub into the box), so no road runs under a box. Pure, so it can be tested without a page.

export type Rect = { x: number; y: number; w: number; h: number }
export type BoxId = number | 'unsorted'
/** One straight piece of a road; a box's pieces run in order from the hub's edge to its own edge. */
export type Road = { x1: number; y1: number; x2: number; y2: number; to: BoxId }
export type MapLayout = { hub: Rect; boxes: (Rect & { id: BoxId })[]; roads: Road[]; width: number; height: number }

const CELL_W = 300
const CELL_H = 200
const PAD = 25
const BOX_W = CELL_W - 2 * PAD
const BOX_H = CELL_H - 2 * PAD
const SNAP = 25

/** Cells around the hub, nearest ring first; in a ring, next to the hub before the corners. */
function cellsAround(count: number, hubCol: number, cols: number): { dc: number; dr: number }[] {
  const cells: { dc: number; dr: number }[] = []
  for (let ring = 1; cells.length < count; ring++) {
    const these: { dc: number; dr: number }[] = []
    for (let dr = -ring; dr <= ring; dr++) {
      for (let dc = -ring; dc <= ring; dc++) {
        const c = hubCol + dc
        if (Math.max(Math.abs(dr), Math.abs(dc)) === ring && c >= 0 && c < cols) these.push({ dc, dr })
      }
    }
    these.sort((a, b) => Math.abs(a.dr) + Math.abs(a.dc) - (Math.abs(b.dr) + Math.abs(b.dc)) || a.dr - b.dr || a.dc - b.dc)
    cells.push(...these)
  }
  return cells.slice(0, count)
}

function roadTo(hub: Rect, box: Rect, dc: number, dr: number, to: BoxId): Road[] {
  const hx = hub.x + hub.w / 2
  const hy = hub.y + hub.h / 2
  const seg = (x1: number, y1: number, x2: number, y2: number): Road => ({ x1, y1, x2, y2, to })
  if (dr === 0 && Math.abs(dc) === 1) {
    return [dc > 0 ? seg(hub.x + hub.w, hy, box.x, hy) : seg(hub.x, hy, box.x + box.w, hy)]
  }
  if (dc === 0 && Math.abs(dr) === 1) {
    return [dr > 0 ? seg(hx, hub.y + hub.h, hx, box.y) : seg(hx, hub.y, hx, box.y + box.h)]
  }
  const right = dc >= 0
  const out = right ? hub.x + hub.w : hub.x
  const colGap = right ? hub.x + hub.w + PAD : hub.x - PAD
  const rowGap = dr < 0 ? box.y + box.h + PAD : box.y - PAD
  const bx = box.x + box.w / 2
  const edge = dr < 0 ? box.y + box.h : box.y
  return [seg(out, hy, colGap, hy), seg(colGap, hy, colGap, rowGap), seg(colGap, rowGap, bx, rowGap), seg(bx, rowGap, bx, edge)]
}

/** The hub, the boxes and their roads, in px, for a map `width` px wide (3 columns or more, an odd number). */
export function mapLayout(boxes: { id: BoxId; name: string }[], width: number): MapLayout {
  // An odd number of columns, so the hub's column is the middle one.
  const fit = Math.max(3, Math.floor(width / CELL_W))
  const cols = fit % 2 === 1 ? fit : fit - 1
  const hubCol = (cols - 1) / 2
  const cells = cellsAround(boxes.length, hubCol, cols)
  const top = Math.min(0, ...cells.map((c) => c.dr))
  const bottom = Math.max(0, ...cells.map((c) => c.dr))
  const hubRow = -top
  const left = Math.max(0, Math.floor((width - cols * CELL_W) / 2 / SNAP) * SNAP)
  const rect = (col: number, row: number): Rect => ({ x: left + col * CELL_W + PAD, y: row * CELL_H + PAD, w: BOX_W, h: BOX_H })

  const hub = rect(hubCol, hubRow)
  const placed = boxes.map((b, i) => ({ id: b.id, ...rect(hubCol + cells[i].dc, hubRow + cells[i].dr) }))
  const roads = placed.flatMap((b, i) => roadTo(hub, b, cells[i].dc, cells[i].dr, b.id))
  return { hub, boxes: placed, roads, width: Math.max(width, left + cols * CELL_W), height: (bottom - top + 1) * CELL_H }
}

export type Pt = { x: number; y: number }
/** Places kept by the user: the hub's, and each box's by id. */
export type SavedPlaces = { hub?: Pt | null; boxes?: Map<BoxId, Pt> }

function overlapMid(a1: number, a2: number, b1: number, b2: number): number | null {
  const lo = Math.max(a1, b1)
  const hi = Math.min(a2, b2)
  return hi >= lo ? Math.round((lo + hi) / 2) : null
}

/** A road for a box that moved (or whose hub moved): straight when the two overlap on one axis, else an elbow. */
function elbowRoad(hub: Rect, box: Rect, to: BoxId): Road[] {
  const seg = (x1: number, y1: number, x2: number, y2: number): Road => ({ x1, y1, x2, y2, to })
  const mx = overlapMid(hub.x, hub.x + hub.w, box.x, box.x + box.w)
  if (mx !== null) {
    return box.y >= hub.y + hub.h ? [seg(mx, hub.y + hub.h, mx, box.y)] : [seg(mx, hub.y, mx, box.y + box.h)]
  }
  const my = overlapMid(hub.y, hub.y + hub.h, box.y, box.y + box.h)
  if (my !== null) {
    return box.x >= hub.x + hub.w ? [seg(hub.x + hub.w, my, box.x, my)] : [seg(hub.x, my, box.x + box.w, my)]
  }
  const hy = hub.y + hub.h / 2
  const bx = box.x + box.w / 2
  const out = box.x > hub.x ? hub.x + hub.w : hub.x
  const edge = box.y > hub.y ? box.y : box.y + box.h
  return [seg(out, hy, bx, hy), seg(bx, hy, bx, edge)]
}

/** The plan with saved places applied: the hub and any box with a place move there, the rest keep their cell. */
export function placeMap(plan: MapLayout, saved: SavedPlaces): MapLayout {
  const hub = saved.hub ? { ...plan.hub, x: Math.max(0, saved.hub.x), y: Math.max(0, saved.hub.y) } : plan.hub
  const hubMoved = hub.x !== plan.hub.x || hub.y !== plan.hub.y
  const boxes = plan.boxes.map((b) => {
    const at = saved.boxes?.get(b.id)
    return at ? { ...b, x: Math.max(0, at.x), y: Math.max(0, at.y) } : b
  })
  const roads = boxes.flatMap((b, i) => {
    const o = plan.boxes[i]
    if (!hubMoved && b.x === o.x && b.y === o.y) return plan.roads.filter((r) => r.to === b.id)
    return elbowRoad(hub, b, b.id)
  })
  const right = Math.max(plan.width, hub.x + hub.w, ...boxes.map((b) => b.x + b.w))
  const bottom = Math.max(plan.height, hub.y + hub.h, ...boxes.map((b) => b.y + b.h))
  return { hub, boxes, roads, width: right, height: bottom }
}

/**
 * What one drag saves: the dragged place, plus the current place of the hub and every box with no saved place
 * yet, so a resize or a panel toggle never re-flows them afterwards. `plan` is the map as drawn before the drag.
 */
export function placesToSave(plan: MapLayout, saved: SavedPlaces, who: BoxId | 'hub', to: Pt): [BoxId | 'hub', Pt][] {
  const at: Pt = { x: Math.max(0, to.x), y: Math.max(0, to.y) }
  const pins: [BoxId | 'hub', Pt][] = []
  if (who !== 'hub' && !saved.hub) pins.push(['hub', { x: plan.hub.x, y: plan.hub.y }])
  for (const b of plan.boxes) if (b.id !== who && !saved.boxes?.has(b.id)) pins.push([b.id, { x: b.x, y: b.y }])
  return [[who, at], ...pins]
}

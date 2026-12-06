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

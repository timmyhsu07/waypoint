// Where the Map's boxes stand around the city on a small screen.

import type { P2 } from './iso'

export type Plate = { id: string; right: boolean; y: number; anchor: P2 }

/** A small screen: the same boxes in rows of three over and under the city, where their words can be read. */
export const NEAR = { x: 90, w: 800, top: 34, bottom: 500, row: 104 }
export const nearView = (n: number) => {
  const [up, down] = [Math.ceil(Math.ceil(n / 2) / 3), Math.ceil(Math.floor(n / 2) / 3)]
  return { y: NEAR.top - up * NEAR.row, h: NEAR.bottom - NEAR.top + (up + down) * NEAR.row }
}
export function nearPlates(list: Plate[]): (Plate & { x: number })[] {
  const byY = [...list].sort((a, b) => a.anchor[1] - b.anchor[1])
  const cut = Math.ceil(list.length / 2)
  const rows = (side: Plate[], y: (row: number) => number) =>
    Array.from({ length: Math.ceil(side.length / 3) }, (_, r) => side.slice(r * 3, r * 3 + 3).sort((a, b) => a.anchor[0] - b.anchor[0]))
      .flatMap((row, r) => row.map((m, i) => ({ ...m, right: false, x: NEAR.x + 6 + (i * (NEAR.w - 6)) / 3, y: y(r) })))
  const up = Math.ceil(cut / 3)
  return [...rows(byY.slice(0, cut), (r) => NEAR.top + 28 - (up - r) * NEAR.row), ...rows(byY.slice(cut), (r) => NEAR.bottom + 32 + r * NEAR.row)]
}

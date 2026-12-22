// Contour-cyber (copied from Contour): marching squares over a heightfield. For each level it returns line segments in pixels, and for
// each segment the owner of its cell (so the Orbital look can tint a summit's rings in its workspace color).
// Levels are evenly spaced (start, step, count): each cell only visits the levels between its lowest and
// highest corner, so a full map at a 4 px grid stays in the low milliseconds.

export type LevelLines = {
  level: number
  /** k-th level from the start (index contours are every 5th). */
  k: number
  /** x1, y1, x2, y2 per segment, in pixels. */
  segs: Float32Array
  /** The owner of each segment's cell (255 for none). */
  owners: Uint8Array
}

export type Grid = { cols: number; rows: number; cell: number; values: Float32Array; owner?: Uint8Array }

/** Where along an edge from value a to value b the level falls, 0 to 1. */
function cut(a: number, b: number, level: number): number {
  const d = b - a
  return d === 0 ? 0.5 : (level - a) / d
}

export function isolines(g: Grid, start: number, step: number, count: number): LevelLines[] {
  const { cols, rows, cell, values, owner } = g
  const segs: number[][] = Array.from({ length: count }, () => [])
  const owns: number[][] = Array.from({ length: count }, () => [])
  if (step <= 0 || count <= 0) return []

  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const k0 = j * cols + i
      const a = values[k0] // top left
      const b = values[k0 + 1] // top right
      const c = values[k0 + cols + 1] // bottom right
      const d = values[k0 + cols] // bottom left
      const lo = Math.min(a, b, c, d)
      const hi = Math.max(a, b, c, d)
      let kFrom = Math.ceil((lo - start) / step)
      let kTo = Math.floor((hi - start) / step)
      if (kFrom < 0) kFrom = 0
      if (kTo > count - 1) kTo = count - 1
      if (kFrom > kTo) continue
      const x = i * cell
      const y = j * cell
      const who = owner ? owner[k0] : 255
      for (let k = kFrom; k <= kTo; k++) {
        const L = start + k * step
        const code = (a >= L ? 8 : 0) | (b >= L ? 4 : 0) | (c >= L ? 2 : 0) | (d >= L ? 1 : 0)
        if (code === 0 || code === 15) continue
        // Edge points: top (a-b), right (b-c), bottom (d-c), left (a-d).
        const tX = x + cut(a, b, L) * cell
        const rY = y + cut(b, c, L) * cell
        const bX = x + cut(d, c, L) * cell
        const lY = y + cut(a, d, L) * cell
        const out = segs[k]
        const own = owns[k]
        const top = [tX, y]
        const right = [x + cell, rY]
        const bottom = [bX, y + cell]
        const left = [x, lY]
        const add = (p: number[], q: number[]) => {
          out.push(p[0], p[1], q[0], q[1])
          own.push(who)
        }
        switch (code) {
          case 1:
          case 14:
            add(left, bottom)
            break
          case 2:
          case 13:
            add(bottom, right)
            break
          case 3:
          case 12:
            add(left, right)
            break
          case 4:
          case 11:
            add(top, right)
            break
          case 6:
          case 9:
            add(top, bottom)
            break
          case 7:
          case 8:
            add(left, top)
            break
          case 5:
          case 10: {
            // A saddle: the center decides which corners join.
            const center = (a + b + c + d) / 4
            const join = center >= L ? code === 5 : code === 10
            if (join) {
              add(left, top)
              add(bottom, right)
            } else {
              add(left, bottom)
              add(top, right)
            }
            break
          }
        }
      }
    }
  }

  return segs.map((s, k) => ({ level: start + k * step, k, segs: Float32Array.from(s), owners: Uint8Array.from(owns[k]) }))
}

/** Evenly spaced levels from just above `min` to `max` (inclusive of a level equal to max). */
export function levelRange(min: number, max: number, step: number): { start: number; count: number } {
  const start = Math.ceil(min / step) * step
  const count = max < start ? 0 : Math.floor((max - start) / step + 1e-9) + 1
  return { start, count }
}

/** Whether a level is an index contour (every 5th line counted from zero, as on survey maps). */
export function isIndex(level: number, step: number): boolean {
  const n = Math.round(level / step)
  return n !== 0 && n % 5 === 0
}

// Wireframe geometry: a turntable camera over a flat ground, and upright prisms cut into the faces it sees.
// World units are ground cells centered on 0; heights are screen pixels.

export type P2 = [number, number]
/** An upright solid. `base` runs counterclockwise; `tops` gives each corner its own height (a sloped roof). */
export type Prism = { base: P2[]; z0: number; z1: number; tops?: number[] }
export type Camera = { theta: number; scale: number; tilt: number; cx: number; cy: number }

export function project(c: Camera, x: number, y: number, z = 0): P2 {
  const s = Math.sin(c.theta)
  const k = Math.cos(c.theta)
  return [c.cx + (x * k - y * s) * c.scale, c.cy + (x * s + y * k) * c.scale * c.tilt - z]
}

/** Larger is nearer the viewer. */
export function depth(c: Camera, x: number, y: number): number {
  return x * Math.sin(c.theta) + y * Math.cos(c.theta)
}

const n1 = (v: number) => Math.round(v * 10) / 10
export const path = (pts: P2[], close = true) => `M${pts.map((p) => `${n1(p[0])} ${n1(p[1])}`).join('L')}${close ? 'Z' : ''}`

export type Drawn = { faces: string[]; hatch: string }

/** The faces turned to the viewer, and the lit floors drawn on them. */
export function drawPrism(c: Camera, p: Prism, floor = 7): Drawn {
  const top = (i: number) => p.tops?.[i] ?? p.z1
  const n = p.base.length
  const faces: string[] = []
  let hatch = ''
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const [ax, ay] = p.base[i]
    const [bx, by] = p.base[j]
    // Outward normal of a counterclockwise edge, against the direction to the viewer.
    if ((by - ay) * Math.sin(c.theta) - (bx - ax) * Math.cos(c.theta) <= 0.001) continue
    faces.push(path([project(c, ax, ay, p.z0), project(c, bx, by, p.z0), project(c, bx, by, top(j)), project(c, ax, ay, top(i))]))
    const low = Math.min(top(i), top(j))
    if (i % 2 === 0 || n > 4) {
      for (let z = p.z0 + floor; z < low - 2; z += floor) hatch += path([project(c, ax, ay, z), project(c, bx, by, z)], false)
    } else {
      const cols = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) * 2.2))
      for (let k = 1; k < cols; k++) {
        const t = k / cols
        const x = ax + (bx - ax) * t
        const y = ay + (by - ay) * t
        hatch += path([project(c, x, y, p.z0), project(c, x, y, top(i) + (top(j) - top(i)) * t)], false)
      }
    }
  }
  faces.push(path(p.base.map(([x, y], i) => project(c, x, y, top(i)))))
  return { faces, hatch }
}

/** An upright box. */
export const box = (x: number, y: number, w: number, h: number, z0: number, z1: number): Prism => ({ base: rect(x, y, w, h), z0, z1 })

export function rect(x: number, y: number, w: number, h: number): P2[] {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]
}

export function ring(x: number, y: number, r: number, sides = 16): P2[] {
  return Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2
    return [x + r * Math.cos(a), y + r * Math.sin(a)] as P2
  })
}

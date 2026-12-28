// Waypoint's icon as a hologram (Holo.tsx): the ring and the W as one thick plate, seen from any side, over a projector.
// The plate is a stack of thin copies. Turning a flat copy is one skew, so no 3D library is needed.

import { RING, W } from '../../kit/brandShapes'

export type Pose = { yaw: number; pitch: number }
/** Its colors: the W, the ring, and the ground it is drawn on. */
export type Light = { w: string; ring: string; bg: string; core: string }

/** At rest it stands a little turned, so its thickness shows. */
export const REST: Pose = { yaw: -0.5, pitch: 0.16 }
const TURN_S = 10
/** Where an endless slow turn stands after `a` radians: it lingers at the front, where the W reads, and hurries past its edges. */
export const linger = (a: number) => a - 0.62 * Math.sin(a)
/** The turn that stands at `yaw`: where a hand let go, the slow turn goes on. */
export function unlinger(yaw: number) {
  let [lo, hi] = [yaw - 2, yaw + 2]
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (linger(mid) < yaw) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export type Spin = Pose & { /** How far the slow turn is. */ a: number; /** Radians a second it was thrown with. */ v: number; held: boolean }
export const still = (): Spin => ({ ...REST, a: unlinger(REST.yaw), v: 0, held: false })
/** One step of `dt` seconds. A throw runs out, then the slow turn takes over, if it may turn by itself. */
export function step(s: Spin, dt: number, turns: boolean) {
  if (s.held) return
  if (Math.abs(s.v) > 0.7) {
    s.yaw += s.v * dt
    s.v *= Math.exp(-1.5 * dt)
    s.a = unlinger(s.yaw)
  } else {
    s.v = 0
    if (turns) {
      s.a += (dt * 2 * Math.PI) / TURN_S
      s.yaw = linger(s.a)
    }
  }
  s.pitch += (REST.pitch - s.pitch) * Math.min(1, dt * 1.6)
}

const THICK = 13
const paths = () => ({ ring: new Path2D(RING), w: new Path2D(W) })
let shapes: ReturnType<typeof paths> | null = null
const mix = (a: string, n: number, b: string) => `color-mix(in srgb, ${a} ${n}%, ${b})`

/** Draws it with its middle at `cx`, `cy`, `size` px across. `big` adds the lines a small one has no room for; `t` in seconds. */
export function hologram(g: CanvasRenderingContext2D, cx: number, cy: number, size: number, pose: Pose, c: Light, big: boolean, t: number) {
  shapes ??= paths()
  const base = g.getTransform()
  const k = size / 85
  const [cy1, sy1, cp, sp] = [Math.cos(pose.yaw), Math.sin(pose.yaw), Math.cos(pose.pitch), Math.sin(pose.pitch)]
  const at = (z: number) => {
    g.setTransform(base)
    g.translate(cx, cy)
    g.transform(cy1 * k, sy1 * sp * k, 0, cp * k, z * sy1 * k, -z * cy1 * sp * k)
    g.translate(-49.5, -49.5)
  }
  const n = big ? 26 : 9
  const near = cy1 >= 0 ? 1 : -1
  // The sides, from the back: dark at the far edge.
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1)
    at(near * (q - 0.5) * THICK)
    g.globalAlpha = big ? 0.5 : 0.9
    g.fillStyle = mix(c.ring, 22 + q * 30, c.bg)
    g.fill(shapes.ring)
    g.fillStyle = mix(c.w, 22 + q * 30, c.bg)
    g.fill(shapes.w)
  }
  g.globalAlpha = 1
  if (big) {
    // The far edge shines through.
    at((-near * THICK) / 2)
    g.lineWidth = 0.9
    g.strokeStyle = mix(c.ring, 45, c.bg)
    g.stroke(shapes.ring)
    g.strokeStyle = mix(c.w, 45, c.bg)
    g.stroke(shapes.w)
  }
  at((near * THICK) / 2)
  g.fillStyle = big ? mix(c.ring, 72, c.bg) : c.ring
  g.fill(shapes.ring)
  g.fillStyle = big ? mix(c.w, 72, c.bg) : c.w
  g.fill(shapes.w)
  g.lineWidth = big ? 1.5 : 2.4
  g.strokeStyle = mix(c.ring, 60, c.core)
  g.stroke(shapes.ring)
  g.strokeStyle = mix(c.w, 60, c.core)
  g.stroke(shapes.w)
  g.setTransform(base)
  // It is made of lines, like a picture on a tube.
  const [r, every, cut] = [size * 0.66, big ? 4 : 2.5, big ? 1.1 : 0.55]
  g.globalCompositeOperation = 'destination-out'
  g.globalAlpha = big ? 0.75 : 0.6
  g.beginPath()
  for (let y = Math.round(cy - r); y < cy + r; y += every) g.rect(cx - r, y, r * 2, cut)
  g.fill()
  g.globalCompositeOperation = 'source-atop'
  g.globalAlpha = 1
  if (big) {
    // One bright line reads it from top to bottom.
    const y = cy - r + ((t * 0.32) % 1) * r * 2
    const band = g.createLinearGradient(0, y - 16, 0, y + 3)
    band.addColorStop(0, 'transparent')
    band.addColorStop(1, mix(c.core, 55, 'transparent'))
    g.fillStyle = band
    g.fillRect(cx - r, y - 16, r * 2, 19)
  }
  g.globalCompositeOperation = 'source-over'
}

/** The projector: rings of light on the floor at `y`, and its beam up to `top`. */
export function projector(g: CanvasRenderingContext2D, cx: number, y: number, r: number, top: number, c: Light, big: boolean) {
  const beam = g.createLinearGradient(0, y, 0, top)
  beam.addColorStop(0, mix(c.w, big ? 34 : 50, 'transparent'))
  beam.addColorStop(1, 'transparent')
  g.fillStyle = beam
  g.beginPath()
  g.moveTo(cx - r * 0.55, y)
  g.lineTo(cx - r * 1.08, top)
  g.lineTo(cx + r * 1.08, top)
  g.lineTo(cx + r * 0.55, y)
  g.fill()
  for (const [q, ink, line] of big ? ([[1, c.w, 1.3], [0.78, mix(c.ring, 80, c.bg), 1.2], [0.5, c.w, 1.6]] as const) : ([[0.8, c.w, 1.1]] as const)) {
    g.strokeStyle = ink
    g.lineWidth = line
    g.beginPath()
    g.ellipse(cx, y, r * q, r * q * 0.16, 0, 0, Math.PI * 2)
    g.stroke()
  }
}

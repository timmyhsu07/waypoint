// Waypoint's icon as a thick plate that turns, for Wireframe terminal's corner (Holo.tsx): the ring and the W, seen from any
// side. The plate is a stack of thin copies. Turning a flat copy is one skew, so no 3D library is needed.

import { RING, W } from '../../kit/brandShapes'

export type Pose = { yaw: number; pitch: number }
/** Its colors: the W, the ring, and the ground it is drawn on. */
export type Light = { w: string; ring: string; bg: string }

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

const THICK = 18
const paths = () => ({ ring: new Path2D(RING), w: new Path2D(W) })
let shapes: ReturnType<typeof paths> | null = null
const mix = (a: string, n: number, b: string) => `color-mix(in srgb, ${a} ${n}%, ${b})`

/** Draws it with its middle at `cx`, `cy`, `size` px across. */
export function hologram(g: CanvasRenderingContext2D, cx: number, cy: number, size: number, pose: Pose, c: Light) {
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
  const near = cy1 >= 0 ? 1 : -1
  // The sides, from the back: dark at the far edge.
  const n = 10
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1)
    at(near * (q - 0.5) * THICK)
    g.fillStyle = mix(c.ring, 26 + q * 26, c.bg)
    g.fill(shapes.ring)
    g.fillStyle = mix(c.w, 26 + q * 26, c.bg)
    g.fill(shapes.w)
  }
  at((near * THICK) / 2)
  g.fillStyle = c.ring
  g.fill(shapes.ring)
  g.fillStyle = c.w
  g.fill(shapes.w)
  g.setTransform(base)
}
/** Hard edges: every pixel is there or it is not, as on an old screen. */
export function pixels(g: CanvasRenderingContext2D) {
  const img = g.getImageData(0, 0, g.canvas.width, g.canvas.height)
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > 115 ? 255 : 0
  g.putImageData(img, 0, 0)
}

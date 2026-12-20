// Topographic: where each view puts its towns (safe area, CSS px) and where the land fades into the sky.

import type { Rect } from './terrain/camera'

export const mapSafe = (W: number, H: number): Rect =>
  W < 600 ? { l: 34, t: 70, r: W - 34, b: H - 34 } : { l: W * 0.1, t: Math.max(250, H * 0.32), r: W * 0.9, b: H - 345 }
export const mapFar = (W: number, H: number) => (W < 600 ? (H > 600 ? 0.1 : 0.03) : 0.2)
export const townSafe = (W: number, H: number): Rect =>
  W < 600 ? { l: 40, t: 74, r: W - 40, b: H - 26 } : { l: 70, t: Math.max(230, H * 0.29), r: W - 500, b: H - 110 }
export const townFar = (W: number) => (W < 600 ? 0.05 : 0.16)

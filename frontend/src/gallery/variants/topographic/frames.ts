// Topographic: where each view puts its towns (safe area, CSS px) and where the land fades into the sky.

import type { Rect } from './terrain/camera'

/** The Map with the Control panels down the right: the towns keep to the left of them. */
export const mapSafe = (W: number, H: number): Rect =>
  W < 600
    ? { l: 34, t: 70, r: W - 34, b: H - 34 }
    : W < 1360
      ? { l: W * 0.05, t: Math.max(290, H * 0.38), r: W - 420, b: H - 340 }
      : { l: W * 0.06, t: Math.max(300, H * 0.36), r: W - 470, b: H - 330 }
/** The Map with no panels on (and phones). */
export const mapSafeWide = (W: number, H: number): Rect =>
  W < 600 ? { l: 34, t: 70, r: W - 34, b: H - 34 } : { l: W * 0.1, t: Math.max(250, H * 0.32), r: W * 0.9, b: H - 345 }
export const mapFar = (W: number, H: number) => (W < 600 ? (H > 600 ? 0.1 : 0.03) : 0.2)
export const townSafe = (W: number, H: number): Rect =>
  W < 600 ? { l: 40, t: 74, r: W - 40, b: H - 26 } : { l: 60, t: Math.max(250, H * 0.3), r: W - 730, b: H - 120 }
export const townFar = (W: number) => (W < 600 ? 0.05 : 0.16)

/** A page's band: the land fills the frame edge to edge, the far ranges just under the top. */
export const placeSafe = (W: number, H: number): Rect =>
  W < 600 ? { l: -W * 0.04, t: H * 0.3, r: W * 1.04, b: H * 1.02 } : { l: -W * 0.02, t: H * 0.3, r: W * 1.02, b: H * 1.04 }
export const placeFar = (W: number) => (W < 600 ? 0.12 : 0.17)

/** Each page's band, from the page top to its ground line (desktop, CSS px). */
export const BAND = { today: 384, calendar: 262, prep: 404, inbox: 300, notes: 290, models: 290 } as const

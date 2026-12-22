// Contour: the two looks' colors for what CSS can't reach (the canvas), and a contrast check for text. Abstract
// is off-white on near-black with no accent; Orbital is the app's Orbital theme: amber frame, bright amber stat
// numbers, green, red and blue as accents only, and each workspace's own color on its summit.

export type Look = 'abstract' | 'orbital'

/** Orbital box colors (docs/design.md, "Box colors"): Research red, Internships green, Prep orange, Academic cyan, RealTorch blue. */
export const WS_COLOR: Record<string, string> = {
  research: '#ff3b2f',
  internships: '#54ff8a',
  prep: '#ff6a1f',
  academic: '#39d6c8',
  realtorch: '#5f7bff',
}

/** Colors for workspaces added later, taken in turn. */
const EXTRA_COLORS = ['#e6d24a', '#c77dff', '#4ad0ff', '#ff7ab8', '#9be26b']

/** A workspace's summit color: its own when it has one, else one from the extra list by its place in the list. */
export function wsColor(id: string, index: number): string {
  return WS_COLOR[id] ?? EXTRA_COLORS[index % EXTRA_COLORS.length]
}

export type Ink = {
  bg: string
  /** Contour lines on open ground, as r, g, b. */
  line: [number, number, number]
  /** Water lining and the shore. */
  water: [number, number, number]
  /** Line opacity at the lowest and highest elevation. */
  alpha: [number, number]
  /** Index contours: extra opacity and width. */
  indexBoost: number
  indexWidth: number
  width: number
}

export const INK: Record<Look, Ink> = {
  abstract: { bg: '#0e0e0d', line: [241, 241, 238], water: [182, 182, 175], alpha: [0.22, 0.68], indexBoost: 0.2, indexWidth: 1.3, width: 0.8 },
  orbital: { bg: '#05040a', line: [240, 179, 42], water: [57, 214, 200], alpha: [0.2, 0.75], indexBoost: 0.2, indexWidth: 1.4, width: 0.85 },
}

export function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** WCAG relative luminance of a hex color. */
export function luminance(hex: string): number {
  const ch = hexRgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

/** WCAG contrast ratio between two hex colors, 1 to 21. */
export function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** The text colors each look uses, by role, on its page and panel grounds (contour.css mirrors these). */
export const TEXT: Record<Look, { grounds: string[]; body: string[]; accents: string[] }> = {
  abstract: { grounds: ['#0e0e0d', '#161615', '#20201e'], body: ['#f1f1ee', '#b6b6af', '#8d8d86'], accents: [] },
  orbital: {
    grounds: ['#05040a', '#0b0814', '#140f1f'],
    body: ['#f0b32a', '#d9a530', '#b08a2e', '#ffd060'],
    accents: ['#47ffa9', '#ff4747', '#7d93ff', '#39d6c8', ...Object.values(WS_COLOR).filter((c) => c !== '#5f7bff'), '#7d93ff'],
  },
}

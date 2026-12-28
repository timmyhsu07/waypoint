// Seven wordmarks drawn for Waypoint. In each, all eight letters are one height, stand 7 apart and share one rule for their corners.
import { RING, W } from '../../frontend/src/gallery/kit/brandShapes'
type P = number[][]
export type Mark = { id: string; name: string; what: string; gap: number; kern?: Record<number, number>; soft: number; letters: [width: number, shapes: P[], arcs?: string][] }
const p = (...n: number[]): P => { const o: P = []; for (let i = 0; i < n.length; i += 2) o.push([n[i], n[i + 1]]); return o }

// 1. Cut: square letters, one 45 degree cut each.
const cut: Mark = { id: 'cut', name: 'Cut', what: 'Square letters with one rule: a 45 degree cut where a letter turns. The cuts of neighbors face each other.', gap: 7, soft: 2.5, letters: [
  [152, [p(0, 0, 30, 0, 30, 58, 45, 70, 61, 57, 61, 0, 91, 0, 91, 57, 107, 70, 122, 58, 122, 0, 152, 0, 152, 72, 118, 100, 99, 100, 76, 81, 53, 100, 34, 100, 0, 72)]],
  [112, [p(0, 100, 0, 36, 36, 0, 112, 0, 112, 100, 82, 100, 82, 76, 30, 76, 30, 100), p(30, 50, 30, 48, 48, 29, 82, 29, 82, 50)]],
  [112, [p(0, 0, 30, 0, 30, 24, 43, 36, 69, 36, 82, 24, 82, 0, 112, 0, 112, 37, 84, 64, 71, 64, 71, 100, 41, 100, 41, 64, 28, 64, 0, 37)]],
  [108, [p(0, 0, 80, 0, 108, 28, 108, 72, 30, 72, 30, 100, 0, 100), p(30, 28, 68, 28, 78, 38, 78, 45, 30, 45)]],
  [116, [p(28, 0, 116, 0, 116, 72, 88, 100, 0, 100, 0, 28), p(30, 40, 41, 29, 86, 29, 86, 60, 75, 71, 30, 71)]],
  [30, [p(0, 0, 30, 0, 30, 100, 0, 100)]],
  [114, [p(0, 0, 38, 0, 84, 50, 84, 0, 114, 0, 114, 100, 76, 100, 30, 50, 30, 100, 0, 100)]],
  [104, [p(0, 0, 104, 0, 104, 8, 82, 30, 67, 30, 67, 100, 37, 100, 37, 30, 0, 30)]] ] }

// 2. Lean: every joint between two letters is the same slope, so the word is one bar cut into eight.
const lean: Mark = { id: 'lean', name: 'One bar', what: 'The word is one long bar, sliced by lines of the same slope. Counters are thin slots, so it stays dark and dense.', gap: 0, soft: 0, letters: (() => {
  const s = 26 // how far a slice leans
  const L = (w: number, holes: P[], r = true): [number, P[]] => [w, [p(s, 0, w + (r ? s : 0) - 6, 0, w - 6, 100, 0, 100), ...holes]]
  const x = (at: number, y: number) => at + s * (1 - y / 100)
  const slot = (a: number, b: number, y0: number, y1: number): P => p(x(a, y0), y0, x(b, y0), y0, x(b, y1), y1, x(a, y1), y1)
  return [
    L(140, [slot(32, 47, 0, 66), slot(82, 97, 0, 66), slot(57, 72, 82, 100)]),
    L(112, [slot(32, 74, 28, 44), slot(32, 74, 72, 100)]),
    L(106, [slot(32, 68, 0, 36), slot(0, 34, 64, 100), slot(66, 100, 64, 100)]),
    L(106, [slot(32, 70, 27, 42), slot(32, 100, 70, 100)]),
    L(112, [slot(32, 74, 28, 72)]),
    L(38, []),
    L(112, [slot(32, 74, 28, 100)]),
    L(104, [slot(0, 32, 30, 100), slot(66, 98, 30, 100)], true)] })() }

// 3. Orbit: quarter circles outside, straight inside.
const arc = (d: string): P[] => [[[NaN, NaN]], d as unknown as P]
const orbit: Mark = { id: 'orbit', name: 'Quarter circles', what: 'Each letter has one or two big round corners and is otherwise square. The softest of the five, and the closest to the icon.', gap: 7, soft: 1.5, letters: [
  [150, [], 'M0 0H30V55A15 15 0 0 0 60 55V0H90V55A15 15 0 0 0 120 55V0H150V55A45 45 0 0 1 75 84A45 45 0 0 1 0 55Z'],
  [112, [], 'M0 100V56A56 56 0 0 1 56 0H112V100H82V77H30V100ZM31 50H82V29H56A26 26 0 0 0 31 50Z'],
  [112, [], 'M0 0H30V14A20 20 0 0 0 50 34H62A20 20 0 0 0 82 14V0H112V18A46 46 0 0 1 71 64V100H41V64A46 46 0 0 1 0 18Z'],
  [106, [], 'M0 0H70A36 36 0 0 1 70 72H30V100H0ZM30 28V44H68A8 8 0 0 0 68 28Z'],
  [112, [], 'M50 0H112V50A50 50 0 0 1 62 100H0V50A50 50 0 0 1 50 0ZM50 29A20 20 0 0 0 30 49V71H62A20 20 0 0 0 82 51V29Z'],
  [30, [], 'M0 0H30V100H0Z'],
  [112, [], 'M0 0H56A56 56 0 0 1 112 56V100H82V56A26 26 0 0 0 56 30H30V100H0Z'],
  [104, [], 'M0 0H104V4A26 26 0 0 1 78 30H67V100H37V30H26A26 26 0 0 1 0 4Z'] ] }

// 4. Slit: a line of light at one height through the whole word.
const slit: Mark = { id: 'slit', name: 'Slit', what: 'Heavy blocks with almost no counters, and one thin cut that runs through all eight letters at the same height.', gap: 6, soft: 1.5, letters: [
  [138, [p(0, 0, 36, 0, 36, 56, 51, 56, 51, 0, 87, 0, 87, 56, 102, 56, 102, 0, 138, 0, 138, 56, 0, 56), p(0, 62, 138, 62, 112, 100, 80, 100, 69, 84, 58, 100, 26, 100)]],
  [108, [p(38, 0, 108, 0, 108, 56, 72, 56, 72, 32, 50, 32, 34, 56, 0, 56), p(0, 62, 108, 62, 108, 100, 72, 100, 72, 84, 36, 84, 36, 100, 0, 100)]],
  [108, [p(0, 0, 36, 0, 36, 30, 72, 30, 72, 0, 108, 0, 108, 56, 0, 56), p(18, 62, 90, 62, 72, 80, 72, 100, 36, 100, 36, 80)]],
  [104, [p(0, 0, 78, 0, 104, 26, 104, 56, 70, 56, 70, 32, 36, 32, 36, 56, 0, 56), p(0, 62, 104, 62, 90, 76, 36, 76, 36, 100, 0, 100)]],
  [110, [p(28, 0, 110, 0, 110, 56, 74, 56, 74, 32, 36, 32, 36, 56, 0, 56, 0, 28), p(0, 62, 36, 62, 36, 70, 74, 70, 74, 62, 110, 62, 110, 74, 84, 100, 0, 100)]],
  [36, [p(0, 0, 36, 0, 36, 56, 0, 56), p(0, 62, 36, 62, 36, 100, 0, 100)]],
  [110, [p(0, 0, 84, 0, 110, 26, 110, 56, 74, 56, 74, 32, 36, 32, 36, 56, 0, 56), p(0, 62, 36, 62, 36, 100, 0, 100), p(74, 62, 110, 62, 110, 100, 74, 100)]],
  [102, [p(0, 0, 102, 0, 80, 32, 69, 32, 69, 56, 33, 56, 33, 32, 0, 32), p(33, 62, 69, 62, 69, 100, 33, 100)]] ] }

// 5. Wedge: triangles taken out of blocks.
const wedge: Mark = { id: 'wedge', name: 'Wedge', what: 'Blocks with triangles taken out of them. The sharpest, and the most like a company mark from a film.', gap: 7, kern: { 1: -31 }, soft: 2, letters: [
  [160, [p(0, 0, 34, 0, 53, 62, 70, 0, 90, 0, 107, 62, 126, 0, 160, 0, 128, 100, 94, 100, 80, 56, 66, 100, 32, 100)]],
  [116, [p(0, 100, 38, 0, 116, 0, 116, 100, 84, 100, 84, 74, 44, 74, 34, 100), p(53, 50, 61, 29, 84, 29, 84, 50)]],
  [112, [p(0, 0, 38, 0, 56, 30, 74, 0, 112, 0, 72, 66, 72, 100, 40, 100, 40, 66)]],
  [106, [p(0, 0, 106, 0, 106, 36, 72, 70, 32, 70, 32, 100, 0, 100), p(32, 29, 74, 29, 74, 31, 62, 43, 32, 43)]],
  [118, [p(38, 0, 118, 0, 118, 64, 80, 100, 0, 100, 0, 36), p(32, 48, 52, 29, 86, 29, 86, 52, 66, 71, 32, 71)]],
  [32, [p(0, 0, 32, 0, 32, 100, 0, 100)]],
  [112, [p(0, 0, 34, 0, 80, 60, 80, 0, 112, 0, 112, 100, 78, 100, 32, 40, 32, 100, 0, 100)]],
  [108, [p(0, 0, 108, 0, 88, 30, 70, 30, 70, 100, 38, 100, 38, 30, 0, 30)]] ] }
void arc
// 6. Vault: the widest and lowest, with single slots for counters.
const vault: Mark = { id: 'vault', name: 'Vault', what: 'The widest and heaviest. Every opening is one thin slot, all of the same width, so the word is almost a solid plate.', gap: 5, soft: 1, letters: [
  [176, [p(0, 0, 50, 0, 50, 70, 63, 70, 63, 0, 113, 0, 113, 70, 126, 70, 126, 0, 176, 0, 176, 74, 150, 100, 0, 100)]],
  [138, [p(0, 100, 0, 30, 30, 0, 138, 0, 138, 100, 88, 100, 88, 74, 50, 74, 50, 100), p(44, 50, 44, 38, 88, 38, 88, 50)]],
  [134, [p(0, 0, 50, 0, 50, 34, 84, 34, 84, 0, 134, 0, 134, 40, 108, 66, 92, 66, 92, 100, 42, 100, 42, 66, 26, 66, 0, 40)]],
  [132, [p(0, 0, 106, 0, 132, 26, 132, 72, 50, 72, 50, 100, 0, 100), p(50, 34, 50, 46, 88, 46, 88, 34)]],
  [138, [p(26, 0, 138, 0, 138, 74, 112, 100, 0, 100, 0, 26), p(50, 44, 50, 56, 88, 56, 88, 44)]],
  [50, [p(0, 0, 50, 0, 50, 100, 0, 100)]],
  [138, [p(0, 0, 112, 0, 138, 26, 138, 100, 76, 100, 76, 38, 62, 38, 62, 100, 0, 100)]],
  [130, [p(0, 0, 130, 0, 130, 10, 104, 36, 90, 36, 90, 100, 40, 100, 40, 36, 0, 36)]] ] }
// 7. Blade: one long diagonal in every letter.
const blade: Mark = { id: 'blade', name: 'Blade', what: 'Each letter is a block opened by one long diagonal, all at the same angle. Fast and severe.', gap: 6, kern: { 1: -46 }, soft: 1.5, letters: [
  [156, [p(0, 0, 34, 0, 34, 52, 64, 0, 94, 0, 94, 52, 124, 0, 156, 0, 156, 14, 106, 100, 66, 100, 66, 58, 42, 100, 0, 100)]],
  [120, [p(0, 100, 58, 0, 120, 0, 120, 100, 86, 100, 86, 76, 50, 76, 36, 100), p(65, 50, 78, 28, 86, 28, 86, 50)]],
  [116, [p(0, 0, 36, 0, 36, 32, 58, 32, 77, 0, 116, 0, 58, 100, 20, 100, 41, 64, 0, 64)]],
  [112, [p(0, 0, 112, 0, 112, 26, 86, 70, 34, 70, 34, 100, 0, 100), p(34, 28, 76, 28, 68, 42, 34, 42)]],
  [120, [p(26, 0, 120, 0, 120, 56, 94, 100, 0, 100, 0, 44), p(34, 52, 48, 28, 86, 28, 86, 48, 72, 72, 34, 72)]],
  [34, [p(0, 0, 34, 0, 34, 100, 0, 100)]],
  [120, [p(0, 0, 36, 0, 86, 50, 86, 0, 120, 0, 120, 100, 84, 100, 34, 50, 34, 100, 0, 100)]],
  [114, [p(0, 0, 114, 0, 97, 30, 74, 30, 74, 100, 40, 100, 40, 30, 0, 30)]] ] }
export const MARKS = [cut, vault, blade, wedge, orbit, slit, lean]
const path = (s: P[], dx: number) => s.map((q) => `M${q.map(([x, y]) => `${+(x + dx).toFixed(2)} ${+y.toFixed(2)}`).join('L')}Z`).join('')
/** Letters as one path each, already in place, and the word's width. The icon stands before them, exactly as high. */
export function word(m: Mark) {
  let x = 0
  const out = m.letters.map(([w, s, a], i) => { x += m.kern?.[i] ?? 0; const at = x; x += w + m.gap; return a ? { d: a, x: at } : { d: path(m.id === 'lean' ? s : s, at), x: 0, i } })
  const end = m.letters.at(-1)![0]
  return { letters: out, w: x - m.gap + (m.id === 'lean' ? 20 : 0), end }
}
/** One picture: the icon in a 100 high box, then the word. */
export function svg(m: Mark, icon = true, cls = '') {
  const { letters, w } = word(m)
  const off = icon ? 122 : 0
  return `<svg class="wm ${cls}" viewBox="-2 -2 ${w + off + 4} 104" role="img" aria-label="Waypoint">${icon ? `<g transform="translate(-10.6 -10.300) scale(1.213)"><path class="r" d="${RING}"/><path class="w" d="${W}"/></g>` : ''}<g transform="translate(${off} 0)" class="ls" fill-rule="evenodd" stroke-width="${m.soft}" stroke-linejoin="round">${letters.map((l) => `<path d="${l.d}" ${l.x ? `transform="translate(${l.x} 0)"` : ''}/>`).join('')}</g></svg>`
}

/** The same shapes for a canvas: the ring, the W and the word, scaled so that the letters are `h` high. */
export function shapes(m: Mark, h: number) {
  const { letters, w } = word(m); const k = h / 100
  const at = (d: string, x: number, sc = 1, dx = 0, dy = 0) => { const q = new Path2D(); q.addPath(new Path2D(d), new DOMMatrix([k * sc, 0, 0, k * sc, k * (x + dx), k * dy])); return q }
  const name = new Path2D(); letters.forEach((l) => name.addPath(at(l.d, l.x + 122)))
  return { ring: at(RING, 0, 1.213, -10.6, -10.3), w: at(W, 0, 1.213, -10.6, -10.3), name, wide: (w + 122) * k }
}

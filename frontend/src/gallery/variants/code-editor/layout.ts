// Code editor direction: how the two files of a page share the window. Text keeps the size picked in the control
// panel. When both files don't fit side by side at that size, the second goes under the first. Pure, no React.

import type { Screen } from '../../demo'

/** The characters a file's lines may use, without its gutter. */
export type Cols = { main: number; side: number }
export type Split = { cols: Cols; stack: boolean; flex: [number, number] }

/** A character's advance in em (JetBrains Mono). */
export const CH = 0.6
/** A pane's line numbers (3em) and the room for a scrollbar, in characters. The same width as .slim .gn. */
export const GUTTER = 7

/** What each page's files need: the first at least, the second at least, and the second in full; then how the page
 * splits when there is room to spare. */
const NEED: Record<Screen, [main: number, least: number, full: number, ratio: number]> = {
  map: [86, 37, 42, 1.95],
  today: [78, 45, 74, 1.55],
  workspaces: [86, 37, 78, 1.3],
  inbox: [70, 45, 64, 1.15],
  calendar: [127, 48, 58, 2.1],
  prep: [68, 48, 78, 1.55],
  notes: [60, 50, 64, 1.55],
  models: [70, 49, 52, 1.55],
}

/** `px`: the width both files share; `fs`: the text size; `two`: both are open. */
export function splitOf(screen: Screen, px: number, fs: number, two: boolean): Split {
  const all = Math.floor(px / (fs * CH))
  const whole = Math.max(24, all - GUTTER)
  if (!two) return { cols: { main: whole, side: whole }, stack: false, flex: [1, 0] }
  const [main, least, full, ratio] = NEED[screen]
  const total = all - 2 * GUTTER
  if (total < main + least) return { cols: { main: whole, side: whole }, stack: true, flex: [1, 1] }
  const side = Math.min(total - main, Math.max(full, Math.floor(total / (1 + ratio))))
  const cols = { main: total - side, side }
  return { cols, stack: false, flex: [cols.main + GUTTER, side + GUTTER] }
}

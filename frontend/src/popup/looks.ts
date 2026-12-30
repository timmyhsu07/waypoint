// The popup's looks and color (0.21). Without a choice each design has its own look, and the color is the app's.

import { PICKS, STYLES, type StyleId } from '../styles/styles'

export const POPUP_LOOK = 'popup_look'
export const POPUP_COLOR = 'popup_color'
export const MATCH = 'match'
export const LOOKS = [
  { id: 'list', label: 'List', about: 'One long list with line numbers' },
  { id: 'boxes', label: 'Boxes', about: 'Every box at once, its windows inside it' },
  { id: 'columns', label: 'Columns', about: 'Boxes, the windows of one, and what is picked' },
] as const
export type PopupLook = (typeof LOOKS)[number]['id']
export type LookPick = PopupLook | typeof MATCH

const OWN: Partial<Record<StyleId, PopupLook>> = { exchange: 'boxes', wireframe: 'columns' }
export const lookOf = (style: StyleId, pick: LookPick): PopupLook => (pick === MATCH ? (OWN[style] ?? 'list') : pick)
export const lookPickFrom = (s: Record<string, unknown>): LookPick => LOOKS.find((l) => l.id === s[POPUP_LOOK])?.id ?? MATCH

/** Every color of every design, as `design.color`. */
export const COLORS = PICKS.map((s) => ({ design: s.label, of: s.themes.map((t) => ({ id: `${s.id}.${t.id}`, label: t.label })) }))
/** A saved color, or the app's when it says so, names none, or names one that is gone. */
export function colorOf(pick: string, style: StyleId, theme: string): [StyleId, string] {
  const [s, t] = pick.split('.')
  const known = STYLES.find((x) => x.id === s)?.themes.some((x) => x.id === t)
  return known ? [s as StyleId, t] : [style, theme]
}
export const colorPickFrom = (s: Record<string, unknown>): string => {
  const v = s[POPUP_COLOR]
  return typeof v === 'string' && COLORS.some((d) => d.of.some((c) => c.id === v)) ? v : MATCH
}

// Design gallery: what the address asks for. Kept pure so the rules are tested (route.test.ts).
//   /gallery/                          the grid of previews
//   /gallery/?v=topographic            one variant at full size, under the gallery bar
//   /gallery/?v=topographic&bare=1     the variant alone (true full size, a new tab)
//   /gallery/?v=topographic&embed=1    the variant alone inside a preview tile
//   /gallery/?v=contour&theme=orbital  a variant on one of its themes (?v=contour-orbital is the old id)
//   /gallery/?compare=a,b              two variants side by side
// Every view takes &screen= (the starting screen, default map) and &fresh=1 (ignore saved settings).

import { isScreen, type Screen } from './demo'

export type Route =
  | { kind: 'grid'; screen: Screen }
  | { kind: 'full'; id: string; screen: Screen; theme?: string }
  | { kind: 'alone'; id: string; screen: Screen; embed: boolean; theme?: string }
  | { kind: 'compare'; ids: [string, string]; screen: Screen }

/** Old ids that still open: Contour, Orbital HUD is now Contour on its orbital theme (build 0.10, DEC8). */
export const ALIASES: Record<string, { id: string; theme: string }> = {
  'contour-orbital': { id: 'contour', theme: 'orbital' },
}

export function parseRoute(search: string, known: string[]): Route {
  const p = new URLSearchParams(search)
  const screenParam = p.get('screen')
  const screen: Screen = isScreen(screenParam) ? screenParam : 'map'
  const real = (id: string | null) => (id !== null && ALIASES[id] ? ALIASES[id].id : id)
  const ok = (id: string | null): id is string => id !== null && known.includes(id)
  const compare = (p.get('compare') ?? '').split(',').map(real).filter(ok)
  if (compare.length >= 2) return { kind: 'compare', ids: [compare[0], compare[1]], screen }
  const raw = p.get('v')
  const v = real(raw)
  if (!ok(v)) return { kind: 'grid', screen }
  const asked = p.get('theme') ?? (raw !== null ? ALIASES[raw]?.theme : undefined)
  const theme = asked ? { theme: asked } : {}
  const embed = p.get('embed') === '1'
  if (embed || p.get('bare') === '1') return { kind: 'alone', id: v, screen, embed, ...theme }
  return { kind: 'full', id: v, screen, ...theme }
}

export function href(params: Record<string, string | undefined>): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') p.set(k, v)
  const q = p.toString()
  return q ? `?${q}` : './'
}

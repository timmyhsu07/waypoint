// Design gallery: what the address asks for. Kept pure so the rules are tested (route.test.ts).
//   /gallery/                          the grid of previews
//   /gallery/?v=topographic            one variant at full size, under the gallery bar
//   /gallery/?v=topographic&bare=1     the variant alone (true full size, a new tab)
//   /gallery/?v=topographic&embed=1    the variant alone inside a preview tile
//   /gallery/?compare=a,b              two variants side by side
// Every view takes &screen= (the starting screen, default map) and &fresh=1 (ignore saved settings).

import { isScreen, type Screen } from './demo'

export type Route =
  | { kind: 'grid'; screen: Screen }
  | { kind: 'full'; id: string; screen: Screen }
  | { kind: 'alone'; id: string; screen: Screen; embed: boolean }
  | { kind: 'compare'; ids: [string, string]; screen: Screen }

export function parseRoute(search: string, known: string[]): Route {
  const p = new URLSearchParams(search)
  const screenParam = p.get('screen')
  const screen: Screen = isScreen(screenParam) ? screenParam : 'map'
  const ok = (id: string | null): id is string => id !== null && known.includes(id)
  const compare = (p.get('compare') ?? '').split(',').filter(ok)
  if (compare.length >= 2) return { kind: 'compare', ids: [compare[0], compare[1]], screen }
  const v = p.get('v')
  if (!ok(v)) return { kind: 'grid', screen }
  const embed = p.get('embed') === '1'
  if (embed || p.get('bare') === '1') return { kind: 'alone', id: v, screen, embed }
  return { kind: 'full', id: v, screen }
}

export function href(params: Record<string, string | undefined>): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') p.set(k, v)
  const q = p.toString()
  return q ? `?${q}` : './'
}

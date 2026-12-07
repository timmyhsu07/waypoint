// P1: merge providers' results, and refresh them without letting a slow one block the rest.

import { score } from '../search/fuzzy'
import type { Item, Provider, Scope } from './types'

export type Group = { provider: Provider; items: Item[] }

/**
 * The palette's group order: on a tie, the earlier group wins. A Chrome tab comes before its Chrome window,
 * whose title holds the active tab's title (P1 friction).
 */
export const GROUP_ORDER = [
  'guide',
  'nodes',
  'tabs',
  'windows',
  'tasks',
  'prep',
  'mail',
  'calendar',
  'notes',
  'commands',
  'add',
]

/** Providers in GROUP_ORDER; ids not in it go last, in their given order. */
export function inGroupOrder(ps: Provider[]): Provider[] {
  const rank = (p: Provider) => {
    const i = GROUP_ORDER.indexOf(p.id)
    return i === -1 ? GROUP_ORDER.length : i
  }
  return [...ps].sort((a, b) => rank(a) - rank(b))
}
export type RefreshStatus = 'ok' | 'error' | 'timeout'

/**
 * One group per provider with results. With a query, the group whose first (best) row matches best comes first,
 * so a weak match in one provider can't bury a strong one in the next; ties keep provider order. A provider that
 * leads the query (`lc ...`) comes first, and a `last` one (a fallback such as Add to do) after the rest.
 */
export function searchAll(providers: Provider[], query: string, scope: Scope | null): Group[] {
  const groups: Group[] = []
  for (const provider of providers) {
    const items = provider.search(query, scope)
    if (items.length > 0) groups.push({ provider, items })
  }
  const lastOf = (g: Group) => (g.provider.last ? 1 : 0)
  if (query.trim() === '') return groups.sort((a, b) => lastOf(a) - lastOf(b))
  const leadOf = (g: Group) => (g.provider.leads?.(query) ? 0 : 1)
  const best = new Map(groups.map((g) => [g, score(query, g.items[0].title)]))
  return groups.sort(
    (a, b) => lastOf(a) - lastOf(b) || leadOf(a) - leadOf(b) || (best.get(b) ?? 0) - (best.get(a) ?? 0),
  )
}

function settle(provider: Provider, timeoutMs: number): Promise<RefreshStatus> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve('timeout'), timeoutMs)
    const done = (status: RefreshStatus) => {
      clearTimeout(timer)
      resolve(status)
    }
    Promise.resolve()
      .then(() => provider.refresh())
      .then(
        () => done('ok'),
        () => done('error'),
      )
  })
}

/** Resolves once every provider has refreshed, failed, or used up timeoutMs. */
export async function refreshAll(
  providers: Provider[],
  timeoutMs: number,
): Promise<Record<string, RefreshStatus>> {
  const results = await Promise.all(providers.map(async (p) => [p.id, await settle(p, timeoutMs)] as const))
  return Object.fromEntries(results)
}

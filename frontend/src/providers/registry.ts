// P1: merge providers' results, and refresh them without letting a slow one block the rest.

import { score } from '../search/fuzzy'
import type { Item, Provider, Scope } from './types'

export type Group = { provider: Provider; items: Item[] }
export type RefreshStatus = 'ok' | 'error' | 'timeout'

/**
 * One group per provider with results. With a query, the group whose first (best) row matches best comes first,
 * so a weak match in one provider can't bury a strong one in the next; ties keep provider order. A `last`
 * provider (a fallback such as Add to do) always comes after the rest.
 */
export function searchAll(providers: Provider[], query: string, scope: Scope | null): Group[] {
  const groups: Group[] = []
  for (const provider of providers) {
    const items = provider.search(query, scope)
    if (items.length > 0) groups.push({ provider, items })
  }
  const lastOf = (g: Group) => (g.provider.last ? 1 : 0)
  if (query.trim() === '') return groups.sort((a, b) => lastOf(a) - lastOf(b))
  const best = new Map(groups.map((g) => [g, score(query, g.items[0].title)]))
  return groups.sort((a, b) => lastOf(a) - lastOf(b) || (best.get(b) ?? 0) - (best.get(a) ?? 0))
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

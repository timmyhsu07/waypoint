// P1: merge providers' results, and refresh them without letting a slow one block the rest.

import type { Item, Provider, Scope } from './types'

export type Group = { provider: Provider; items: Item[] }
export type RefreshStatus = 'ok' | 'error' | 'timeout'

export function searchAll(providers: Provider[], query: string, scope: Scope | null): Group[] {
  const groups: Group[] = []
  for (const provider of providers) {
    const items = provider.search(query, scope)
    if (items.length > 0) groups.push({ provider, items })
  }
  return groups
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

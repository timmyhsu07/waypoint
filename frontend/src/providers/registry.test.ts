import { expect, test } from 'vitest'
import { score } from '../search/fuzzy'
import { inGroupOrder, refreshAll, searchAll } from './registry'
import type { Item, Provider } from './types'

function fake(id: string, titles: string[], refresh: () => Promise<void> = async () => {}): Provider {
  const items: Item[] = titles.map((title, i) => ({ key: `${id}:${i}`, kind: 'window', code: 'WIN', title }))
  return {
    id,
    label: id.toUpperCase(),
    refresh,
    search: (q) => items.filter((it) => score(q, it.title) > 0),
    actions: () => [],
  }
}

test('groups follow provider order and empty groups are dropped', () => {
  const windows = fake('windows', ['Code — app.py', 'Chrome — docs'])
  const commands = fake('commands', ['Sweep all Spaces'])
  const groups = searchAll([windows, commands], 'co', null)
  expect(groups.map((g) => g.provider.id)).toEqual(['windows'])
  expect(groups[0].items).toHaveLength(2)
  expect(searchAll([commands, windows], '', null).map((g) => g.provider.id)).toEqual(['commands', 'windows'])
})

test('the group whose first row matches best comes first', () => {
  const windows = fake('windows', ['Ubuntu · map notes'])
  const tabs = fake('tabs', ['UMAP paper'])
  expect(searchAll([windows, tabs], 'umap', null).map((g) => g.provider.id)).toEqual(['tabs', 'windows'])
})

test('equal matches keep provider order', () => {
  const windows = fake('windows', ['UMAP window'])
  const tabs = fake('tabs', ['UMAP paper'])
  expect(searchAll([windows, tabs], 'umap', null).map((g) => g.provider.id)).toEqual(['windows', 'tabs'])
})

test('a tab beats its Chrome window on a tie', () => {
  const windows = fake('windows', ['Google Chrome · Lab sync'])
  const tabs = fake('tabs', ['Lab sync'])
  expect(searchAll(inGroupOrder([windows, tabs]), 'lab sync', null)[0].provider.id).toBe('tabs')
})

test('a better window still beats a weaker tab', () => {
  const windows = fake('windows', ['Lab sync'])
  const tabs = fake('tabs', ['Lab notes from async'])
  expect(searchAll(inGroupOrder([windows, tabs]), 'lab sync', null)[0].provider.id).toBe('windows')
})

test('group order puts unknown providers last, in their given order', () => {
  const ids = inGroupOrder(['zeta', 'add', 'windows', 'alpha', 'tabs', 'nodes'].map((id) => fake(id, []))).map((p) => p.id)
  expect(ids).toEqual(['nodes', 'tabs', 'windows', 'add', 'zeta', 'alpha'])
})

test('a provider that never answers times out without blocking the rest', async () => {
  const fast = fake('fast', ['a'])
  const never = fake('never', ['b'], () => new Promise<void>(() => {}))
  const t0 = performance.now()
  const result = await refreshAll([fast, never], 50)
  expect(result).toEqual({ fast: 'ok', never: 'timeout' })
  expect(performance.now() - t0).toBeLessThan(150)
})

test('a provider that throws is reported and keeps its old items', async () => {
  const rejects = fake('rejects', ['Old window'], async () => {
    throw new Error('backend down')
  })
  const throws = fake('throws', ['Older window'], () => {
    throw new Error('not even a promise')
  })
  expect(await refreshAll([rejects, throws], 50)).toEqual({ rejects: 'error', throws: 'error' })
  expect(searchAll([rejects, throws], 'old', null).flatMap((g) => g.items.map((i) => i.title))).toEqual([
    'Old window',
    'Older window',
  ])
})

test('search over 2,000 windows stays under 20 ms', () => {
  const titles = Array.from({ length: 2000 }, (_, i) =>
    i % 2 ? `Google Chrome — Issue ${i} · waypoint` : `Visual Studio Code — app${i}.py`,
  )
  const windows = fake('windows', titles)
  const runs: number[] = []
  for (let r = 0; r < 20; r++) {
    const t0 = performance.now()
    searchAll([windows], 'chr iss', null)
    runs.push(performance.now() - t0)
  }
  runs.sort((a, b) => a - b)
  expect(runs[10]).toBeLessThan(20)
})

test('a last provider stays last', () => {
  const windows = fake('windows', ['Ubuntu · map notes'])
  const add = { ...fake('add', ['umap']), last: true }
  const tabs = fake('tabs', ['UMAP paper'])
  expect(searchAll([windows, add, tabs], 'umap', null).map((g) => g.provider.id)).toEqual(['tabs', 'windows', 'add'])
  expect(searchAll([add, windows], 'u', null).map((g) => g.provider.id)).toEqual(['windows', 'add'])
})

test('a provider that leads a query (lc ...) comes first', () => {
  const windows = fake('windows', ['LeetCode · lc two-sum'])
  const row: Item = { key: 'lc-log:two-sum', kind: 'prep', code: 'LOG', title: 'Log an attempt: two-sum' }
  const lc = (q: string) => q.startsWith('lc')
  const prep: Provider = { ...fake('prep', []), search: (q) => (lc(q) ? [row] : []), leads: lc }
  expect(searchAll([windows, prep], 'lc two-sum', null).map((g) => g.provider.id)).toEqual(['prep', 'windows'])
  // Any other query keeps the usual order.
  const tabs = fake('tabs', ['two-sum notes'])
  const ids = (ps: Provider[]) => searchAll(ps, 'two-sum', null).map((g) => g.provider.id)
  expect(ids([windows, { ...tabs, leads: lc }])).toEqual(ids([windows, tabs]))
})

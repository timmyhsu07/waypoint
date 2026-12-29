import { afterEach, expect, it, vi } from 'vitest'
import * as api from '../api'
import { readerOf, type Reader } from './read'

afterEach(() => void vi.unstubAllGlobals())

const ARGS: Partial<Record<keyof Reader, unknown[]>> = {
  getWorkspaceItems: [3], getLinks: [4], getWeek: ['2026-12-28', 7], getNote: ['trips/a b.md'], getNoteHistory: ['trips/a b.md'], getUsage: [30],
}

it('reads each part under the path api.ts asks for, and gives the same answer', async () => {
  const body = { tasks: [1], threads: [2], suggestions: [3], hidden: [4], dues: [5] }
  const asked: string[] = []
  vi.stubGlobal('fetch', async (path: string) => {
    asked.push(path)
    return new Response(JSON.stringify(body))
  })
  const names = Object.keys(readerOf({})) as (keyof Reader)[]
  expect(names).toHaveLength(24)
  for (const name of names) {
    const args = ARGS[name] ?? []
    asked.length = 0
    const direct = await (api[name] as (...a: unknown[]) => Promise<unknown>)(...args)
    expect(asked, name).toHaveLength(1)
    const read = readerOf({ [asked[0]]: body })[name] as (...a: unknown[]) => Promise<unknown>
    expect(await read(...args), name).toEqual(direct)
  }
})

it('fails for a route that did not answer', async () => {
  await expect(readerOf({}).getNodes()).rejects.toThrow('Not loaded')
})

import { afterEach, expect, test, vi } from 'vitest'
import { createTask, getThread } from './api'

afterEach(() => vi.unstubAllGlobals())

function reply(status: number, body: unknown) {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body), { status, statusText: 'X' }))
}

test("a refused request throws the server's reason, 5xx included", async () => {
  reply(503, { detail: 'Google not connected' })
  await expect(getThread('abc')).rejects.toThrow('Google not connected')
  reply(502, { detail: 'Gmail said rateLimitExceeded' })
  await expect(getThread('abc')).rejects.toThrow('Gmail said rateLimitExceeded')
  vi.stubGlobal('fetch', async () => new Response('<html>', { status: 500, statusText: 'Internal Server Error' }))
  await expect(getThread('abc')).rejects.toThrow('500 Internal Server Error')
})

test('createTask posts JSON and a refusal throws the server\'s words', async () => {
  const calls: [string, RequestInit | undefined][] = []
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    calls.push([url, init])
    return new Response(JSON.stringify({ id: 7, title: 'x' }), { status: 201 })
  })
  expect(await createTask({ title: 'x', due: '2026-12-06' })).toMatchObject({ id: 7 })
  expect(calls[0][0]).toBe('/api/tasks')
  expect(calls[0][1]?.method).toBe('POST')
  expect(JSON.parse(String(calls[0][1]?.body))).toEqual({ title: 'x', due: '2026-12-06' })
  reply(422, { detail: 'A to do needs a title' })
  await expect(createTask({ title: ' ' })).rejects.toThrow('A to do needs a title')
})

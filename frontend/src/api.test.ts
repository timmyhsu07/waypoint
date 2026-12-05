import { afterEach, expect, test, vi } from 'vitest'
import { getThread } from './api'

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

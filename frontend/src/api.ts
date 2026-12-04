// Backend calls. Relative URLs: the backend serves this page on 8787, and Vite proxies them in dev.

export type Health = { ok: boolean; version: string }

/** One open window, as Hammerspoon last saw it (GET /api/windows, most recently focused first). */
export type WindowRow = {
  wid: number
  app: string
  bundle_id: string | null
  title: string
  space: number
  space_index: number | null
  fullscreen: boolean
  focused_ms: number | null
}

async function ok(res: Response): Promise<Response> {
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res
}

export async function getHealth(): Promise<Health> {
  return (await ok(await fetch('/health'))).json()
}

export async function getWindows(): Promise<WindowRow[]> {
  return (await ok(await fetch('/api/windows'))).json()
}

export async function getSettings(): Promise<Record<string, unknown>> {
  return (await ok(await fetch('/api/settings'))).json()
}

export async function putSetting(key: string, value: unknown): Promise<void> {
  await ok(
    await fetch(`/api/settings/${encodeURIComponent(key)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value }),
    }),
  )
}

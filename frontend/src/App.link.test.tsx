// @vitest-environment jsdom
// Waypoint.app: what a waypoint:// link opens, through the call the app makes on each show.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ style: 'exchange', page: 'prep', events: [] as unknown[], heard: [] as unknown[], made: 0 }))
vi.mock('./shell', async (real) => ({ ...(await real<typeof import('./shell')>()), shellMode: () => 'app', post: () => {} }))
vi.mock('./Frame', async () => {
  const { useEffect } = await import('react')
  const { onUi } = await import('./ui')
  // Hears events as a page of the frame does, and counts how often it is made.
  return { default: function Frame({ page }: { page: string }) {
    useEffect(() => (h.made++, onUi((e) => h.heard.push(e))), [])
    return <div>frame {page}</div>
  } }
})
vi.mock('./styles/StyleHost', async () => {
  const { useContext } = await import('react')
  const { ToolsContext } = await import('./styles/selections')
  return { StyleHost: ({ style, page }: { style: string; page: string }) => <div>design {style} {page}<button type="button" onClick={useContext(ToolsContext)!}>tools</button></div> }
})
vi.mock('./styles/loaders', () => ({ warmDesign: () => {} }))
vi.mock('./api', async (real) => ({
  ...(await real<typeof import('./api')>()),
  getSettings: async () => ({ style: h.style, page: h.page }),
  putSetting: async () => {},
  getGoogleStatus: async () => null,
  syncGoogle: async () => false,
}))
import App from './App'
import { emit, onUi } from './ui'

let host: HTMLDivElement
let root: Root
let off: () => void
const visible = () => [...host.children].filter((e) => !(e as HTMLElement).hidden).map((e) => e.textContent).join(' ')
const link = (page?: string) => act(async () => window.waypointShown!(page ? { page } : undefined))
const asked = () => h.events.filter((e) => (e as { type: string }).type === 'settings')

async function open(style: string) {
  h.style = style
  await act(async () => root.render(<App />))
  await act(async () => {})
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  h.events = []
  h.heard = []
  h.made = 0
  off = onUi((e) => h.events.push(e))
  host = document.createElement('div')
  root = createRoot(host, { onCaughtError: () => {} })
})
afterEach(async () => {
  off()
  await act(async () => root.unmount())
})

it('opens Settings over the last page, on the first show of a day too', async () => {
  await open('exchange')
  await link('settings')
  expect(visible()).toContain('design exchange prep')
  expect(asked()).toEqual([{ type: 'settings', open: true }])
})

it('opens Settings in the design the popup picked since, not in the one it replaces', async () => {
  await open('exchange')
  h.style = 'wireframe'
  let shownThen = ''
  const stop = onUi((e) => {
    if (e.type === 'settings') shownThen = visible()
  })
  // On React's own schedule: act() would commit the switch before the link's event goes out.
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false })
  window.waypointShown!({ page: 'settings' })
  await vi.waitFor(() => expect(asked()).toHaveLength(1))
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  stop()
  expect(asked()).toEqual([{ type: 'settings', open: true }])
  expect(shownThen).toContain('design wireframe')
})

it('leaves Settings for the page a link names, also when it is the one under it', async () => {
  await open('exchange')
  await link('prep')
  expect(asked()).toEqual([{ type: 'settings', open: false }])
  expect(visible()).toContain('design exchange prep')
})

it('leaves Settings alone when the app is only shown again', async () => {
  await open('exchange')
  await link('prep')
  h.events = []
  await link()
  expect(asked()).toEqual([])
})

it('comes back from Page tools to show Settings', async () => {
  await open('exchange')
  await act(async () => host.querySelector('button')!.click())
  expect(visible()).toContain('frame')
  await link('settings')
  expect(visible()).toContain('design exchange')
  expect(asked()).toEqual([{ type: 'settings', open: true }])
})

it('opens Sync in a design over its page, and as a page in the older layouts', async () => {
  await open('exchange')
  await link('sync')
  expect(visible()).toContain('design exchange prep')
  expect(asked()).toEqual([{ type: 'settings', open: true, sync: true }])
})

it.each(['terminal', 'contour'])('has Sync as a page in %s', async (style) => {
  await open(style)
  await link('sync')
  expect(visible()).toContain('frame sync')
  expect(asked()).toEqual([])
})

it('a sync asked for in Search shows how it goes', async () => {
  await open('exchange')
  await act(async () => emit({ type: 'sync' }))
  expect(asked()).toEqual([{ type: 'settings', open: true, sync: true }])
})

it.each(['terminal', 'contour'])('opens the Map in %s, which has no Settings', async (style) => {
  await open(style)
  await link('settings')
  expect(visible()).toContain('map')
  expect(asked()).toEqual([])
})

it('makes the frame only when it is shown, once, and a link to a thread still reaches its page', async () => {
  await open('exchange')
  await link('today')
  expect(h.made).toBe(0)
  await act(async () => window.waypointShown!({ page: 'inbox', id: 't1' }))
  expect(visible()).toContain('frame inbox')
  expect(h.heard.filter((e) => (e as { type: string }).type === 'page')).toEqual([expect.objectContaining({ page: 'inbox', thread: 't1' })])
  await link('today')
  expect(h.made).toBe(1)
})

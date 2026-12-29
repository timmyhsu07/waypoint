// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from './App'

// Once shown, the original Mono frame stays mounted under every design. When it fails, Mono shows a way out and a design stays up.
const h = vi.hoisted(() => ({ broken: true, style: 'terminal', saved: [] as [string, unknown][] }))
vi.mock('./Frame', () => ({
  default: () => {
    if (h.broken) throw new Error('synthetic frame failure')
    return <div>Mono frame</div>
  },
}))
vi.mock('./styles/StyleHost', async () => {
  const { useContext } = await import('react')
  const { ToolsContext } = await import('./styles/selections')
  return { StyleHost: ({ style }: { style: string }) => <div>design {style}<button type="button" onClick={useContext(ToolsContext)!}>tools</button></div> }
})
vi.mock('./styles/loaders', () => ({ warmDesign: () => {} }))
vi.mock('./api', async (real) => ({
  ...(await real<typeof import('./api')>()),
  getSettings: async () => ({ style: h.style }),
  putSetting: async (k: string, v: unknown) => void h.saved.push([k, v]),
  getGoogleStatus: async () => null,
  syncGoogle: async () => false,
}))

let host: HTMLDivElement
let root: Root
const button = (name: string) => [...host.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name)
const click = (name: string) => act(async () => button(name)!.click())
const visible = () => [...host.children].filter((e) => !(e as HTMLElement).hidden).map((e) => e.textContent).join(' ')

async function open(style: string) {
  h.style = style
  h.broken = true
  h.saved = []
  await act(async () => root.render(<App />))
  await act(async () => {})
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  host = document.createElement('div')
  root = createRoot(host, { onCaughtError: () => {} })
})
afterEach(() => act(async () => root.unmount()))

it('Mono that fails shows Retry and the designs, not a blank window', async () => {
  await open('terminal')
  expect(host.querySelector('[role=alert]')?.textContent).toContain('Mono couldn’t open')
  expect(host.querySelectorAll('.sp-layout')).toHaveLength(3)
  expect(button('Open Mono')).toBeUndefined()
  h.broken = false
  await click('Retry')
  expect(visible()).toContain('Mono frame')
})

it('picks a design from the recovery screen', async () => {
  await open('terminal')
  await click('Style: Cyber')
  expect(visible()).toContain('design exchange')
  expect(h.saved).toContainEqual(['style', 'exchange'])
})

it('keeps a design on screen when the frame under it fails, and Page tools leads back', async () => {
  await open('code_editor')
  expect(visible()).toContain('design code_editor')
  expect(visible()).not.toContain('couldn’t open')
  await click('tools')
  expect(visible()).toContain('Page tools couldn’t open')
  await click('Back to Code terminal')
  expect(visible()).toContain('design code_editor')
})

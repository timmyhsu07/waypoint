// @vitest-environment jsdom
// The Now panel's sun moves only while it can be seen.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Ctx } from './parts'
import { Sun } from './Sun'

let root: Root
let hidden: boolean
const pen = { clearRect: vi.fn(), setTransform: vi.fn(), fillText: vi.fn(), fillRect: vi.fn(), createLinearGradient: () => ({ addColorStop: vi.fn() }) }
const ctx = (motion: boolean) => ({ c: { values: { motion, theme: 'orbital' } }, hub: { v: { now: { hour: 14.5, day: 2 } }, events: [{ day: 2, start: 9, end: 10, title: 'Lab' }, { day: 3, start: 9, end: 10, title: 'Other day' }] } }) as unknown as Ctx
const show = (motion: boolean) => act(async () => root.render(<Sun ctx={ctx(motion)} />))
const frames = () => pen.clearRect.mock.calls.length
const tick = (ms: number) => act(async () => void vi.advanceTimersByTime(ms))
const hide = (yes: boolean) => act(async () => {
  hidden = yes
  document.dispatchEvent(new Event('visibilitychange'))
})

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.useFakeTimers()
  hidden = false
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 300, height: 280 } as DOMRect)
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('moves while it is seen, and stops in a hidden window', async () => {
  await show(true)
  const start = frames()
  await tick(1200)
  expect(frames() - start).toBe(6)
  await hide(true)
  const at = frames()
  await tick(5000)
  expect(frames()).toBe(at)
  await hide(false)
  await tick(400)
  expect(frames()).toBeGreaterThan(at)
})

it('stands still with the switch off, and names today’s events', async () => {
  await show(false)
  const start = frames()
  await tick(5000)
  expect(frames()).toBe(start)
  const label = document.querySelector('canvas')!.getAttribute('aria-label')
  expect(label).toContain('Lab')
  expect(label).not.toContain('Other day')
})

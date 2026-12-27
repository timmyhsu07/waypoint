// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { SCENES as ASCII } from '../variants/cyber-code/ascii'
import { SCENES as PIXELS, tapePixel, wordSlip } from '../variants/cyber-mono/scenes'
import { layout, openApps } from '../variants/phosphor-terminal/nightview'
import { Moving } from './Moving'
import { Moves, noise } from './motion'
import type { Ws } from './hub'

let root: Root
let box: HTMLDivElement
let hidden = false
const draw = vi.fn()
const show = (on: boolean) => act(async () => root.render(<Moves value={{ on, look: 'a' }}><Moving draw={draw} ms={100} /></Moves>))

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ setTransform() {}, clearRect() {} } as unknown as null)
  Object.defineProperty(HTMLCanvasElement.prototype, 'clientWidth', { configurable: true, value: 90 })
  Object.defineProperty(HTMLCanvasElement.prototype, 'clientHeight', { configurable: true, value: 30 })
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  hidden = false
  draw.mockClear()
  box = document.body.appendChild(document.createElement('div'))
  root = createRoot(box)
})
afterEach(async () => {
  await act(async () => root.unmount())
  box.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('a moving picture moves only while it may and can be seen', async () => {
  await show(false)
  await act(async () => void vi.advanceTimersByTime(1000))
  expect(draw.mock.calls.every((c) => c[3] === 0)).toBe(true)
  await show(true)
  draw.mockClear()
  await act(async () => void vi.advanceTimersByTime(1000))
  expect(draw).toHaveBeenCalledTimes(10)
  hidden = true
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
  draw.mockClear()
  await act(async () => void vi.advanceTimersByTime(1000))
  expect(draw).not.toHaveBeenCalled()
})

test('noise is the same every time, from 0 to 1', () => {
  const a = Array.from({ length: 200 }, (_, i) => noise(i, 3, 1))
  expect(a).toEqual(Array.from({ length: 200 }, (_, i) => noise(i, 3, 1)))
  expect(Math.min(...a)).toBeGreaterThanOrEqual(0)
  expect(Math.max(...a)).toBeLessThan(1)
})

test('character pictures keep their size, move, and never use the sign for a guess', () => {
  for (const [name, scene] of Object.entries(ASCII)) {
    const [a, b] = [scene(48, 12, 0), scene(48, 12, 3.4)]
    for (const l of [...a, ...b]) {
      expect(l.rows, name).toHaveLength(12)
      expect(l.rows.every((r) => [...r].length === 48), name).toBe(true)
      expect(l.rows.join('')).not.toContain('≈')
    }
    expect(JSON.stringify(a) === JSON.stringify(b), name).toBe(false)
  }
})

test('pixel pictures are neither empty nor solid, and move', () => {
  const [w, h] = [120, 60]
  for (const [name, scene] of Object.entries(PIXELS)) {
    const at = (t: number) => Array.from({ length: w * h }, (_, i) => scene(i % w, Math.floor(i / w), w, h, t))
    const share = at(2).filter(Boolean).length / (w * h)
    expect(share, name).toBeGreaterThan(0.01)
    expect(share, name).toBeLessThan(0.6)
    expect(at(2).some((on, i) => on !== at(4)[i]), name).toBe(true)
  }
  const lit = (busy: { from: number; to: number }[]) => Array.from({ length: 200 * 60 }, (_, i) => tapePixel(i % 200, Math.floor(i / 200), 200, 60, 0, busy)).filter(Boolean).length
  expect(lit([{ from: 0.2, to: 0.6 }])).toBeGreaterThan(lit([]))
  expect(wordSlip(4, 0)).toBe(0)
})

test('the city signs are the open apps, once each, and stay in the picture', () => {
  const win = (app: string, status: string) => ({ app, status })
  const names = openApps([{ windows: [win('Google Chrome', 'open'), win('Slack', 'asleep')] }, { windows: [win('Google Chrome', 'open'), win('Code', 'open')] }] as unknown as Ws[])
  expect(names).toEqual(['CHROME', 'CODE'])
  for (const [w, h] of [[260, 70], [420, 180], [700, 260]]) {
    const s = layout(w, h, names, 3)
    expect(s.signs.length).toBeGreaterThan(0)
    for (const x of s.signs) expect([x.x > -20, x.x + x.w < w + 20, x.y >= -2, x.y + x.h < h]).toEqual([true, true, true, true])
  }
  expect(layout(400, 180, [], 1).signs).toEqual([])
  expect(layout(400, 180, [], 1, true).street).toBe(180)
})

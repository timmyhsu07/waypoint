// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { SCENES as ASCII } from '../variants/cyber-code/ascii'
import { SCENES as PIXELS, tapePixel } from '../variants/cyber-mono/scenes'
import { layout } from '../variants/phosphor-terminal/nightview'
import { Moving } from './Moving'
import { track } from './drag'
import { beat, movedFor, Moves, noise, useMotion, type Draw } from './motion'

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

test('a picture drawn before its stylesheet gets a color it can use, and is drawn again once that is there', async () => {
  const seen: string[] = []
  let late = ''
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({ color: '#fff', getPropertyValue: () => late } as unknown as CSSStyleDeclaration)
  const tint: Draw = (_g, _w, _h, _t, _ink, of) => void seen.push(of('--late'))
  await act(async () => root.render(<Moves value={{ on: false, look: 'a' }}><Moving draw={tint} /></Moves>))
  expect(new Set(seen)).toEqual(new Set(['transparent']))
  late = '#0ff'
  await act(async () => void vi.advanceTimersByTime(100))
  expect(seen.at(-1)).toBe('#0ff')
  const drawn = seen.length
  await act(async () => void vi.advanceTimersByTime(1000))
  expect(seen).toHaveLength(drawn)
})

test('a picture at rest is drawn once', async () => {
  const rests = (t: number) => t > 0.45
  await act(async () => root.render(<Moves value={{ on: true, look: 'a' }}><Moving draw={draw} ms={100} rests={rests} /></Moves>))
  draw.mockClear()
  await act(async () => void vi.advanceTimersByTime(2000))
  expect(draw).toHaveBeenCalledTimes(5)
})

test('everything that moves shares one clock, and it stops with the last of them', () => {
  const seen: string[] = []
  let late = ''
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({ color: '#fff', getPropertyValue: () => late } as unknown as CSSStyleDeclaration)
  const a = beat(() => seen.push('a'), 100)
  const b = beat(() => seen.push('b'), 200)
  expect(vi.getTimerCount()).toBe(1)
  vi.advanceTimersByTime(400)
  expect(seen.join('')).toBe('aabaab')
  a()
  b()
  expect(vi.getTimerCount()).toBe(0)
})

test('endless stepped animations are held and moved by the clock; glides and one-time ones run by themselves', async () => {
  const anim = (easing: string, iterations: number) => {
    const a = { currentTime: 0, playState: 'running', pause: vi.fn(() => void (a.playState = 'paused')), play: vi.fn(() => void (a.playState = 'running')), effect: { getTiming: () => ({ iterations }), getKeyframes: () => [{ easing }, { easing }] } }
    return a
  }
  const [step, glide, once] = [anim('steps(8, end)', Infinity), anim('linear', Infinity), anim('steps(8, end)', 1)]
  Object.defineProperty(document, 'getAnimations', { configurable: true, value: () => [step, glide, once] })
  const Root = ({ on }: { on: boolean }) => <div {...useMotion(on).attrs} />
  await act(async () => root.render(<Root on />))
  await act(async () => void vi.advanceTimersByTime(500))
  expect([step.currentTime, glide.currentTime, once.currentTime]).toEqual([500, 0, 0])
  expect([step.pause.mock.calls.length, glide.pause.mock.calls.length, once.pause.mock.calls.length]).toEqual([1, 0, 0])
  hidden = true
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
  await act(async () => void vi.advanceTimersByTime(500))
  expect(step.currentTime).toBe(500)
  await act(async () => root.render(<Root on={false} />))
  expect(step.playState).toBe('running')
  Reflect.deleteProperty(document, 'getAnimations')
})

test('pictures wait during a drag and go on when it ends, also when it is broken off', () => {
  const job = vi.fn()
  const stop = beat(job, 100)
  for (const [n, end] of ['pointerup', 'pointercancel'].entries()) {
    track(() => {}, () => {})
    vi.advanceTimersByTime(500)
    expect(job).toHaveBeenCalledTimes(n * 2)
    window.dispatchEvent(new Event(end))
    vi.advanceTimersByTime(200)
    expect(job).toHaveBeenCalledTimes(n * 2 + 2)
  }
  stop()
})

test('pictures give way for a moment after a click, a key or a scroll, and do not jump when they go on', () => {
  const job = vi.fn()
  const stop = beat(job, 100)
  vi.advanceTimersByTime(300)
  const [n, at] = [job.mock.calls.length, movedFor()]
  window.dispatchEvent(new Event('pointerdown'))
  vi.advanceTimersByTime(200)
  expect(job).toHaveBeenCalledTimes(n)
  expect(movedFor()).toBe(at)
  vi.advanceTimersByTime(300)
  expect(job.mock.calls.length).toBeGreaterThan(n)
  expect(movedFor() - at).toBeLessThan(0.45)
  stop()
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
})

test('the skyline stands on the bottom edge and fills the width', () => {
  for (const [w, h] of [[260, 70], [700, 260]])
    for (const row of Object.values(layout(w, h, 3))) {
      expect(row.every(([, y, , bh]) => y >= 0 && y + bh === h)).toBe(true)
      expect(row.at(-1)![0] + row.at(-1)![2]).toBeGreaterThan(w - 12)
    }
})

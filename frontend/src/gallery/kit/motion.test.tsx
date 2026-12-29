// @vitest-environment jsdom
import { act, useRef } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Moving } from './Moving'
import { track } from './drag'
import { atWork, beat, movedFor, Moves, noise, PAGE_MS, POPUP_MS, useMotion, usePageIn, usePopupIn, type Draw } from './motion'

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

test('a page comes in when it changes and a popup when it opens, by opacity and place only; Motion off shows both at once', async () => {
  const animate = vi.fn()
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: animate })
  function Popup() {
    const ref = useRef<HTMLDivElement>(null)
    usePopupIn(ref)
    return <div ref={ref} />
  }
  function Page({ id, on, pop }: { id: string; on: boolean; pop?: boolean }) {
    const ref = usePageIn<HTMLDivElement>(id, on)
    return <Moves value={{ on, look: 'a' }}><div ref={ref}>{pop && <Popup />}</div></Moves>
  }
  const render = (p: Parameters<typeof Page>[0]) => act(async () => root.render(<Page {...p} />))
  await render({ id: 'map', on: true })
  expect(animate).not.toHaveBeenCalled()
  await render({ id: 'today', on: true })
  await render({ id: 'today', on: true, pop: true })
  expect(animate.mock.calls.map((c) => c[1].duration)).toEqual([PAGE_MS, POPUP_MS])
  expect([PAGE_MS, POPUP_MS]).toEqual([120, 90])
  expect([...new Set(animate.mock.calls.flatMap((c) => Object.keys(c[0])))].sort()).toEqual(['opacity', 'translate'])
  await render({ id: 'today', on: false })
  await render({ id: 'map', on: false, pop: true })
  // Asked of the system instead: the same.
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  await render({ id: 'notes', on: true })
  expect(animate).toHaveBeenCalledTimes(2)
  Reflect.deleteProperty(Element.prototype, 'animate')
})

test('the pictures wait while a page scrolls', async () => {
  const stop = beat(() => {}, 100)
  await act(async () => void vi.advanceTimersByTime(1000))
  expect(atWork()).toBe(false)
  box.dispatchEvent(new Event('scroll'))
  expect(atWork()).toBe(true)
  await act(async () => void vi.advanceTimersByTime(400))
  expect(atWork()).toBe(false)
  stop()
})

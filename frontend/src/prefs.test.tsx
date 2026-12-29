// @vitest-environment jsdom
// The zoom of the whole page and the switch for tips (build 0.18).

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOX_MS, PageZoom, ZoomBox, ZoomNow } from './gallery/control/Zoom'
import { Tip } from './gallery/kit/Tip'
import { canZoom, connectPrefs, loadPrefs, nearStep, pageZoomFrom, popupZoomFrom, resetPrefs, setTips, setZoom, STEPS, zoomBy, zoomKey, zoomNow, zoomStep } from './prefs'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const sent = vi.fn()
let host: HTMLElement
let root: Root
const inApp = () => {
  window.history.replaceState(null, '', '/?shell=app')
  window.webkit = { messageHandlers: { waypoint: { postMessage: sent } } }
}
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  act(resetPrefs)
  sent.mockClear()
  delete window.webkit
  window.history.replaceState(null, '', '/')
  vi.useRealTimers()
})

describe('zoom', () => {
  it('goes by a browser tab\'s steps, 50 to 200%, and stops at the ends', () => {
    expect([STEPS[0], STEPS.at(-1)]).toEqual([50, 200])
    expect([zoomStep(100, -1), zoomStep(100, 1), zoomStep(67, -1), zoomStep(50, -1), zoomStep(200, 1), zoomStep(67, 0)]).toEqual([90, 110, 50, 50, 200, 100])
    expect([nearStep(72), nearStep(120), nearStep(9), nearStep(900)]).toEqual([75, 125, 50, 200])
  })
  it('reads Cmd with +, =, − and 0, and leaves Ctrl to the canvases', () => {
    const k = (key: string, over = {}) => zoomKey({ key, metaKey: true, ctrlKey: false, altKey: false, ...over })
    expect(['+', '=', '-', '_', '0', 'k'].map((x) => k(x))).toEqual([1, 1, -1, -1, 0, null])
    expect([k('-', { metaKey: false, ctrlKey: true }), k('-', { altKey: true })]).toEqual([null, null])
  })
  it('carries over the size of the design that is on, once', () => {
    expect(pageZoomFrom({ style: 'wireframe', look_wireframe_zoom: 120, look_code_editor_zoom: 80 })).toBe(125)
    expect(pageZoomFrom({ style: 'terminal', app_zoom: 90 })).toBe(90)
    expect(pageZoomFrom({ style: 'wireframe', look_wireframe_zoom: 120, page_zoom: 67 })).toBe(67)
    expect([pageZoomFrom({}), pageZoomFrom({ page_zoom: 'x' }), popupZoomFrom({ popup_zoom: 80 })]).toEqual([100, 100, 80])
  })
  it('tells Waypoint.app, saves a change, and does nothing to a browser tab', () => {
    const save = vi.fn()
    connectPrefs(save)
    loadPrefs({ page_zoom: 80 })
    expect([canZoom(), sent.mock.calls.length]).toEqual([false, 0])
    inApp()
    loadPrefs({ page_zoom: 80 })
    expect(sent).toHaveBeenLastCalledWith({ type: 'zoom', percent: 80 })
    expect(save).not.toHaveBeenCalled()
    zoomBy(-1)
    expect(sent).toHaveBeenLastCalledWith({ type: 'zoom', percent: 75 })
    expect(save).toHaveBeenLastCalledWith('page_zoom', 75)
    expect(zoomNow()).toBe(75)
  })
  it('saves a carried-over size at once, so another design does not bring its own', () => {
    const rows: Record<string, unknown> = { style: 'wireframe', look_wireframe_zoom: 80 }
    connectPrefs((key, value) => void (rows[key] = value))
    loadPrefs(rows)
    expect(rows.page_zoom).toBeUndefined() // a browser tab keeps out of it
    inApp()
    loadPrefs(rows)
    rows.style = 'code_editor'
    loadPrefs(rows)
    expect([rows.page_zoom, zoomNow()]).toEqual([80, 80])
  })
  it('shows a box after each zoom that goes away, and keeps its size', () => {
    vi.useFakeTimers()
    inApp()
    act(() => root.render(<ZoomBox />))
    expect(host.textContent).toBe('')
    act(() => setZoom(50))
    expect(host.textContent).toContain('50%')
    expect(host.querySelector<HTMLElement>('.cz-box')!.style.zoom).toBe('2')
    act(() => void vi.advanceTimersByTime(BOX_MS - 500))
    act(() => zoomBy(1))
    act(() => void vi.advanceTimersByTime(BOX_MS - 500))
    expect(host.textContent).toContain('67%')
    act(() => void vi.advanceTimersByTime(600))
    expect(host.textContent).toBe('')
  })
  it('says the percent in the bottom line only when it isn\'t 100', () => {
    inApp()
    act(() => root.render(<><ZoomNow /><PageZoom /></>))
    expect(host.querySelector('.cz-now')).toBeNull()
    act(() => host.querySelector<HTMLButtonElement>('[aria-label="Zoom: out"]')!.click())
    expect(host.querySelector('.cz-now')?.textContent).toBe('Zoom 90%')
    act(() => host.querySelector<HTMLButtonElement>('.cz-reset')!.click())
    expect(host.querySelector('.cz-now')).toBeNull()
  })
})

it('tips are on until they are closed, and that is saved', () => {
  const save = vi.fn()
  connectPrefs(save)
  act(() => root.render(<Tip>Height is memory.</Tip>))
  expect(host.textContent).toBe('Height is memory.')
  act(() => setTips(false))
  expect(host.textContent).toBe('')
  expect(save).toHaveBeenLastCalledWith('tips', false)
  act(() => loadPrefs({}))
  expect(host.textContent).toBe('Height is memory.')
})

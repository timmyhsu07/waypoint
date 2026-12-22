// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { initialState, viewOf, type Screen } from '../../demo'
import { SAMPLE_DATA } from '../../sample'
import { useDemo } from '../../useDemo'
import { mapLayout } from './helpers'
import Variant from './index'

const data = {
  ...SAMPLE_DATA,
  workspaces: [...SAMPLE_DATA.workspaces, ...Array.from({ length: 4 }, (_, i) => ({
    ...SAMPLE_DATA.workspaces[0], id: `added${i}`, name: `Added ${i}`, windows: [],
  }))],
}

function useData(screen: Screen) {
  const state = initialState(screen, data)
  return { ...useDemo(screen), state, view: viewOf(state), live: true }
}

it('fits every station and leaves the hub clear for one to six extra workspaces', () => {
  for (let count = 5; count <= 12; count++) {
    const workspaces = [...SAMPLE_DATA.workspaces, ...Array.from({ length: count - 5 }, (_, i) => ({ id: 'added' + i }))]
    const { place, center, extent } = mapLayout(workspaces)
    const previous = [{ x: center.x - 120, y: center.y - 90, w: 240, h: 210 }]
    for (let i = 0; i < count; i++) {
      const a = place(i)
      expect(a.x >= 0 && a.x + a.w <= extent.w && a.y >= 0 && a.y + a.h <= extent.h).toBe(true)
      for (const b of previous) {
        expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true)
      }
      previous.push(a)
    }
  }
})

it('renders nine live workspaces and no gallery-only labels', () => {
  const render = (screen: Screen) => renderToString(<Variant initialScreen={screen} embed useData={useData} />)
  const map = render('map')
  expect(data.workspaces).toHaveLength(9)
  for (const w of data.workspaces) expect(map).toContain(`${w.name}. Drag to move`)
  expect(map).not.toContain('algorithms-hw')
  expect(render('prep')).not.toContain('Next mock')
  expect(render('calendar')).not.toContain('Finals week')
  expect(render('models')).not.toContain('API spend today')
})

it('shows Mono as selected and opens another theme directly', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  const pick = vi.fn()
  const onTheme = vi.fn()
  const saveKey = vi.fn()
  const removeKey = vi.fn()
  const useModels = (screen: Screen) => {
    const d = useDemo(screen)
    return { ...d, live: true, state: { ...d.state, keySaved: true }, saveKey, removeKey }
  }
  try {
    await act(async () => root.render(<Variant initialScreen="models" embed useData={useModels} style={{ id: 'abstract', label: 'Mono', pick }} onTheme={onTheme} />))
    const field = host.querySelector<HTMLInputElement>('input[type="password"]')!
    field.value = 'test-only'
    await act(async () => field.form!.requestSubmit())
    expect(saveKey).toHaveBeenCalledWith('test-only')
    expect(field.value).toBe('')
    expect(host.innerHTML).not.toContain('test-only')
    await act(async () => field.form!.querySelector<HTMLButtonElement>('button[type="button"]')!.click())
    expect(removeKey).toHaveBeenCalledOnce()
    const button = (label: string) => host.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!
    await act(async () => button('Customize').click())
    expect(button('Theme: White on black (Mono)').getAttribute('aria-pressed')).toBe('true')
    await act(async () => button('Theme: Orbital (Code)').click())
    expect(pick).toHaveBeenCalledWith('code_editor', 'orbital')
    await act(async () => button('Customize').click())
    await act(async () => button('Control').click())
    await act(async () => button('Style: Contour').click())
    expect(pick).toHaveBeenCalledWith('contour')
  } finally {
    await act(async () => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
})

it('keeps the five fixed workspaces in place after additions and server reordering', () => {
  const fixed = mapLayout(SAMPLE_DATA.workspaces)
  const shuffled = [...data.workspaces].reverse()
  const mixed = mapLayout(shuffled)
  SAMPLE_DATA.workspaces.forEach((w, i) => {
    expect(mixed.place(shuffled.indexOf(w))).toEqual(fixed.place(i))
  })
})

it('highlights the same workspace as live actions before clicking a card', () => {
  function useSelected(screen: Screen) {
    const d = useData(screen)
    const state = { ...d.state, wsIndex: 1 }
    return { ...d, state, view: viewOf(state) }
  }
  const html = renderToString(<Variant initialScreen="workspaces" embed useData={useSelected} />)
  expect(html).toMatch(/class="ad-card is-sel"[^>]*aria-label="Academic"/)
})

it('fits on resize until manually zoomed, then resumes after Fit', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  let resize = () => {}
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb: () => void) { resize = cb }
    observe() {}
    disconnect() { resize = () => {} }
  })
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    await act(async () => root.render(<Variant initialScreen="map" embed useData={useData} />))
    const canvas = host.querySelector<HTMLElement>('.ad-canvas')!
    let width = 730
    Object.defineProperties(canvas, {
      clientWidth: { get: () => width },
      clientHeight: { value: 800 },
    })
    const zoom = () => canvas.querySelector('output')?.textContent
    await act(async () => resize())
    expect(zoom()).toBe('50%')
    width = 580
    await act(async () => resize())
    expect(zoom()).toBe('39%')
    await act(async () => canvas.querySelector<HTMLButtonElement>('[aria-label="Zoom in"]')!.click())
    width = 730
    await act(async () => resize())
    expect(zoom()).toBe('64%')
    await act(async () => Array.from(canvas.querySelectorAll('button')).find(b => b.textContent === 'Fit')!.click())
    expect(zoom()).toBe('50%')
  } finally {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
  }
})

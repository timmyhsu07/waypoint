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
  for (let count = 6; count <= 11; count++) {
    const { place, center, extent } = mapLayout(count)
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

it('switches style and disables the only theme', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  const next = vi.fn()
  const onTheme = vi.fn()
  const saveKey = vi.fn()
  const removeKey = vi.fn()
  const useModels = (screen: Screen) => {
    const d = useData(screen)
    return { ...d, state: { ...d.state, keySaved: true }, saveKey, removeKey }
  }
  try {
    await act(async () => root.render(<Variant initialScreen="models" embed useData={useModels} style={{ label: 'Abstract', next }} onTheme={onTheme} />))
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
    const theme = button('Theme: White on black')
    expect(theme.disabled).toBe(true)
    expect(theme.title).toBe('Abstract has one theme')
    theme.click()
    expect(onTheme).not.toHaveBeenCalled()
    await act(async () => button('Style: Abstract').click())
    expect(next).toHaveBeenCalledOnce()
  } finally {
    await act(async () => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
})

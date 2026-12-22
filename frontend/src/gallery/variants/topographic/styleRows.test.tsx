// @vitest-environment jsdom
// Build 0.10 (CP-1, CP-2, DEC3, DEC6): the Style and Theme rows, the places for added workspaces, the live
// render at real sizes, and the palettes' text contrast.
import { act, createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { SCREENS, type Screen } from '../../demo'
import { SAMPLE_DATA, type DemoData } from '../../sample'
import { useDemo } from '../../useDemo'
import { STYLES, nextTheme } from '../../../styles/styles'
import Variant from './index'
import { ModelsRequirements } from './requirements-ui'
import { StyleRows } from './styleRows'
import { ONE_THEME, THEME_CHOICES, themeRow } from './styleThemes'
import { PALETTES, PALETTE_IDS } from './terrain/palette'
import { DESIGNED_TOWNS, TOWNS, WATER, addedTown, heightAt, townSlots } from './terrain/world'
import { contrast } from './profiles'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

if (!window.matchMedia) {
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
}

function mount(node: ReturnType<typeof createElement>) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const root = createRoot(el)
  act(() => root.render(node))
  return { el, done: () => act(() => root.unmount()) }
}

describe('Style and Theme rows', () => {
  const topo = STYLES.find((s) => s.id === 'topographic')!
  it('Style shows the label and runs next; Theme runs onTheme with the next theme', () => {
    const next = vi.fn()
    const onTheme = vi.fn()
    const m = mount(createElement(StyleRows, { style: { label: 'Topographic', next }, theme: 'dusk', themes: THEME_CHOICES, onTheme }))
    const [style, theme] = Array.from(m.el.querySelectorAll('button'))
    expect(style.textContent).toBe('Topographic')
    expect(theme.textContent).toBe('Dusk')
    act(() => style.click())
    act(() => theme.click())
    expect(next).toHaveBeenCalledTimes(1)
    expect(onTheme).toHaveBeenCalledWith(nextTheme('topographic', 'dusk'))
    m.done()
  })
  it('hides the Style row without props.style', () => {
    const m = mount(createElement(StyleRows, { theme: 'alpine', themes: THEME_CHOICES, onTheme: () => {} }))
    expect(m.el.querySelectorAll('button')).toHaveLength(1)
    expect(m.el.textContent).not.toContain('Style')
    m.done()
  })
  it('shows a one-theme style disabled with its title', () => {
    const onTheme = vi.fn()
    const m = mount(createElement(StyleRows, { style: { label: 'Topographic', next: () => {} }, theme: 'alpine', themes: [topo.themes[0]], onTheme }))
    const theme = m.el.querySelectorAll('button')[1]
    expect(theme.disabled).toBe(true)
    expect(theme.title).toBe(ONE_THEME)
    act(() => theme.click())
    expect(onTheme).not.toHaveBeenCalled()
    expect(themeRow([topo.themes[0]], 'alpine').single).toBe(true)
    m.done()
  })
})

describe('places for added workspaces', () => {
  it('puts 1 to 6 added workspaces on dry land, clear of every other town', () => {
    for (let n = 1; n <= 6; n++) {
      const placed = Array.from({ length: n }, (_, i) => addedTown(i))
      placed.forEach((t, i) => {
        expect(t, `workspace ${i}`).not.toBeNull()
        const town = t!
        expect(town.x).toBeGreaterThan(0)
        for (let a = 0; a < 12; a++) expect(heightAt(town.x + Math.cos(a) * town.r, town.y + Math.sin(a) * town.r)).toBeGreaterThan(WATER + 0.3)
        expect(heightAt(town.x, town.y)).toBeGreaterThan(WATER + 0.5)
        TOWNS.forEach((o) => {
          if (o.id !== town.id) expect(Math.hypot(o.x - town.x, o.y - town.y)).toBeGreaterThan(o.r + town.r + 0.5)
        })
      })
    }
  })
  it('is the same place every time and null past the ring', () => {
    expect(addedTown(0)).toEqual(addedTown(0))
    expect(addedTown(0)).toBe(TOWNS[DESIGNED_TOWNS])
    expect(addedTown(-1)).toBeNull()
    expect(addedTown(TOWNS.length)).toBeNull()
  })
})

function nine(): DemoData {
  const workspaces = Array.from({ length: 9 }, (_, i) =>
    SAMPLE_DATA.workspaces[i] ?? { id: `extra${i}`, name: `Extra ${i}`, short: `X${i}`, sub: 'Added', memGb: 0.3, windows: [] },
  )
  return { ...SAMPLE_DATA, workspaces }
}

describe('live render with 9 workspaces', () => {
  const data = nine()
  const useData = (screen: Screen) => ({ ...useDemo(screen, { ...data, notes: [] }), live: true as boolean })
  it('keeps the five designed places when the server lists workspaces in another order', () => {
    const shuffled = [...data.workspaces].reverse()
    const slots = townSlots(shuffled)
    expect(slots.map((i) => shuffled[i].id)).toEqual([
      ...TOWNS.slice(0, DESIGNED_TOWNS).map((t) => t.id), 'extra8', 'extra7', 'extra6', 'extra5',
    ])
  })
  it('lists every workspace and gives each a town', () => {
    expect(TOWNS.length).toBeGreaterThanOrEqual(data.workspaces.length)
    for (const s of SCREENS) {
      expect(() => renderToString(createElement(Variant, { initialScreen: s.id, embed: false, useData })), s.id).not.toThrow()
    }
    const html = renderToString(createElement(Variant, { initialScreen: 'workspaces', embed: false, useData }))
    for (const w of data.workspaces) expect(html).toContain(w.name)
  })
  it('shows no made-up text when live', () => {
    for (const s of ['map', 'today', 'calendar', 'prep', 'models', 'notes', 'inbox'] as Screen[]) {
      const html = renderToString(createElement(Variant, { initialScreen: s, embed: false, useData }))
      for (const text of ['New Brunswick', 'Finals week', 'Parse event 45%', 'Next mock', 'tim@waypoint', 'schedule.pdf', 'example.com/details', 'Changed outside Waypoint', 'leetcode.com/problems/two-sum', '0.18 API spend']) expect(html, `${s}: ${text}`).not.toContain(text)
    }
  })
  it('passes the key text to saveKey and clears the field', () => {
    const saveKey = vi.fn()
    const removeKey = vi.fn()
    const Page = () => createElement(ModelsRequirements, { d: { ...useDemo('models', data), live: true as boolean, saveKey, removeKey } })
    const m = mount(createElement(Page))
    const input = m.el.querySelector<HTMLInputElement>('input[type="password"]')!
    expect(input).not.toBeNull()
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    act(() => { set.call(input, 'sk-test'); input.dispatchEvent(new Event('input', { bubbles: true })) })
    const form = input.closest('form')!
    act(() => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
    expect(saveKey).toHaveBeenCalledWith('sk-test')
    expect(input.value).toBe('')
    const remove = Array.from(form.querySelectorAll('button')).find((b) => b.textContent === 'Remove')!
    act(() => remove.click())
    expect(removeKey).toHaveBeenCalledOnce()
    expect(saveKey).toHaveBeenCalledOnce()
    m.done()
  })
})

describe('themes stay readable', () => {
  const rgb = (s: string): [number, number, number] => {
    const n = parseInt(s.slice(1), 16)
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
  }
  for (const id of PALETTE_IDS) {
    it(`${id}: body text is at least 4.5:1 on its panel`, () => {
      const ui = PALETTES[id].ui
      for (const k of ['--ink', '--ink-2', '--ink-3', '--accent', '--urgent']) expect(contrast(rgb(ui[k]), rgb(ui['--panel-solid'])), k).toBeGreaterThanOrEqual(4.5)
      expect(contrast(rgb(ui['--on-accent']), rgb(ui['--accent']))).toBeGreaterThanOrEqual(4.5)
    })
  }
})

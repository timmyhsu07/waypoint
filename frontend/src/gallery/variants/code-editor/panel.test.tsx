// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { initialState, viewOf } from '../../demo'
import { SAMPLE_DATA } from '../../sample'
import { useDemo } from '../../useDemo'
import CodeEditor from './index'

class RO { observe() {} unobserve() {} disconnect() {} }

async function open(props: Record<string, unknown>, live = true) {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= RO
  const useData = () => { const s = initialState('map', SAMPLE_DATA); return { ...useDemo('map'), live, state: s, view: viewOf(s) } as unknown as ReturnType<typeof useDemo> }
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => root.render(createElement(CodeEditor, { initialScreen: 'map', embed: false, useData, ...props })))
  await act(async () => host.querySelector<HTMLButtonElement>('.hd-cp')!.click())
  return { host, done: () => act(async () => root.unmount()) }
}
const btn = (host: HTMLElement, label: string) => host.querySelector<HTMLButtonElement>(`.cp [aria-label="${label}"]`)

it('chooses a layout or any of its themes directly in the Control panel', async () => {
  const pick = vi.fn()
  const { host, done } = await open({ theme: 'orbital', style: { id: 'code_editor', label: 'Code', pick } })
  expect(btn(host, 'Style: Code terminal')!.getAttribute('aria-pressed')).toBe('true')
  expect(btn(host, 'Theme: Orbital (Code terminal)')!.getAttribute('aria-pressed')).toBe('true')
  expect(host.querySelectorAll('.style-picker button[aria-pressed=true]')).toHaveLength(2)
  await act(async () => btn(host, 'Style: Cyber + code')!.click())
  expect(pick).toHaveBeenCalledWith('cyber_code')
  await act(async () => btn(host, 'Theme: Glow (Cyber + code)')!.click())
  expect(pick).toHaveBeenCalledWith('cyber_code', 'glow')
  expect(btn(host, 'Style: Mono')).toBeNull()
  expect(btn(host, 'Style: Contour')).toBeNull()
  await act(async () => btn(host, 'Theme: Daylight (Code terminal)')!.click())
  expect(pick).toHaveBeenCalledWith('code_editor', 'daylight')
  expect(host.querySelector('.cp')?.textContent).not.toContain('demo switches')
  await done()
})

it('without a style the Style row is hidden and the design themes list stays', async () => {
  const { host, done } = await open({}, false)
  expect(host.querySelector('.cp [aria-label^="Style:"]')).toBeNull()
  expect(host.querySelector('.cp')?.textContent).toContain('daylight.json')
  expect(host.querySelector('.cp')?.textContent).toContain('demo switches')
  await done()
})

it('saves the password from the input, clears it and removes through the separate action', async () => {
  const saveKey = vi.fn()
  const removeKey = vi.fn()
  const useData = () => ({ ...useDemo('models'), live: true, saveKey, removeKey })
  const { host, done } = await open({ useData, initialScreen: 'models' })
  await act(async () => host.querySelector<HTMLButtonElement>('.hd-cp')!.click())
  const field = host.querySelector<HTMLInputElement>('input[type=password]')!
  field.value = '  test-value  '
  await act(async () => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
  expect(saveKey).toHaveBeenCalledWith('test-value')
  expect(field.value).toBe('')
  const remove = Array.from(host.querySelectorAll('button')).find(b => b.textContent?.includes('remove key'))
  await act(async () => remove!.click())
  expect(removeKey).toHaveBeenCalledOnce()
  expect(saveKey).toHaveBeenCalledOnce()
  await done()
})

it('gives the last message its own line when the window is too narrow for the bar', async () => {
  for (const [width, own] of [[600, true], [900, true], [1280, true], [1470, true], [1800, false]] as const) {
    const saved = (globalThis as { ResizeObserver?: unknown }).ResizeObserver
    ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
      cb: (e: unknown[]) => void
      constructor(cb: (e: unknown[]) => void) { this.cb = cb }
      observe() { this.cb([{ contentRect: { width, height: 800 } }]) }
      unobserve() {}
      disconnect() {}
    }
    const useData = () => { const s = { ...initialState('map', SAMPLE_DATA), status: 'Could not save the to do' }; return { ...useDemo('map'), live: true, state: s, view: viewOf(s) } as unknown as ReturnType<typeof useDemo> }
    const { host, done } = await open({ useData })
    const line = host.querySelector('.sb-status')!
    expect(host.querySelectorAll('.sb-status'), `${width}`).toHaveLength(1)
    expect(line.textContent, `${width}`).toBe('› could not save the to do')
    expect(line.classList.contains('wide'), `${width}`).toBe(false)
    expect(line.closest('.sbar') === null, `${width}`).toBe(own)
    await done()
    ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = saved
  }
})

it('has no made-up words in the status bar', async () => {
  const { host, done } = await open({})
  expect(host.querySelector('.sbar')!.textContent).not.toMatch(/prototype|utf-8/i)
  await done()
})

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

it('chooses a design, or a color of this one, in the dock', async () => {
  const pick = vi.fn()
  const { host, done } = await open({ theme: 'orbital', style: { id: 'code_editor', label: 'Code', pick } })
  const list = (what: string) => act(async () => host.querySelector<HTMLElement>(`[aria-label^="${what}: "]`)!.click())
  const options = () => [...host.querySelectorAll<HTMLElement>('[role="option"]')]
  const option = (label: string) => options().find((o) => o.textContent?.startsWith(label))
  await list('Design')
  expect(option('Code terminal')!.getAttribute('aria-selected')).toBe('true')
  expect(option('Contour')).toBeUndefined()
  await act(async () => option('Cyber + code')!.click())
  expect(pick).toHaveBeenCalledWith('cyber_code')
  await list('Color')
  expect(option('Orbital')!.getAttribute('aria-selected')).toBe('true')
  await act(async () => option('Daylight')!.click())
  expect(pick).toHaveBeenCalledWith('code_editor', 'daylight')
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
  expect(removeKey).not.toHaveBeenCalled()
  await act(async () => Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('remove key?'))!.click())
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

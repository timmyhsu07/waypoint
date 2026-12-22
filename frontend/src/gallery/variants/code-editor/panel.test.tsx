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

it('Style and Theme rows show their labels and call their props', async () => {
  const next = vi.fn()
  const onTheme = vi.fn()
  const { host, done } = await open({ theme: 'orbital', onTheme, style: { label: 'Code editor', next } })
  await act(async () => btn(host, 'Style: Code editor')!.click())
  expect(next).toHaveBeenCalledTimes(1)
  await act(async () => btn(host, 'Theme: Orbital')!.click())
  expect(onTheme).toHaveBeenCalledWith('mono')
  expect(host.querySelector('.cp')?.textContent).not.toContain('demo switches')
  await done()
})

it('a style with one theme shows it disabled', async () => {
  const { host, done } = await open({ theme: 'white_on_black', onTheme: vi.fn(), style: { label: 'Abstract', next: vi.fn() } })
  const b = host.querySelector<HTMLButtonElement>('.cp [aria-label^="Theme:"]')!
  expect(b.disabled).toBe(true)
  expect(b.title).toBe('Abstract has one theme')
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

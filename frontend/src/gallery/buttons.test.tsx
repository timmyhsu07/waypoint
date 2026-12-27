// @vitest-environment jsdom
// The button wording of build 0.17, in all four designs: what can't be undone asks first, names go where they say.
import { act, createElement, type ComponentType } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Screen } from './demo'
import { ASK_MS } from './kit/ask'
import { useDemo } from './useDemo'
import CodeTerminal from './variants/code-editor'
import CyberCode from './variants/cyber-code'
import CyberMono from './variants/cyber-mono'
import Wireframe from './variants/phosphor-terminal'

let root: Root
let host: HTMLElement
let demo: ReturnType<typeof useDemo>
const useData = (s: Screen) => (demo = useDemo(s))
const DESIGNS: [string, ComponentType<never>][] = [['Code terminal', CodeTerminal as never], ['Wireframe terminal', Wireframe as never], ['Cyber + Mono', CyberMono as never], ['Cyber + code', CyberCode as never]]
const show = (Design: ComponentType<never>, initialScreen: Screen) =>
  act(async () => root.render(createElement(Design as ComponentType<Record<string, unknown>>, { key: initialScreen, initialScreen, embed: false, useData })))
const named = (re: RegExp) => [...host.querySelectorAll<HTMLElement>('button')].find((b) => re.test(b.getAttribute('aria-label') ?? '') || re.test(b.textContent!.trim()))
const click = (re: RegExp) => act(async () => named(re)!.click())

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.useFakeTimers()
  window.localStorage.clear()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe.each(DESIGNS)('%s', (_name, Design) => {
  it('asks before it deletes a to do, and forgets the question', async () => {
    await show(Design, 'today')
    const deleted = () => demo.state.log.filter((x) => x.verb === 'Deleted').length
    await click(/^Delete /)
    expect(host.textContent).toMatch(/delete\?/i)
    expect(deleted()).toBe(0)
    await act(async () => void vi.advanceTimersByTime(ASK_MS + 100))
    expect(host.textContent).not.toMatch(/delete\?/i)
    await click(/^Delete /)
    expect(deleted()).toBe(0)
    await click(/^Delete .*Click again/)
    expect(deleted()).toBe(1)
  })

  it('asks before it takes a saved tab off the list', async () => {
    await show(Design, 'workspaces')
    const tabs = () => demo.view.tabs.length
    const before = tabs()
    await click(/^(Remove |▸ remove$)/)
    expect(tabs()).toBe(before)
    await click(/remove\?/i)
    expect(tabs()).toBe(before - 1)
  })

  it('lists the models to pick from and changes nothing before one is picked', async () => {
    await show(Design, 'models')
    const first = () => demo.view.jobs[0].models[0]
    const was = first()
    const other = demo.state.data.modelChoices.find((m) => m !== was)!
    const menu = host.querySelector<HTMLSelectElement>('.kit-pick select')
    if (menu) {
      expect([...menu.options].map((o) => o.value)).toContain(other)
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(menu, other)
      await act(async () => menu.dispatchEvent(new Event('change', { bubbles: true })))
    } else {
      await click(/pick another/)
      expect(first()).toBe(was)
      await click(new RegExp(`^○ ${other}$`, 'i'))
    }
    expect(first()).toBe(other)
  })

  it('goes to Today from its name', async () => {
    await show(Design, 'prep')
    await click(/^Waypoint, open Today$/)
    expect(demo.state.screen).toBe('today')
  })
})

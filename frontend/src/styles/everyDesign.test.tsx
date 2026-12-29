// @vitest-environment jsdom
// What the designs must all do the same way, on live-shaped data.
import { act, type ComponentType } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCREENS, type Screen } from '../gallery/demo'
import type { DemoData } from '../gallery/sample'
import type { VariantProps } from '../gallery/types'
import { useDemo } from '../gallery/useDemo'
import CodeEditor from '../gallery/variants/code-editor'
import Exchange from '../gallery/variants/exchange'
import Phosphor from '../gallery/variants/phosphor-terminal'
import { openOld } from '../gallery/kit/blank'
import { openSync } from '../gallery/kit/sync'
import { showOver } from '../gallery/nav/model'
import * as f from '../live/fixtures'
import { emptyData, toSync, toWorkspaceData } from '../live/toData'
import { ToolsContext } from './selections'

const DESIGNS: [string, ComponentType<VariantProps>][] = [
  ['code_editor', CodeEditor], ['wireframe', Phosphor], ['exchange', Exchange],
]
const GROUPS = ['workspaces', 'todos', 'mail', 'week', 'notes', 'prep', 'models', 'status', 'internships', 'tracks', 'timer']
const LOADS = Object.fromEntries(GROUPS.map((g) => [g, 'ready' as const]))

/** Two open windows in Research, both read, or one of them a guess. */
function data(guess: boolean): DemoData {
  const windows = f.WINDOWS.filter((w) => w.node_id === 1).map((w) => ({ ...w, mode: 'bar' as const, mem_mb: w.id === 2 && guess ? null : 1024 }))
  return { ...emptyData(new Date(2026, 11, 23, 12).getTime()), ...toWorkspaceData({ workspaces: f.WORKSPACES, nodes: f.NODES, windows, items: f.ITEMS, links: f.LINKS }) }
}

let host: HTMLElement
let root: Root
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  Element.prototype.scrollIntoView = () => {}
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  window.localStorage.clear()
  openOld(false)
  vi.unstubAllGlobals()
})

async function show(Design: ComponentType<VariantProps>, screen: Screen, d: DemoData, open = () => {}) {
  const snap = { pages: [], ready: true }
  const hub = { work: {}, notes: { subscribe: () => () => {}, get: () => snap, open: async () => {}, flush: async () => {} } }
  const useData = () => ({ ...useDemo(screen, d), live: true, loads: LOADS, hub }) as unknown as ReturnType<typeof useDemo>
  await act(async () => root.unmount())
  root = createRoot(host)
  await act(async () => root.render(
    <ToolsContext.Provider value={open}>
      <Design initialScreen={screen} embed={false} useData={useData} />
    </ToolsContext.Provider>,
  ))
  return host
}

describe.each(DESIGNS)('%s', (_, Design) => {
  it('marks memory that has a guess in it, and only that', async () => {
    for (const screen of ['map', 'workspaces'] as const) {
      expect((await show(Design, screen, data(true))).textContent, screen).toContain('≈')
      expect((await show(Design, screen, data(false))).textContent, screen).not.toContain('≈')
    }
  })

  // In Code terminal the pages are files in the explorer (today.md), among its folders.
  const heads = (h: HTMLElement) => [...h.querySelector('nav[aria-label="Pages"]')!.querySelectorAll<HTMLButtonElement>('button.nv-item')]
  const label = (b: HTMLElement) => (b.dataset.page ? SCREENS.find((s) => s.id === b.dataset.page)?.label ?? (b.dataset.page === 'sync' ? 'Sync' : 'Settings') : b.textContent)
  const named = (h: HTMLElement, name: string) => [...h.querySelectorAll('button')].find((b) => b.textContent?.trim().toLowerCase().startsWith(name))
  const press = (key: string) => act(async () => void window.dispatchEvent(new KeyboardEvent('keydown', { key, metaKey: true, bubbles: true })))
  const lit = (h: HTMLElement) => heads(h).filter((b) => b.getAttribute('aria-current')).map(label)

  it('has seven pages, Sync and Settings in the bar, one of them lit', async () => {
    for (const { id, label: name } of SCREENS) {
      const h = await show(Design, id, data(false))
      expect(heads(h).map(label)).toEqual(['Today', 'Map', 'Workspaces', 'Notes', 'Inbox', 'Calendar', 'Prep', 'Sync', 'Settings'])
      expect(lit(h), id).toEqual([id === 'models' ? 'Settings' : name])
    }
  })

  it('goes by key: a group, its other page, Settings; any page leaves Settings, the one under it too', async () => {
    const h = await show(Design, 'today', data(false))
    await press('2')
    expect(lit(h)).toEqual(['Workspaces'])
    await press('2')
    expect(lit(h)).toEqual(['Notes'])
    await press(',')
    expect(lit(h)).toEqual(['Settings'])
    expect(h.querySelector('[aria-label="Find a setting"]')).not.toBeNull()
    await act(async () => heads(h)[3].click())
    expect(lit(h)).toEqual(['Notes'])
    expect(h.querySelector('[aria-label="Find a setting"]')).toBeNull()
    await press('5')
    expect(lit(h)).toEqual(['Sync'])
    await press(',')
    expect(lit(h)).toEqual(['Settings'])
  })

  it('has its Sync buttons on the Sync page only; the pages say when they last synced and lead there', async () => {
    const at = new Date(2026, 11, 23, 8).getTime()
    const part = { at_ms: at, text: 'x', error: null, busy: false }
    const d = { ...data(false), sync: toSync({ ...f.SYNC, gmail: part, prep: part }, at) }
    for (const screen of ['inbox', 'prep'] as const) {
      const h = await show(Design, screen, d)
      expect(h.textContent!.toLowerCase(), screen).toMatch(/synced 8:00 am/)
      const old = [...h.querySelectorAll('button')].map((b) => b.textContent!.toLowerCase()).filter((t) => /sync now|read from obsidian|sync with obsidian/.test(t))
      expect(old, screen).toEqual([])
    }
    const h = await show(Design, 'inbox', d)
    await act(async () => openSync())
    expect(lit(h)).toEqual(['Sync'])
    expect(named(h, 'sync everything')).toBeDefined()
  })

  it('opens Settings when a link asks, before or after the design is up, and leaves it for the page under it', async () => {
    const h = await show(Design, 'calendar', data(false))
    await act(async () => showOver('settings'))
    expect(lit(h)).toEqual(['Settings'])
    await act(async () => showOver(null))
    expect(lit(h)).toEqual(['Calendar'])
    await act(async () => root.unmount())
    root = createRoot(host)
    showOver('settings')
    expect(lit(await show(Design, 'calendar', data(false)))).toEqual(['Settings'])
    // It was asked for once: the next design to open shows its page.
    expect(lit(await show(Design, 'calendar', data(false)))).toEqual(['Calendar'])
  })

  it('removes an event on Calendar: a repeating one asks first, Undo brings it back', async () => {
    const h = host
    await act(async () => root.render(<Design initialScreen="calendar" embed={false} />))
    const all = () => [...h.querySelectorAll<HTMLElement>('button, [role=button]')].filter((b) => !b.closest('svg'))
    const by = (re: RegExp) => all().find((b) => re.test(`${b.getAttribute('aria-label') ?? ''} ${b.textContent ?? ''}`))
    const click = async (re: RegExp) => {
      const b = by(re)
      expect(b, String(re)).toBeDefined()
      await act(async () => b!.click())
    }
    const has = () => all().some((b) => /lab sync/i.test(b.textContent ?? ''))
    expect(has()).toBe(true)
    await act(async () => all().find((b) => /lab sync/i.test(b.textContent ?? '') && 'click' in b)!.click())
    await click(/(^|\W)remove$/i)
    expect(has()).toBe(true)
    await click(/only this one/i)
    expect(has()).toBe(false)
    await click(/undo/i)
    expect(has()).toBe(true)
  })

  it('starts Auto-date the way Settings has it, and takes a change made there', async () => {
    window.localStorage.setItem('waypoint.notes.tree', 'workspaces')
    // The switch shows once a new page is asked for in a workspace's folder (or, in Code terminal, a page there is open).
    const auto = async (h: HTMLElement) => {
      const all = () => [...h.querySelectorAll<HTMLElement>('button, [role=button], [role=switch]')]
      const find = () => all().find((b) => /auto-date/i.test(b.textContent ?? '') || /auto-date/i.test(b.getAttribute('aria-label') ?? ''))
      // In Cyber the pages stand beside the note once they are asked for.
      if (!h.querySelector('[aria-label="Folders"]')) await act(async () => all().find((b) => b.textContent === 'Pages')?.click())
      const names = (b: HTMLElement) => `${b.getAttribute('aria-label') ?? ''} ${b.textContent ?? ''}`
      for (const b of all().filter((x) => /new page in|oa.?prep/i.test(names(x)))) {
        if (find()) break
        await act(async () => b.click())
      }
      const b = find()!
      expect(b, 'the Auto-date switch').toBeDefined()
      return (b.getAttribute('aria-pressed') ?? b.getAttribute('aria-checked') ?? String(/\[x\]/.test(b.textContent ?? ''))) === 'true'
    }
    const open = async () => {
      await act(async () => root.unmount())
      openOld(true)
      root = createRoot(host)
      await act(async () => root.render(<Design initialScreen="notes" embed={false} />))
      return host
    }
    expect(await auto(await open())).toBe(true)
    window.localStorage.setItem('waypoint.notes.autoDate', '0')
    const h = await open()
    expect(await auto(h)).toBe(false)
    await press(',')
    await act(async () => [...h.querySelectorAll<HTMLElement>('.cx-row')].find((r) => r.querySelector('.cx-name')?.textContent === 'Date new pages')!.click())
    await act(async () => heads(h)[3].click())
    await act(async () => openOld(true))
    expect(await auto(h)).toBe(true)
  })

  it('opens the settings popup from Control, and the page’s tools and all settings from it', async () => {
    const open = vi.fn()
    const h = await show(Design, 'inbox', data(false), open)
    expect(named(h, 'page tools')).toBeUndefined()
    await act(async () => named(h, 'control')!.click())
    expect(h.querySelector('.cx-pop')).not.toBeNull()
    expect(named(h, 'page tools')!.getAttribute('aria-label')).toBe('Page tools, Inbox')
    await act(async () => named(h, 'all settings')!.click())
    expect(h.querySelector('.cx-pop')).toBeNull()
    expect(lit(h)).toEqual(['Settings'])
    await act(async () => named(h, 'change the look')!.click())
    expect(lit(h)).toEqual(['Inbox'])
    await act(async () => named(h, 'page tools')!.click())
    expect(open).toHaveBeenCalledOnce()
    expect(h.querySelector('.cx-pop')).toBeNull()
  })
})

describe('a due date written in Notes', () => {
  // Wednesday 23 December 2026, noon; the date is the next day.
  const dues = [{ path: 'week/w.md', line: 3, what: 'Synthetic essay', from: 'Course', when: 'December 24', date: '2026-12-24' }]
  it.each(DESIGNS)('%s shows it on Today with the days left, and on the Calendar with nothing to remove', async (_, Design) => {
    const el = await show(Design, 'today', { ...data(false), dues })
    expect(el.textContent).toMatch(/synthetic essay/i)
    expect(el.querySelector('.kit-due')?.textContent).toMatch(/tomorrow/)
    const cal = await show(Design, 'calendar', { ...data(false), dues, weekDays: ['Mon 21', 'Tue 22', 'Wed 23', 'Thu 24', 'Fri 25', 'Sat 26', 'Sun 27'] })
    expect(cal.textContent).toMatch(/(due: |◆ )synth/i)
    expect(cal.querySelector('.kit-rmx, [data-act^="evrm:"]')).toBeNull()
  })
})

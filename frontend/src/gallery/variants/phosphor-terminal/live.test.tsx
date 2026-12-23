// @vitest-environment jsdom
// Terminal on the live app's shape of data (`d.live`, `d.hub`, `d.loads`): nothing breaks, nothing only pretends.

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LivePage } from '../../../live/hubNotes'
import { emptyData } from '../../../live/toData'
import { ToolsContext } from '../../../styles/selections'
import { STYLES } from '../../../styles/styles'
import { SCREENS, initialState, viewOf, type DemoState, type Screen } from '../../demo'
import type { Loads } from '../../kit/hubLive'
import { SAMPLE_DATA, type DemoData } from '../../sample'
import { useDemo } from '../../useDemo'
import PhosphorTerminal from './index'

const GROUPS = ['todos', 'mail', 'week', 'notes', 'prep', 'models', 'workspaces', 'internships', 'status'] as const
const READY = Object.fromEntries(GROUPS.map((g) => [g, 'ready'])) as Loads
const WEDNESDAY = new Date(2026, 11, 16, 9, 0).getTime()

const page = (i: number, over: Partial<LivePage> = {}): LivePage => ({
  id: `notes/p${i}.md`, path: `notes/p${i}.md`, title: `Page ${i}`, folder: i % 2 ? 'This week' : 'Research', edited: 'Mon', md: 'text', loaded: true, state: 'saved', backlinks: [], rev: 1, ...over,
})

function big(): DemoData {
  const base = SAMPLE_DATA.workspaces[0]
  const workspaces = [...SAMPLE_DATA.workspaces, ...[1, 2, 3, 4].map((i) => ({ ...base, id: `zeta${i}` as typeof base.id, nodeId: 90 + i, name: `Zeta ${i}` }))]
  const hubWindows = Object.fromEntries(
    workspaces.map((w, i) => [w.id, Array.from({ length: i === 0 ? 40 : 3 }, (_, k) => ({ id: i * 100 + k, app: 'Chrome', title: `A very long window title ${'x'.repeat(90)} ${k}`, memGb: 0.1, status: 'open' as const, locked: false }))]),
  )
  const per = <T,>(x: T) => Object.fromEntries(workspaces.map((w) => [w.id, x]))
  return {
    ...SAMPLE_DATA,
    workspaces,
    hubWindows: hubWindows as DemoData['hubWindows'],
    savedTabs: per([{ title: 'A tab', site: 'example.com', mode: 'sleep' as const }]) as DemoData['savedTabs'],
    wsLeftOff: per('') as DemoData['wsLeftOff'],
    wsLinks: per([{ label: 'Site', url: 'https://example.com/a', site: 'example.com' }]) as DemoData['wsLinks'],
    todos: Array.from({ length: 60 }, (_, i) => ({ ...SAMPLE_DATA.todos[0], id: `t${i}`, text: `To do ${i}`, urgent: i % 9 === 0 })),
  }
}

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  Element.prototype.scrollIntoView = () => {}
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

type Opts = { live?: boolean; data?: DemoData; loads?: Loads; pages?: LivePage[]; state?: Partial<DemoState>; pick?: () => void }
async function mount(screen: Screen, { live = true, data = emptyData(WEDNESDAY), loads = READY, pages = [], state, pick }: Opts = {}) {
  const snap = { pages, ready: true }
  const notes = { subscribe: () => () => {}, get: () => snap, open: async () => {}, flush: async () => {} }
  const useData = () => {
    const demo = useDemo(screen)
    const s = { ...initialState(screen, data), ...state }
    return { ...demo, state: s, view: viewOf(s), live, loads: live ? loads : undefined, hub: live ? ({ work: {}, notes } as unknown as typeof demo.hub) : undefined }
  }
  await act(async () => root.unmount())
  root = createRoot(host)
  await act(async () =>
    root.render(
      <ToolsContext.Provider value={live ? () => {} : null}>
        <PhosphorTerminal key={screen} initialScreen={screen} embed useData={live ? useData : undefined} style={live ? { id: 'wireframe', label: 'Terminal', pick: pick ?? (() => {}) } : undefined} />
      </ToolsContext.Provider>,
    ),
  )
  return host
}
const buttons = () => [...host.querySelectorAll('button')].map((b) => b.textContent ?? '')
const click = (el: Element | null | undefined) => act(async () => (el as HTMLElement).click())

describe('live Terminal', () => {
  it.each(SCREENS.map((s) => s.id))('%s renders with no data, while loading and with a lot', async (screen) => {
    const cases: Opts[] = [{}, { loads: {} }, { data: big(), pages: Array.from({ length: 200 }, (_, i) => page(i)) }, { data: big(), state: { switcherOpen: true } }]
    for (const o of cases) {
      const el = await mount(screen, o)
      expect(el.querySelector('.pt-main')?.children.length).toBeGreaterThan(0)
      expect(el.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    }
  })

  it('does not call data empty before it loads', async () => {
    const empty = /Nothing urgent|Nothing open here|No mail\.|No more events|Nothing written yet|Nothing due|No windows filed/
    for (const s of SCREENS) expect((await mount(s.id, { loads: {} })).textContent, s.id).not.toMatch(empty)
    expect((await mount('today')).textContent).toMatch(/Nothing urgent/)
  })

  it('has no control that only pretends, and the gallery keeps them', async () => {
    const data = big()
    const gone: [Screen, RegExp][] = [
      ['inbox', /^(Clean|Original)$/],
      ['prep', /^(Mark done|Note|Open ↗|Hint)$/],
      ['notes', /^Check the file$/],
    ]
    for (const [screen, label] of gone) {
      await mount(screen, { data, pages: [page(1)] })
      expect(buttons().filter((b) => label.test(b)), screen).toEqual([])
      await mount(screen, { live: false })
      expect(buttons().filter((b) => label.test(b)).length, screen).toBeGreaterThan(0)
    }
    expect((await mount('workspaces', { data })).textContent).not.toMatch(/Not opened here today|Google Sheet link/)
    expect((await mount('map', { data })).textContent).not.toMatch(/signed in as/)
    await mount('map', { data, state: { switcherOpen: true } })
    await click([...host.querySelectorAll('[role="option"]')].find((b) => b.textContent?.startsWith('Commands')))
    expect(host.querySelector('[role="listbox"]')?.textContent).not.toMatch(/Connect Google|Open Waypoint/)
  })

  it('picks another layout’s theme from the Control panel', async () => {
    const pick = vi.fn()
    await mount('map', { pick })
    await click(host.querySelector('[aria-label="Control"]'))
    const other = STYLES.find((s) => s.id === 'cyber_code')!
    await click(host.querySelector(`[aria-label="Theme: ${other.themes[0].label} (${other.label})"]`))
    expect(pick).toHaveBeenCalledWith('cyber_code', other.themes[0].id)
    expect(buttons()).toContain('Page tools')
    expect(host.textContent).not.toMatch(/Next style/)
  })

  it('counts a Wednesday event as today on a Wednesday', async () => {
    const event = { day: 2, start: 14, end: 15, title: 'Lab meeting', ws: '' as never, kind: 'event' as const }
    const data = { ...emptyData(WEDNESDAY), week: [event] }
    expect((await mount('today', { data })).querySelector('.pt-ev')?.textContent).toContain('Lab meeting')
    expect(host.querySelector('.pt-ahead')?.textContent).not.toContain('No more events today')
    const days = [...(await mount('calendar', { data })).querySelectorAll('.pt-weekday')]
    expect(days.map((x) => x.hasAttribute('data-today'))).toEqual([false, false, true, false, false, false, false])
    expect(days[2].querySelector('.pt-weeknow')).not.toBeNull()
  })

  it('shows both choices for a conflict and never calls an unsaved page saved', async () => {
    for (const state of ['conflict', 'failed'] as const) {
      await mount('notes', { pages: [page(1, { state })] })
      expect(host.querySelector('.pt-window-foot [role="status"]')?.textContent).not.toMatch(/^(Last saved|Saved)/)
    }
    await mount('notes', { pages: [page(1, { state: 'conflict' })] })
    expect(buttons()).toEqual(expect.arrayContaining(['Reload', 'Keep mine']))
  })
})

// @vitest-environment jsdom
// Terminal on the live app's shape of data (`d.live`, `d.hub`, `d.loads`): nothing breaks, nothing only pretends.

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LivePage } from '../../../live/hubNotes'
import { emptyData } from '../../../live/toData'
import { ToolsContext } from '../../../styles/selections'
import { SCREENS, initialState, viewOf, type DemoState, type Screen } from '../../demo'
import type { Loads } from '../../kit/hubLive'
import { SAMPLE_DATA, type DemoData } from '../../sample'
import { openOld } from '../../kit/blank'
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
  openOld(false)
  vi.unstubAllGlobals()
})

type Opts = { more?: object; over?: object; live?: boolean; data?: DemoData; loads?: Loads; pages?: LivePage[]; state?: Partial<DemoState>; pick?: () => void }
async function mount(screen: Screen, { live = true, data = emptyData(WEDNESDAY), loads = READY, pages = [], state, pick, more, over }: Opts = {}) {
  const snap = { pages, ready: true }
  const notes = { subscribe: () => () => {}, get: () => snap, open: async () => {}, flush: async () => {} }
  const useData = () => {
    const demo = useDemo(screen)
    const s = { ...initialState(screen, data), ...state }
    return { ...demo, state: s, view: viewOf(s), live, loads: live ? loads : undefined, hub: live ? ({ work: {}, notes, more } as unknown as typeof demo.hub) : undefined, ...over }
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
    const empty = /No priority to dos|Nothing open here|No mail\.|No more events|Nothing written yet|Nothing due|No windows filed/
    for (const s of SCREENS) expect((await mount(s.id, { loads: {} })).textContent, s.id).not.toMatch(empty)
    expect((await mount('today')).textContent).toMatch(/No priority to dos/)
  })

  it('has no control that only pretends, and the gallery keeps them', async () => {
    const data = big()
    const gone: [Screen, RegExp][] = [
      ['prep', /^(Finish problem|Note|Open ↗)$/],
      ['notes', /^Check the file$/],
    ]
    for (const [screen, label] of gone) {
      openOld(screen === 'notes')
      await mount(screen, { data, pages: [page(1)] })
      expect(buttons().filter((b) => label.test(b)), screen).toEqual([])
      await mount(screen, { live: false })
      expect(buttons().filter((b) => label.test(b)).length, screen).toBeGreaterThan(0)
    }
    openOld(false)
    expect((await mount('workspaces', { data })).textContent).not.toMatch(/Not opened here today/)
    expect((await mount('map', { data })).textContent).not.toMatch(/signed in as/)
    await mount('map', { data, state: { switcherOpen: true } })
    await click([...host.querySelectorAll('[role="option"]')].find((b) => b.textContent?.startsWith('Commands')))
    expect(host.querySelector('[role="listbox"]')?.textContent).not.toMatch(/Connect Google|Open Waypoint/)
  })

  it('picks another design from the dock', async () => {
    const pick = vi.fn()
    await mount('map', { pick })
    await click([...host.querySelectorAll('button')].find((b) => b.textContent === 'Control'))
    await click(host.querySelector<HTMLElement>('[aria-label^="Design: "]'))
    await click([...host.querySelectorAll<HTMLElement>('[role="option"]')].find((b) => b.textContent === 'Terminal'))
    expect(pick).toHaveBeenCalledWith('exchange')
  })

  it('shows every workspace on the All tab, in the same layout, and a name picks one', async () => {
    const tab = (n: number) => host.querySelectorAll<HTMLElement>('.pt-wstabs button')[n]
    const names = () => [...host.querySelectorAll<HTMLElement>('.pt-lot-name')]
    await mount('workspaces', { live: false, data: undefined })
    const cards = host.querySelectorAll('.pt-card').length
    expect(cards).toBeGreaterThan(1)
    expect(names()).toHaveLength(0)
    await click(tab(1))
    expect(names()).toHaveLength(cards)
    expect(host.querySelectorAll('.pt-card')).toHaveLength(cards)
    await act(async () => names()[1].dispatchEvent(new MouseEvent('click', { bubbles: true })) && undefined)
    expect(names()[1].getAttribute('aria-pressed')).toBe('true')
    // The side bar follows the pick, and All stays.
    expect(host.querySelector('.pt-detail h1')?.textContent).toBe(tab(0).textContent)
    await click(tab(0))
    expect(names()).toHaveLength(0)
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
    openOld(true)
    for (const state of ['conflict', 'failed'] as const) {
      await mount('notes', { pages: [page(1, { state })] })
      expect(host.querySelector('.pt-window-foot [role="status"]')?.textContent).not.toMatch(/^(Last saved|Saved)/)
    }
    await mount('notes', { pages: [page(1, { state: 'conflict' })] })
    expect(buttons()).toEqual(expect.arrayContaining(['Reload', 'Keep mine']))
  })
})

/** A stand-in for live/hubMore.ts: a fixed snapshot and spies. */
function fakeMore(over: object = {}) {
  const snap = { threads: {}, problemNotes: {}, commits: {}, sheet: null, ...over }
  return {
    subscribe: () => () => {}, get: () => snap,
    openThread: vi.fn(async () => {}), openProblemNote: vi.fn(async () => {}), readCommit: vi.fn(async () => {}), readSheet: vi.fn(async () => {}),
    linkSheet: vi.fn(async () => true), connectGoogle: vi.fn(async () => {}), sweep: vi.fn(), openLink: vi.fn(), openProblem: vi.fn(), markDone: vi.fn(async () => {}),
  }
}
const named = (name: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === name)
const event = (title: string, over: object = {}) => ({ day: 1, start: 10, end: 11, title, ws: '' as never, kind: 'event' as const, ...over })

describe('live Terminal, build 0.12', () => {
  const NEXT = '2026-12-21'
  const weeks = (state: 'loading' | 'ready' | 'failed') => ({
    ...emptyData(WEDNESDAY),
    otherWeeks: { [NEXT]: { state, events: state === 'ready' ? [event('Far talk', { week: NEXT, place: 'Hall 3', calendar: 'Work' })] : [], allDay: state === 'ready' ? [{ day: 3, title: 'Far holiday' }] : [] } },
  })

  it('shows another week, its all-day events and the picked event’s calendar and place', async () => {
    const data = weeks('ready')
    const el = await mount('calendar', { data, state: { weekOffset: 1, pickedEvent: `${NEXT}:1:10:Far talk` } })
    expect(el.querySelector('.pt-week')?.textContent).toContain('Far talk')
    expect(el.querySelector('.pt-allday')?.textContent).toContain('Far holiday')
    expect(el.querySelector('.pt-event')?.textContent).toContain('Work calendar, Hall 3.')
    expect(el.textContent).not.toMatch(/Only this week|Not shown here|No all-day events|no place given/)
  })

  it('shows other weeks in the month', async () => {
    const el = await mount('calendar', { data: weeks('ready'), state: { calView: 'month' } })
    const grid = el.querySelector('.pt-month-grid')?.textContent
    expect(grid).toContain('Far talk')
    expect(grid).toContain('Far holiday')
  })

  it('says a week is loading or failed, and retries', async () => {
    let el = await mount('calendar', { data: weeks('loading'), state: { weekOffset: 1 } })
    expect(el.textContent).toContain('Loading…')
    expect(el.textContent).not.toContain('No all-day events')
    const reload = vi.fn()
    el = await mount('calendar', { data: weeks('failed'), state: { weekOffset: 1 }, over: { reload } })
    expect(el.textContent).toContain('Couldn’t load this week')
    expect(el.textContent).not.toContain('No all-day events')
    await click(named('Retry'))
    expect(reload).toHaveBeenCalledWith(['week'])
  })

  const mailData = () => ({ ...emptyData(WEDNESDAY), mail: [{ ...SAMPLE_DATA.mail[0], id: 'm1', body: ['preview only'] }], mailSent: { m1: { to: 'me', date: 'today' } } })
  const message = { id: 'x', from_name: 'A', from_addr: 'a@example.com', to: [], date_ms: 1, unread: false, text: 'whole thread text', html: null, attachments: [{ filename: 'a.pdf', size: 10 }] }

  it('shows the whole thread, its counts and Original', async () => {
    const more = fakeMore({ threads: { m1: { state: 'ready', messages: [message] } } })
    const toggleOriginal = vi.fn()
    const el = await mount('inbox', { data: mailData(), more, over: { toggleOriginal } })
    expect(more.openThread).toHaveBeenCalledWith('m1')
    expect(el.querySelector('.kit-mail')?.textContent).toContain('whole thread text')
    expect(el.textContent).not.toContain('preview only')
    expect(el.querySelector('.pt-window-foot')?.textContent).toBe('1 message, 1 attachment')
    await click(named('Original'))
    expect(toggleOriginal).toHaveBeenCalled()
    await mount('inbox', { data: mailData(), more, state: { switcherOpen: true } })
    await click([...host.querySelectorAll('[role="option"]')].find((b) => b.textContent?.startsWith('Inbox')))
    expect(host.querySelector('.pt-acts')?.textContent).toContain('Original')
  })

  const prepData = () => ({
    ...emptyData(WEDNESDAY),
    reviews: [{ problem: 'Two Sum', pattern: 'Arrays', due: 'Today', step: 1, slug: 'two-sum', hasNote: true }],
    patterns: [{ name: 'Tries', solved: 0, total: 0, confidence: null, lastMs: null, weak: true }, { name: 'Graphs', solved: 3, total: 19, confidence: 2.5, lastMs: WEDNESDAY, weak: false }],
  })

  it('has totals, Open, Mark done, the note and Hint in Prep', async () => {
    const more = fakeMore({ problemNotes: { 'two-sum': { state: 'ready', note: { title: 'Two Sum', number: 1, category: null, done: false, body: 'note body' } } } })
    const reviewResult = vi.fn()
    const el = await mount('prep', { data: prepData(), more, over: { reviewResult } })
    expect(el.textContent).toContain('3 of 19 solved, weakest pattern first')
    expect(el.textContent).toContain('no problems yet, confidence not rated yet, not practiced yet')
    expect(el.innerHTML).not.toMatch(/NaN|Infinity/)
    await click(named('Open ↗'))
    expect(more.openProblem).toHaveBeenCalledWith('two-sum')
    await click(named('Finish problem'))
    expect(more.markDone).toHaveBeenCalledWith('two-sum')
    await click(named('Note'))
    expect(el.querySelector('.pt-notecard')?.textContent).toContain('note body')
    await click(named('Log review'))
    await click(named('Needed a hint'))
    await click(named('Save'))
    expect(reviewResult).toHaveBeenCalledWith('Two Sum', 'Hint', 3)
    await mount('prep', { data: { ...prepData(), reviews: [{ ...prepData().reviews[0], hasNote: false }] }, more })
    expect(buttons()).not.toContain('Note')
  })

  it('counts what write-back would mark', async () => {
    const data = { ...emptyData(WEDNESDAY), prepSync: { vault: '', folder: '', wouldMarkDone: ['A', 'B'] } }
    expect((await mount('prep', { data })).textContent).toContain('Reading now would mark 2 done')
  })

  it('shows left-off times and only saves a Sheet link', async () => {
    const data = { ...big(), wsTimes: { internships: { opened: 'Mon', closed: 'Tue' } } as never }
    const more = fakeMore({ sheet: { linked: true, gid: 1, connected: true, allowed: true } })
    const el = await mount('workspaces', { data, more, state: { wsIndex: data.workspaces.findIndex((w) => w.id === 'internships') } })
    expect(el.textContent).toContain('Written Tue')
    expect(el.textContent).toContain('Opened Mon, closed Tue.')
    expect(el.textContent).toContain('Google Sheet link, linked')
    const label = [...el.querySelectorAll('label')].find((l) => l.textContent?.startsWith('Google Sheet'))!
    expect((el.querySelector(`[id="${label.htmlFor}"]`) as HTMLInputElement).value).toBe('')
  })

  it('has calls and spend per account, and the last commit', async () => {
    const data = { ...emptyData(WEDNESDAY), accounts: [{ name: 'Anthropic API', via: 'api', connected: true, note: '', today: { calls: 2, tokensK: 1.5, usd: 0.25 } }], apiUsdToday: 0.25 }
    const el = await mount('models', { data })
    expect(el.textContent).toContain('2 calls, 1.5K, $0.25')
    expect(el.textContent).toContain('API spend today $0.25')
    const p = page(1)
    openOld(true)
    expect((await mount('notes', { pages: [p], more: fakeMore({ commits: { [p.path]: WEDNESDAY - 3 * 864e5 } }) })).textContent).toContain('Committed 3 days ago')
  })

  it('offers Connect Google and the sweep in Search', async () => {
    const more = fakeMore()
    await mount('map', { more, state: { switcherOpen: true } })
    await click([...host.querySelectorAll('[role="option"]')].find((b) => b.textContent?.startsWith('Commands')))
    const option = (name: string) => [...host.querySelectorAll('[role="option"]')].find((b) => b.textContent?.startsWith(name))
    await click(option('Connect Google'))
    expect(more.connectGoogle).toHaveBeenCalled()
  })

  it('says old data once, with a Retry', async () => {
    const reload = vi.fn()
    const old = { at: WEDNESDAY - 8 * 60_000, failed: true }
    const el = await mount('today', { over: { fresh: { todos: old, week: old }, reload } })
    expect(el.textContent?.match(/Updated 8 min ago/g)).toHaveLength(1)
    await click(named('Retry'))
    expect(reload).toHaveBeenCalledWith(['todos', 'week'])
  })

  it('never calls a list that failed to load empty', async () => {
    const failed = Object.fromEntries(GROUPS.map((g) => [g, 'failed'])) as Loads
    for (const s of SCREENS) {
      const el = await mount(s.id, { loads: failed })
      expect(el.textContent, s.id).not.toMatch(/No priority to dos|Nothing open here|No mail\.|No more events|Nothing due|No all-day events|No windows filed/)
    }
  })
})

// @vitest-environment jsdom
// Build 0.11 (ST-C2): Cyber on real data. Live it shows no fake, says what is still loading, and holds any amount.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { emptyData } from '../../../live/toData'
import { ToolsContext } from '../../../styles/selections'
import { SCREENS, type Screen } from '../../demo'
import type { LiveHub, Loads } from '../../kit/hubLive'
import { SAMPLE_DATA, type DemoData } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo } from '../../useDemo'
import CyberMono from './index'

const WED = new Date(2026, 11, 23, 9).getTime()
const GROUPS = ['workspaces', 'todos', 'mail', 'week', 'notes', 'prep', 'models', 'status', 'internships'] as const
const READY = Object.fromEntries(GROUPS.map((g) => [g, 'ready'])) as Loads

type LivePage = ReturnType<LiveHub['notes']['get']>['pages'][number]
const page = (i: number, state: LivePage['state'] = 'saved'): LivePage => ({
  id: `p${i}.md`, path: `p${i}.md`, title: `Page ${i}`, folder: i % 2 ? 'Research' : 'This week', edited: 'Mon', md: 'A line', loaded: true, state, backlinks: [], rev: 1,
})

function hubOf(pages: LivePage[]): LiveHub {
  const snap = { pages, ready: true }
  const notes = { subscribe: () => () => {}, get: () => snap, open: async () => {}, flush: async () => {}, save: () => {} }
  return { work: {}, notes } as unknown as LiveHub
}

let root: Root | null = null
let host: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {
    IS_REACT_ACT_ENVIRONMENT: true,
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
  })
  Element.prototype.scrollIntoView = () => {}
})
afterEach(async () => {
  await act(async () => root?.unmount())
  root = null
  host.remove()
})

type Opts = { data?: DemoData; loads?: Loads; live?: boolean; pages?: LivePage[]; style?: VariantProps['style']; more?: object; over?: object }
async function show(screen: Screen, { data = emptyData(WED), loads = READY, live = true, pages = [], style, more, over }: Opts = {}) {
  if (root) {
    await act(async () => root?.unmount())
    host.remove()
  }
  const hub = { ...hubOf(pages), ...(more ? { more: more as LiveHub['more'] } : {}) }
  const useData = () => {
    const d = useDemo(screen, data)
    return live ? { ...d, live: true, hub, loads, ...over } : d
  }
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () =>
    root!.render(
      <ToolsContext.Provider value={() => {}}>
        <CyberMono initialScreen={screen} embed={false} useData={useData} style={style} theme="mono" onTheme={() => {}} />
      </ToolsContext.Provider>,
    ),
  )
  return host
}
const buttons = () => [...host.querySelectorAll('button, a')].map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim() ?? '')
const click = async (name: string) => {
  const b = [...host.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') ?? x.textContent?.trim()) === name)
  expect(b, name).toBeDefined()
  await act(async () => b!.click())
}

/** Through the Calendar's picker: what it lists, in turn. */
const pickWeek = async (...names: string[]) => {
  await act(async () => (host.querySelector('[data-weekpick] > button') as HTMLButtonElement).click())
  for (const n of names) await click(n)
  expect(host.querySelector('.wk-pop')).toBeNull()
}

function bigData(): DemoData {
  const ids = ['research', 'academic', 'internships', 'realtorch', 'prep', 'zeta1', 'zeta2', 'zeta3', 'zeta4']
  const long = 'A very long window title that keeps going '.repeat(4)
  const windows = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, app: 'Google Chrome', title: `${long}${i}`, memGb: 0.25, status: 'open' as const, locked: false }))
  return {
    ...emptyData(WED),
    workspaces: ids.map((id, i) => ({ nodeId: i + 1, id, name: id, short: id.slice(0, 3), sub: '', memGb: 1, windows: [] })),
    hubWindows: Object.fromEntries(ids.map((id, i) => [id, windows.filter((_, k) => k % 9 === i)])) as DemoData['hubWindows'],
    todos: Array.from({ length: 60 }, (_, i) => ({ id: String(i + 1), text: `To do ${i + 1}`, ws: ids[i % 9], length: '', when: 'Late 2d', urgent: false, done: false })),
  }
}

describe('Cyber on real data', () => {
  it('renders all eight pages with no data, while loading and with a lot of data', async () => {
    const cases: Opts[] = [{}, { loads: {} }, { data: bigData(), pages: Array.from({ length: 200 }, (_, i) => page(i)) }]
    for (const o of cases)
      for (const s of SCREENS) {
        const html = (await show(s.id, o)).innerHTML
        expect(html, s.id).toContain('cm-root')
        expect(/.{80}(NaN|undefined|Infinity).{40}/.exec(html.replace(/<(style|svg)[\s\S]*?<\/\1>/g, ''))?.[0], s.id).toBeUndefined()
      }
  })

  it('says it is loading rather than empty', async () => {
    for (const [screen, empty] of [['notes', 'Nothing written yet'], ['inbox', 'No mail'], ['today', 'Nothing to do'], ['models', 'No accounts']] as const) {
      const text = (await show(screen, { loads: {} })).textContent
      expect(text, screen).toContain('Loading')
      expect(text, screen).not.toContain(empty)
    }
    expect((await show('inbox', { loads: { mail: 'failed' } })).textContent).toContain('Could not load mail')
  })

  it('hides the fakes live and keeps them in the gallery', async () => {
    const fakes: [Screen, string[]][] = [
      ['today', ['signed in as']],
      ['inbox', ['signed in as', 'Load images', 'No attachments']],
      ['calendar', ['no place given', 'Not shown here']],
      ['prep', ['Finish problem', 'Open ↗']],
      ['notes', ['Check the file', 'Committed']],
      ['models', ['$0']],
      ['workspaces', ['Last opened', 'Last closed', 'Google Sheet link']],
    ]
    for (const [screen, words] of fakes) {
      const live = (await show(screen, { data: { ...SAMPLE_DATA, now: WED }, pages: [page(1)] })).innerHTML
      for (const w of words) expect(live, `live ${screen}: ${w}`).not.toContain(w)
    }
    for (const [screen, word] of [['today', 'signed in as'], ['inbox', '>Original<'], ['prep', 'Finish problem'], ['notes', 'Check the file'], ['workspaces', 'Last opened']] as const)
      expect((await show(screen, { live: false, data: SAMPLE_DATA })).innerHTML, `gallery ${screen}`).toContain(word)
  })

  it('picks another design from the dock', async () => {
    const pick = vi.fn()
    await show('today', { style: { id: 'cyber' as never, label: 'Cyber', pick } })
    await click('Control')
    await act(async () => host.querySelector<HTMLElement>('[aria-label^="Design: "]')!.click())
    await act(async () => [...host.querySelectorAll<HTMLElement>('[role="option"]')].find((o) => o.textContent === 'Code terminal')!.click())
    expect(pick).toHaveBeenCalledWith('code_editor')
  })

  it("counts a Wednesday's event as today on a Wednesday", async () => {
    const ev = (day: number, title: string) => ({ day, start: 14, end: 15, title, ws: '', kind: 'event' as const })
    await show('today', { data: { ...emptyData(WED), week: [ev(0, 'Monday thing'), ev(2, 'Wednesday thing')] } })
    const tape = host.querySelector('.cm-track')!.textContent
    expect(tape).toContain('Wednesday thing')
    expect(tape).not.toContain('Monday thing')
  })

  it('shows both ways out of a conflict at once', async () => {
    await show('notes', { pages: [page(1, 'conflict')] })
    expect(host.textContent).toContain('The file changed outside Waypoint')
    expect(buttons()).toEqual(expect.arrayContaining(['Reload', 'Keep mine']))
  })
})

/** The on-demand half of the hub, with what was read already there. */
function moreOf(part: object = {}) {
  const snap = { threads: {}, problemNotes: {}, commits: {}, sheet: null, ...part }
  return {
    subscribe: () => () => {},
    get: () => snap,
    openThread: vi.fn(async () => {}),
    openProblemNote: vi.fn(async () => {}),
    readCommit: vi.fn(async () => {}),
    readSheet: vi.fn(async () => {}),
    linkSheet: vi.fn(async () => true),
    openProblem: vi.fn(),
    openLink: vi.fn(),
    markDone: vi.fn(async () => {}),
    connectGoogle: vi.fn(async () => {}),
    sweep: vi.fn(),
  }
}

describe('Cyber on real data, the shared parts', () => {
  const timed = (day: number, title: string, week?: string) => ({ day, start: 14, end: 15, title, ws: '', kind: 'event' as const, ...(week ? { week, place: 'Room 9', calendar: 'Work' } : {}) })
  const next = (state: 'loading' | 'ready' | 'failed'): DemoData => ({
    ...emptyData(WED),
    otherWeeks: {
      '2026-12-28': { state, events: state === 'ready' ? [timed(2, 'Later thing', '2026-12-28')] : [], allDay: state === 'ready' ? [{ day: 0, title: 'Holiday' }] : [] },
    },
  })

  it('shows another week and the month with their events', async () => {
    await show('calendar', { data: next('ready') })
    await pickWeek('Week, December 28')
    expect(host.querySelector('.cm-wk')!.textContent).toContain('Later thing')
    expect(host.querySelector('.cm-wk-all')!.textContent).toContain('Holiday')
    await act(async () => (host.querySelector('.cm-blk') as HTMLButtonElement).click())
    expect(host.querySelector('.cm-event')!.textContent).toContain('Work calendar, Room 9')
    await click('Month')
    await pickWeek('Next month', 'Open January')
    expect(host.querySelector('.cm-cal h1')!.textContent).toContain('January')
    await pickWeek('Previous month', 'Open December')
    expect(host.querySelector('.cm-mo')!.textContent).toContain('Later thing')
    expect(host.querySelector('.cm-mo')!.textContent).toContain('Holiday')
  })

  it('says a week is loading or could not be loaded, with a Retry', async () => {
    await show('calendar', { data: next('loading') })
    await pickWeek('Week, December 28')
    expect(host.textContent).toContain('Loading events')
    expect(host.textContent).not.toContain('No all-day events')
    const reload = vi.fn(async () => {})
    await show('calendar', { data: next('failed'), over: { reload } })
    await pickWeek('Week, December 28')
    expect(host.textContent).toContain("Couldn't load this week")
    expect(host.textContent).not.toContain('No all-day events')
    await click('Retry')
    expect(reload).toHaveBeenCalledWith(['week'])
  })

  it('shows the whole thread and the original', async () => {
    const message = { id: 'x1', from_name: 'Ada', from_addr: 'ada@example.com', to: [], date_ms: WED, unread: false, text: 'The whole body', html: null, attachments: [{ filename: 'a.pdf', size: 10 }] }
    const data: DemoData = { ...emptyData(WED), mail: [{ id: 't1', from: 'Ada', subject: 'Hello', age: '1h', needsReply: false, ws: '', body: ['Snippet only'], suggested: '' }], mailSent: { t1: { to: '', date: 'Wed' } } }
    const more = moreOf({ threads: { t1: { state: 'ready', messages: [message] } } })
    await show('inbox', { data, more })
    expect(more.openThread).toHaveBeenCalledWith('t1')
    expect(host.querySelector('.cm-letter')!.textContent).toContain('The whole body')
    expect(host.textContent).not.toContain('Snippet only')
    expect(host.textContent).toContain('1 message, 1 attachment')
    await click('Original')
    expect(host.querySelector('.cm-letter iframe')).not.toBeNull()
  })

  it('offers Hint, opens and marks a problem, and copes with a pattern of no problems', async () => {
    const reviewResult = vi.fn()
    const data: DemoData = {
      ...emptyData(WED),
      reviews: [{ problem: 'Two Sum', pattern: 'Arrays', due: 'Today', step: 1, slug: 'two-sum', hasNote: false }],
      patterns: [{ name: 'Tries', solved: 0, total: 0, confidence: null, lastMs: null, weak: false }],
    }
    const more = moreOf()
    await show('prep', { data, more, over: { reviewResult } })
    expect(host.textContent).toContain('no problems yet')
    expect(host.innerHTML).not.toContain('NaN')
    expect(buttons()).not.toContain('Note')
    await click('Open ↗')
    expect(more.openProblem).toHaveBeenCalledWith('two-sum')
    await click('Finish problem')
    expect(more.markDone).toHaveBeenCalledWith('two-sum')
    await click('Log review')
    const form = host.querySelector('.cm-reviewform')!
    for (const name of ['Needed a hint', 'Save']) await act(async () => [...form.querySelectorAll('button')].find((b) => b.textContent === name)!.click())
    expect(reviewResult).toHaveBeenCalledWith('Two Sum', 'Hint', 3)
  })

  it('dates old data and asks again', async () => {
    const reload = vi.fn(async () => {})
    await show('inbox', { over: { reload, fresh: { mail: { at: WED - 8 * 60_000, failed: true } } } })
    expect(host.textContent).toContain('Updated 8 min ago')
    await click('Retry')
    expect(reload).toHaveBeenCalledWith(['mail'])
  })

  it('does not call a list empty when it failed to load', async () => {
    for (const [screen, group, empty] of [['prep', 'prep', 'Nothing due'], ['today', 'todos', 'Nothing to do'], ['workspaces', 'workspaces', 'No saved tabs']] as const) {
      const text = (await show(screen, { data: bigData(), loads: { ...READY, [group]: 'failed' }, ...(screen === 'today' ? { data: emptyData(WED) } : {}) })).textContent
      expect(text, screen).toContain('Could not load')
      expect(text, screen).not.toContain(empty)
    }
  })

  it('never shows the Sheet link and clears the field once saved', async () => {
    const more = moreOf({ sheet: { linked: true, gid: 1, connected: true, allowed: true } })
    const data: DemoData = { ...emptyData(WED), workspaces: [{ nodeId: 1, id: 'internships', name: 'Internships', short: 'int', sub: '', memGb: 0, windows: [] }] }
    await show('workspaces', { data, more })
    expect(host.textContent).toContain('Google Sheet link, linked')
    const label = [...host.querySelectorAll('label')].find((l) => l.textContent?.startsWith('Google Sheet link'))!
    const input = (label.htmlFor ? document.getElementById(label.htmlFor) : label.parentElement!.querySelector('input')) as HTMLInputElement
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      set.call(input, 'https://docs.google.com/spreadsheets/d/abc')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => input.closest('form')!.requestSubmit())
    expect(more.linkSheet).toHaveBeenCalledWith('https://docs.google.com/spreadsheets/d/abc')
    expect(input.value).toBe('')
  })
})

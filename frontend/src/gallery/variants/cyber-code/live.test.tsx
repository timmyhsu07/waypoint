// @vitest-environment jsdom
// Build 0.11 (ST-C3): Cyber code on live-shaped data. Synthetic names only.

import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { emptyData } from '../../../live/toData'
import { ToolsContext } from '../../../styles/selections'
import { SCREENS, type Screen } from '../../demo'
import type { NotesStore } from '../../../live/hubNotes'
import type { DemoData } from '../../sample'
import { useDemo } from '../../useDemo'
import { helpLines } from './commands'
import { tagsOf } from './ctx'
import CyberCode from './index'

// A Wednesday at noon.
const NOW = new Date(2026, 11, 23, 12, 0).getTime()
const LONG = 'A very long window title that goes on and on well past the width of any box on this screen'
const FIXED = ['research', 'academic', 'internships', 'realtorch', 'prep']
const IDS = [...FIXED, 'zeta-one', 'zeta-two', 'zeta-three', 'zeta-four']
const PAGES = 200

type NotePage = ReturnType<NotesStore['get']>['pages'][number]
const page = (i: number, more: Partial<NotePage> = {}): NotePage => ({
  id: `p${i}.md`, path: `p${i}.md`, title: `Synthetic page ${i}`, folder: i % 2 ? 'Research' : 'misc', edited: 'Mon', md: `# Synthetic page ${i}`, loaded: true, state: 'saved', backlinks: [], rev: 1, ...more,
})

function big(): DemoData {
  const d = emptyData(NOW)
  const name = (id: string) => `${id[0].toUpperCase()}${id.slice(1)}`
  d.workspaces = IDS.map((id, i) => ({ nodeId: i + 1, id: id as DemoData['workspaces'][number]['id'], name: name(id), short: id.slice(0, 3).toUpperCase(), sub: '', memGb: 0, windows: [] }))
  const wins = {} as NonNullable<DemoData['hubWindows']> & Record<string, NonNullable<DemoData['hubWindows']>['research']>
  d.hubWindows = wins
  for (let i = 0; i < 40; i++) (wins[IDS[i % 9]] ??= []).push({ id: i + 1, app: 'Chrome', title: `${LONG} ${i}`, memGb: 0.3, status: (['open', 'asleep', 'closed'] as const)[i % 3], locked: i % 7 === 0 })
  d.todos = Array.from({ length: 60 }, (_, i) => ({ id: String(i + 1), text: `Synthetic to do ${i + 1}`, ws: IDS[i % 9] as DemoData['todos'][number]['ws'], length: '30m', when: ['Today', 'Fri', 'Late 2d', 'No date'][i % 4], urgent: false, done: false }))
  d.week = [{ day: 2, start: 14, end: 15, title: 'Synthetic seminar', ws: '' as DemoData['week'][number]['ws'], kind: 'event' }]
  d.events = d.week
  d.weekDays = ['Mon 21', 'Tue 22', 'Wed 23', 'Thu 24', 'Fri 25', 'Sat 26', 'Sun 27']
  d.mail = [{ id: 'm1', from: 'Synthetic Sender', subject: 'Synthetic subject', age: '3h', needsReply: false, unread: true, ws: '' as DemoData['mail'][number]['ws'], body: ['A preview.'], suggested: '' }]
  d.mailSent = { m1: { to: '', date: 'Wed 23 Dec, 9 AM' } }
  d.savedTabs = { research: [{ title: 'Synthetic tab', site: 'example.org', mode: 'sleep' }] } as unknown as DemoData['savedTabs']
  d.wsLinks = { research: [{ label: 'Docs', url: 'example.org/docs', site: 'example.org' }] } as unknown as DemoData['wsLinks']
  d.reviews = [{ problem: 'Two Sum', pattern: 'Arrays', due: 'Today', step: 1 }]
  d.attempts = [{ day: 'Mon', problem: 'Two Sum', result: 'Accepted', tries: 1 }]
  d.patterns = [{ name: 'Arrays', solved: 3, total: 3 }]
  return d
}

const none = () => () => {}
function store(pages: NotePage[]): NotesStore {
  const snap = { pages, ready: true }
  return { subscribe: none(), get: () => snap, open: async () => {}, flush: async () => {} } as unknown as NotesStore
}

type Setup = { data: DemoData; loads?: Record<string, 'ready' | 'failed'>; pages?: NotePage[] }
const READY = Object.fromEntries(['workspaces', 'todos', 'mail', 'week', 'notes', 'prep', 'models', 'status', 'internships', 'tracks', 'timer'].map((g) => [g, 'ready' as const]))

function liveData({ data, loads = READY, pages = [] }: Setup) {
  const hub = { work: {} as never, notes: store(pages) }
  return function useData(screen: Screen) {
    const d = useDemo(screen, data)
    return { ...d, live: true as boolean, loads, hub }
  }
}

let root: Root | null = null
let box: HTMLElement
beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Element.prototype.scrollIntoView = () => {}
})
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
})

type Extra = { style?: Parameters<typeof CyberCode>[0]['style'] }
function mount(screen: Screen, setup: Setup | null, extra: Extra = {}) {
  act(() => root?.unmount())
  document.body.innerHTML = ''
  box = document.body.appendChild(document.createElement('div'))
  root = createRoot(box)
  const app = createElement(CyberCode, { initialScreen: screen, embed: true, ...(setup ? { useData: liveData(setup) } : {}), ...extra })
  act(() => root!.render(createElement(ToolsContext.Provider, { value: () => {} }, app)))
  return box
}
const buttons = () => [...box.querySelectorAll('button')]
const button = (name: string | RegExp) =>
  buttons().find((b) => [b.getAttribute('aria-label'), b.textContent?.replace(/^[▸↵] ?/, '').trim()].some((t) => !!t && (typeof name === 'string' ? t === name : name.test(t))))
const click = (b: Element | undefined) => {
  expect(b).toBeDefined()
  act(() => void (b as HTMLElement).click())
}
function type(line: string) {
  const input = box.querySelector<HTMLInputElement>('#cc-cli')!
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, line)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  act(() => void input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
}

describe('every page renders live', () => {
  const sets: [string, Setup][] = [
    ['no data', { data: emptyData(NOW) }],
    ['loading', { data: emptyData(NOW), loads: {} }],
    ['failed', { data: emptyData(NOW), loads: Object.fromEntries(Object.keys(READY).map((g) => [g, 'failed' as const])) }],
    ['big data', { data: big(), pages: Array.from({ length: PAGES }, (_, i) => page(i)) }],
  ]
  for (const [label, setup] of sets) {
    it(label, () => {
      for (const s of SCREENS) {
        const el = mount(s.id, setup)
        expect(el.querySelector('.cc-main')?.children.length, s.id).toBeGreaterThan(0)
        expect(el.textContent, s.id).not.toMatch(/NaN|undefined|Infinity/)
      }
    })
  }

  it('calls nothing empty while it loads', () => {
    const empty = /nothing due|no mail|no pages yet|nothing to review|no attempts yet|no workspaces|nothing else today|no accounts/
    for (const s of SCREENS) expect(mount(s.id, { data: emptyData(NOW), loads: {} }).textContent, s.id).not.toMatch(empty)
    expect(mount('inbox', { data: emptyData(NOW) }).textContent).toContain('no mail')
  })

  it('shows the big lists whole', () => {
    const setup = { data: big(), pages: Array.from({ length: PAGES }, (_, i) => page(i)) }
    expect(mount('today', setup).querySelectorAll('.cc-todos .cc-tline')).toHaveLength(60)
    expect(mount('notes', setup).querySelectorAll('.cc-lib .cc-line.row')).toHaveLength(PAGES)
    expect(mount('workspaces', setup).querySelectorAll('.cc-block')).toHaveLength(9)
    const map = mount('map', setup)
    expect(map.querySelectorAll('.cc-ws')).toHaveLength(9)
    expect(map.querySelector<HTMLElement>('[data-ws="zeta-one"]')?.style.getPropertyValue('--c')).toBe('var(--fg)')
  })

  it('gives two workspaces that start alike different tags', () => {
    const list = [{ id: 'zeta-one', name: 'Zeta one', index: 0 }, { id: 'zeta-two', name: 'Zeta two', index: 1 }]
    expect(tagsOf(list, ['ZET', 'ZET'])).toEqual({ 'zeta-one': 'zet', 'zeta-two': 'zeta-two' })
  })
})

describe('no fakes live', () => {
  const setup = (): Setup => ({ data: big(), pages: [page(1)] })
  const text = (screen: Screen, live: boolean) => mount(screen, live ? setup() : null).textContent ?? ''

  it.each<[Screen, string]>([
    ['today', 'signed in as'],
    ['today', 'no all-day events'],
    ['inbox', '1 message'],
    ['inbox', 'ORIGINAL'],
    ['inbox', 'attached'],
    ['notes', 'check file'],
    ['prep', 'mark done'],
    ['prep', 'hint'],
    ['workspaces', 'not opened today'],
  ])('%s: "%s" is in the gallery only', (screen, words) => {
    expect(text(screen, false)).toContain(words)
    expect(text(screen, true)).not.toContain(words)
  })

  it('search and help leave out what the app cannot do', () => {
    for (const live of [true, false]) {
      mount('today', live ? setup() : null)
      click(button(/^Search/))
      click([...box.querySelectorAll('[role="option"]')].find((x) => x.textContent?.startsWith('Commands')))
      const rows = box.querySelector('[role="listbox"]')!.textContent!
      for (const gone of ['Connect Google', 'Sweep all Spaces', 'Open Waypoint']) expect(rows.includes(gone), gone).toBe(!live)
      expect(rows).toContain('Google Calendar')
    }
    for (const gone of ['sweep', 'waypoint', 'sheet <link>', 'original, clean']) {
      expect(helpLines().join('\n')).toContain(gone)
      expect(helpLines(true).join('\n')).not.toContain(gone)
    }
  })

  it('refuses a hidden command typed by hand, and never claims a save', () => {
    mount('notes', setup())
    type('sweep')
    expect(box.querySelector('.cc-foot [role="status"]')!.textContent).toContain('Page tools')
    type('page save')
    expect(box.querySelector('.cc-foot')!.textContent).not.toContain('Saved')
  })

  it('opens a website link with https, and shows no Sheet field', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    mount('workspaces', setup())
    click(button(/^Docs/))
    expect(open).toHaveBeenCalledWith('https://example.org/docs', '_blank', 'noopener')
    type('ws int')
    expect(box.querySelector('[aria-label="Google Sheet link"]')).toBeNull()
    mount('workspaces', null)
    type('ws int')
    expect(box.querySelector('[aria-label="Google Sheet link"]')).not.toBeNull()
    open.mockRestore()
  })
})

describe('live behaviour', () => {
  it('picks another layout theme from the panel', () => {
    const pick = vi.fn()
    mount('today', { data: emptyData(NOW) }, { style: { id: 'cyber_code', label: 'Cyber code', pick } })
    click(button('Control [+]'))
    const other = buttons().find((b) => /^Theme: .*\((?!Cyber code)/.test(b.getAttribute('aria-label') ?? ''))
    click(other)
    expect(pick).toHaveBeenCalledTimes(1)
    expect(pick.mock.calls[0][0]).not.toBe('cyber_code')
    expect(button('Page tools')).toBeDefined()
    expect(box.querySelector('.cc-pop')!.textContent).not.toContain('Next:')
  })

  it('counts an event on Wednesday as today on a Wednesday', () => {
    const today = mount('today', { data: big() })
    expect(today.querySelector('.cc-tape .ev')?.textContent).toContain('Synthetic seminar')
    expect(today.querySelector('.cc-load [data-today]')?.textContent).toContain('wed')
    expect(mount('map', { data: big() }).querySelector('.cc-events')?.textContent).toContain('Synthetic seminar')
    expect(mount('calendar', { data: big() }).querySelector('.cc-weekrows li[data-today]')?.getAttribute('aria-label')).toBe('Wednesday, December 23')
  })

  it('numbers to dos that arrive after the first paint', () => {
    const first = emptyData(NOW)
    const later = big()
    const loaded = { data: first }
    const hub = { work: {} as never, notes: store([]) }
    let load = () => {}
    const useData = (screen: Screen) => {
      const d = useDemo(screen, loaded.data)
      load = () => d.act({ type: 'data', data: { todos: later.todos, workspaces: later.workspaces }, fresh: true })
      return { ...d, live: true as boolean, loads: READY, hub }
    }
    box = document.body.appendChild(document.createElement('div'))
    root = createRoot(box)
    act(() => root!.render(createElement(CyberCode, { initialScreen: 'today', embed: true, useData })))
    act(() => load())
    expect(box.querySelectorAll('.cc-todos .cc-tline')).toHaveLength(60)
  })

  it('offers both ways out of a conflict at once, and says a failed save is not saved', () => {
    mount('notes', { data: emptyData(NOW), pages: [page(1, { state: 'conflict' })] })
    expect(button('reload')).toBeDefined()
    expect(button('keep mine')).toBeDefined()
    expect(mount('notes', { data: emptyData(NOW), pages: [page(1, { state: 'failed' })] }).textContent).toContain('not saved yet')
  })

  it('shows a loading line, not an editor, until the page is read', () => {
    const el = mount('notes', { data: emptyData(NOW), pages: [page(1, { loaded: false, md: '' })] })
    expect(el.querySelector('textarea')).toBeNull()
    expect(el.textContent).toContain('loading page')
    expect(el.textContent).not.toContain('nothing written yet')
  })
})

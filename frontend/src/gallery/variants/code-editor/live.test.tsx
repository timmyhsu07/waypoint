// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { initialState, viewOf, type Screen } from '../../demo'
import { SAMPLE_DATA, type DemoData } from '../../sample'
import type { LivePage } from '../../../live/hubNotes'
import { openOld } from '../../kit/blank'
import { useDemo } from '../../useDemo'
import CodeEditor from './index'
import { BW, addedPlace, mapLayout } from './map'

const base = SAMPLE_DATA.workspaces[0]
const extra = (n: number) => Array.from({ length: n }, (_, i) => ({ ...base, id: `w${i + 1}`, name: `Zeta ${i + 1}` }))
const rect = (id: string, p: Record<string, [number, number]>, h: (id: string) => number) => ({ x: p[id][0], y: p[id][1], w: BW, h: h(id) })
const hit = (a: ReturnType<typeof rect>, b: ReturnType<typeof rect>) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

describe('DEC3: added workspaces get a free place', () => {
  it('addedPlace goes left to right, then down', () => {
    expect(addedPlace(0, 30)).toEqual([1, 30])
    expect(addedPlace(1, 30)).toEqual([47, 30])
    expect(addedPlace(2, 30, [8, 8])).toEqual([1, 39])
    expect(addedPlace(4, 30, [8, 8, 8, 8])).toEqual([1, 48])
  })

  for (let n = 1; n <= 6; n++) {
    it(`${n} added: none over a fixed box or each other`, () => {
      const fixed = SAMPLE_DATA.workspaces.map((w) => w.id)
      const ids = [...fixed, ...extra(n).map((w) => w.id)]
      const lay = mapLayout(ids)
      const rects = ids.map((id) => rect(id, lay.pos, lay.h))
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(hit(rects[i], rects[j]), `${ids[i]} vs ${ids[j]}`).toBe(false)
    })
  }
})

describe('live app', () => {
  const data = { ...SAMPLE_DATA, workspaces: [...SAMPLE_DATA.workspaces, ...extra(4)] }
  const run = (props: Record<string, unknown>, live = true, screen: Screen = 'map') => {
    const useData = () => { const s = initialState(screen, data); return { ...useDemo(screen), live, state: s, view: viewOf(s) } as unknown as ReturnType<typeof useDemo> }
    return renderToString(createElement(CodeEditor, { initialScreen: screen, embed: false, useData, ...props }))
  }

  it('keeps demo actions, simulated saves and placeholder status out of live pages', () => {
    const map = run({})
    expect(map).not.toMatch(/tim@gmail|google synced|by job|sweep all spaces|park prep, sleep/)
    openOld(true)
    expect(run({}, true, 'notes')).not.toMatch(/<textarea|delete page|New page title|data-act="chk:/)
    openOld(false)
    expect(run({}, true, 'today')).not.toMatch(/data-act="(edit|del):/)
    expect(run({}, true, 'workspaces')).not.toMatch(/last_opened|last_closed|data-act="tabopen:/)
    expect(run({}, true, 'inbox')).not.toContain('data-act="original"')
    expect(run({}, false, 'notes')).toContain('<textarea')
  })

  it('shows a place for each of 9 workspaces', () => {
    expect(data.workspaces).toHaveLength(9)
    const html = run({})
    for (const w of data.workspaces) expect(html.match(/data-act="[^"]*"/g)?.join('|') ?? '', w.name).toContain(`data-act="box:${w.id}"`)
  })
})

class RO { observe() {} unobserve() {} disconnect() {} }

/** A notes store that only records: pages are set by hand, nothing is written. */
function fakeNotes(pages: Partial<LivePage>[] = []) {
  const make = (p: Partial<LivePage>): LivePage => ({ id: p.path!, path: p.path!, title: p.path!, folder: 'This week', edited: '', md: '', loaded: true, state: 'saved', backlinks: [], rev: 1, ...p })
  let snap = { pages: pages.map(make), ready: true }
  const subs = new Set<() => void>()
  const store = {
    subscribe: (f: () => void) => (subs.add(f), () => void subs.delete(f)),
    get: () => snap,
    open: vi.fn(async () => {}),
    save: vi.fn((path: string, md: string, _rev: number) => set(path, { md })),
    reload: vi.fn(async () => {}),
    keepMine: vi.fn(),
    flush: vi.fn(async () => {}),
    create: vi.fn(async () => true),
    remove: vi.fn(async () => {}),
    applyLinks: vi.fn(async () => {}),
  }
  const set = (path: string, change: Partial<LivePage>) => {
    snap = { ...snap, pages: snap.pages.map((p) => (p.path === path ? { ...p, ...change } : p)) }
    subs.forEach((f) => f())
  }
  return { store, set }
}

describe('live app with the hub', () => {
  const thread = { state: 'ready' as const, messages: [{ id: 'x1', from_name: 'Ann', from_addr: 'a@example.com', date_ms: 0, text: 'Whole body here', html: '<p>Whole body here</p>', attachments: [{ filename: 'plan.pdf', size: 10 }] }] }
  async function open(screen: Screen, extra: Record<string, unknown> = {}) {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= RO
    const snap = { threads: { [SAMPLE_DATA.mail[0].id]: thread }, problemNotes: {}, commits: {}, sheet: null }
    const more = { subscribe: () => () => {}, get: () => snap, openThread: vi.fn(async () => {}), openLink: vi.fn(), readCommit: vi.fn(async () => {}), readSheet: vi.fn(async () => {}) }
    const reload = vi.fn(async () => {})
    const toggle = vi.fn()
    const review = vi.fn()
    const useData = () => {
      const s = initialState(screen, SAMPLE_DATA)
      return { ...useDemo(screen), live: true, state: s, view: viewOf(s), hub: { more, work: {}, notes: fakeNotes().store }, reload, toggleOriginal: toggle, reviewResult: review, ...extra } as unknown as ReturnType<typeof useDemo>
    }
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => root.render(createElement(CodeEditor, { initialScreen: screen, embed: false, useData })))
    await vi.dynamicImportSettled()
    await act(async () => {})
    const click = (a: string) => act(async () => host.querySelector<HTMLButtonElement>(`[data-act="${a}"]`)!.click())
    return { host, more, reload, toggle, review, click, done: () => act(async () => { root.unmount(); host.remove() }) }
  }

  it('reads the whole thread on the Inbox only, and toggles Original', async () => {
    const other = await open('today')
    expect(other.more.openThread).not.toHaveBeenCalled()
    await other.done()
    const t = await open('inbox')
    expect(t.more.openThread).toHaveBeenCalledWith(SAMPLE_DATA.mail[0].id)
    await vi.waitFor(() => expect(t.host.textContent).toContain('Whole body here'))
    expect(t.host.textContent).toContain('1 message, 1 attachment')
    await t.click('original')
    expect(t.toggle).toHaveBeenCalled()
    await t.done()
  })

  it('saves a review solved with a hint as Hint', async () => {
    const t = await open('prep')
    const problem = SAMPLE_DATA.reviews[0].problem
    await t.click(`rvopen:${problem}`)
    await t.click('rvv:Hint')
    await t.click(`rvsave:${problem}`)
    expect(t.review).toHaveBeenCalledWith(problem, 'Hint', 3)
    await t.done()
  })

  it('retries the group whose data is old', async () => {
    const now = SAMPLE_DATA.now
    const t = await open('inbox', { fresh: { mail: { at: now - 8 * 60_000, failed: true } } })
    expect(t.host.textContent).toContain('updated 8 min ago')
    await t.click('retry:mail')
    expect(t.reload).toHaveBeenCalledWith(['mail'])
    await t.done()
  })
})

describe('live actions', () => {
  const ws = SAMPLE_DATA.workspaces[0]
  const rows = [
    { id: 11, app: 'Code', title: 'alpha', memGb: 0.2, status: 'open' as const, locked: false, space: 3 },
    { id: 12, app: 'Code', title: 'beta', memGb: 0.2, status: 'asleep' as const, locked: true },
    { id: 13, app: 'Code', title: 'gamma', memGb: 0, status: 'closed' as const, locked: false },
  ]
  const data = { ...SAMPLE_DATA, hubWindows: { [ws.id]: rows } as unknown as NonNullable<DemoData['hubWindows']> }
  const A = 'week/a.md'
  const B = 'week/b.md'
  async function open(screen: Screen, pages: Partial<LivePage>[] = []) {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= RO
    window.localStorage.clear()
    const notes = fakeNotes(pages)
    const work = { openWindow: vi.fn(), flip: vi.fn(), closeWindow: vi.fn(), forgetWindow: vi.fn(), lockWindow: vi.fn(), fileWindow: vi.fn(), editTodo: vi.fn((): string | null => 'no title') }
    const snap = { threads: {}, problemNotes: {}, commits: {}, sheet: null }
    const more = { subscribe: () => () => {}, get: () => snap, openLink: vi.fn(), readCommit: vi.fn(async () => {}), readSheet: vi.fn(async () => {}), sweep: vi.fn() }
    const doAct = vi.fn()
    const useData = () => {
      const demo = useDemo(screen)
      const s = { ...initialState(demo.state.screen, data), wsIndex: 0, switcherOpen: demo.state.switcherOpen }
      return { ...demo, live: true, state: s, view: viewOf(s), hub: { work, notes: notes.store, more }, doAct } as unknown as ReturnType<typeof useDemo>
    }
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => root.render(createElement(CodeEditor, { initialScreen: screen, embed: false, useData })))
    const find = (a: string) => host.querySelector<HTMLButtonElement>(`[data-act="${a}"]`)
    const click = (a: string) => act(async () => find(a)!.click())
    const type = (el: HTMLInputElement | HTMLTextAreaElement, value: string) =>
      act(async () => {
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, value)
        el.dispatchEvent(new Event('input', { bubbles: true }))
      })
    const area = () => host.querySelector<HTMLTextAreaElement>('textarea.src-ta')!
    return { host, notes, work, more, doAct, find, click, type, area, done: () => act(async () => { root.unmount(); host.remove() }) }
  }

  it('puts Add to do after the matches, so Enter goes to the window', async () => {
    Element.prototype.scrollIntoView ??= () => {} // jsdom has none
    const t = await open('workspaces')
    await act(async () => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true })))
    const input = t.host.querySelector<HTMLInputElement>('.pal-in input')!
    const rows = () => [...t.host.querySelectorAll('.pal-row')].map((r) => r.textContent ?? '')
    await t.type(input, 'alpha')
    expect(rows().length).toBeGreaterThan(1)
    expect(rows()[0]).not.toContain('Add to do')
    expect(rows().at(-1)).toContain('Add to do')
    await act(async () => void input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(t.work.openWindow).toHaveBeenCalledWith(11)
    await act(async () => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true })))
    await t.type(t.host.querySelector<HTMLInputElement>('.pal-in input')!, 'nothing is called this')
    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toContain('Add to do')
    await t.done()
  })

  it('scrolls to the details of a picked event, which can be below the edge', async () => {
    const seen: string[] = []
    const was = Element.prototype.scrollIntoView
    vi.stubGlobal('CSS', { escape: (x: string) => x }) // jsdom has neither
    Element.prototype.scrollIntoView = function (this: HTMLElement) { seen.push(this.dataset.id ?? '') }
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => root.render(createElement(CodeEditor, { initialScreen: 'calendar', embed: false })))
    const press = async (start: string) => {
      await act(async () => host.querySelector<HTMLButtonElement>(`[data-act^="${start}"]`)!.click())
      await act(async () => new Promise<void>((done) => window.requestAnimationFrame(() => done())))
    }
    await press('ev:')
    expect(seen).toEqual(['picked'])
    expect(host.querySelector('[data-id="picked"]')!.previousElementSibling!.textContent).toMatch(/\[not done\].*remove/)
    await act(async () => root.unmount())
    host.remove()
    Element.prototype.scrollIntoView = was
    vi.unstubAllGlobals()
  })

  it('calls the hub with the window that was clicked, closed ones too', async () => {
    const t = await open('workspaces')
    expect(t.host.textContent).toContain('open s3')
    await t.click(`win:${ws.id}:11`)
    expect(t.work.openWindow).toHaveBeenLastCalledWith(11)
    await t.click(`reopen:${ws.id}:13`)
    expect(t.work.openWindow).toHaveBeenLastCalledWith(13)
    await t.click(`wflip:${ws.id}:11`)
    expect(t.work.flip).toHaveBeenCalledWith(11)
    await t.click(`wclose:${ws.id}:11`)
    expect(t.work.closeWindow).toHaveBeenCalledWith(11)
    await t.click(`wlock:${ws.id}:12`)
    expect(t.work.lockWindow).toHaveBeenCalledWith(12)
    await t.click(`wforget:${ws.id}:13`)
    expect(t.work.forgetWindow).toHaveBeenCalledWith(13)
    await t.click(`wpick:${ws.id}:11`)
    await t.click(`wfile:11:${SAMPLE_DATA.workspaces[1].id}`)
    expect(t.work.fileWindow).toHaveBeenCalledWith(11, SAMPLE_DATA.workspaces[1].id)
    expect(t.find(`wclose:${ws.id}:12`)).toBeNull()
    expect(t.doAct).not.toHaveBeenCalled()
    await t.done()
  })

  it('keeps the text when editing a to do fails', async () => {
    const t = await open('today')
    const todo = viewOf(initialState('today', data)).todos.find((y) => !y.done)!
    await t.click(`edit:${todo.id}`)
    const input = t.host.querySelector<HTMLInputElement>('input[aria-label="Edit the to do"]')!
    await t.type(input, '#nothing')
    await act(async () => void input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(t.work.editTodo).toHaveBeenCalled()
    expect(t.host.textContent).toContain('no title')
    expect(input.value).toBe('#nothing')
    await t.done()
  })

  afterEach(() => openOld(false))
  const edit = async (pages: Partial<LivePage>[]) => {
    openOld(true)
    const t = await open('notes', pages)
    await t.click('mode:edit')
    return t
  }

  it('saves an edit once, with the rev it started from', async () => {
    vi.useFakeTimers()
    const t = await edit([{ path: A, md: '# a', rev: 4 }])
    await t.type(t.area(), '# a1')
    await t.type(t.area(), '# a12')
    expect(t.notes.store.save).not.toHaveBeenCalled()
    await act(async () => void vi.advanceTimersByTime(1100))
    expect(t.notes.store.save.mock.calls).toEqual([[A, '# a12', 4]])
    await t.done()
    expect(t.notes.store.save).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('offers reload and keep mine on a conflict, and saves nothing until one is picked', async () => {
    const t = await edit([{ path: A, md: '# mine', state: 'conflict' }])
    expect(t.host.textContent).toContain('changed outside waypoint')
    expect(t.area().readOnly).toBe(true)
    expect(t.find('outside:reload')).not.toBeNull()
    expect(t.notes.store.save).not.toHaveBeenCalled()
    expect(t.notes.store.keepMine).not.toHaveBeenCalled()
    await t.click('outside:keep')
    expect(t.notes.store.keepMine).toHaveBeenCalledWith(A)
    await t.click('outside:reload')
    expect(t.notes.store.reload).toHaveBeenCalledWith(A)
    await t.done()
  })

  it('saves what was typed when the page is switched or the design is left', async () => {
    const t = await edit([{ path: A, md: '# a' }, { path: B, md: '# b', rev: 2 }])
    await t.type(t.area(), '# a1')
    await t.click(`note:${B}`)
    expect(t.notes.store.save.mock.calls).toEqual([[A, '# a1', 1]])
    await t.type(t.area(), '# b1')
    await t.done()
    expect(t.notes.store.save.mock.calls[1]).toEqual([B, '# b1', 2])
  })

  it('saves nothing before the page loaded', async () => {
    const t = await edit([{ path: A, loaded: false }])
    expect(t.host.textContent).toContain('loading the page')
    await t.done()
    expect(t.notes.store.save).not.toHaveBeenCalled()
  })

  it('ticks a check by editing that line only', async () => {
    openOld(true)
    const t = await open('notes', [{ path: A, md: '# a\r\n\r\n- [ ] one\r\n-  [ ]  two  ', rev: 3 }])
    await t.click('chk:2')
    expect(t.notes.store.save.mock.calls).toEqual([[A, '# a\n\n- [x] one\n-  [ ]  two  ', 3]])
    await t.done()
  })
})

// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { initialState, viewOf, type Screen } from '../../demo'
import { SAMPLE_DATA } from '../../sample'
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
    expect(run({}, true, 'notes')).not.toMatch(/<textarea|delete page|New page title|data-act="chk:/)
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

describe('live app with the hub', () => {
  const thread = { state: 'ready' as const, messages: [{ id: 'x1', from_name: 'Ann', from_addr: 'a@example.com', date_ms: 0, text: 'Whole body here', html: '<p>Whole body here</p>', attachments: [{ filename: 'plan.pdf', size: 10 }] }] }
  async function open(screen: Screen, extra: Record<string, unknown> = {}) {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= RO
    const snap = { threads: { [SAMPLE_DATA.mail[0].id]: thread }, problemNotes: {}, commits: {}, sheet: null }
    const more = { subscribe: () => () => {}, get: () => snap, openThread: vi.fn(async () => {}), openLink: vi.fn() }
    const reload = vi.fn(async () => {})
    const toggle = vi.fn()
    const review = vi.fn()
    const useData = () => {
      const s = initialState(screen, SAMPLE_DATA)
      return { ...useDemo(screen), live: true, state: s, view: viewOf(s), hub: { more }, reload, toggleOriginal: toggle, reviewResult: review, ...extra } as unknown as ReturnType<typeof useDemo>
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

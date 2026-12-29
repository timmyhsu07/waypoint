// @vitest-environment jsdom
// N1 (0.19): the one blank Notes page, the same in every design, on live-shaped data. Synthetic text only.
import { readFileSync } from 'node:fs'
import { act, type ComponentType } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Screen } from '../gallery/demo'
import { BLANK, openOld } from '../gallery/kit/blank'
import { TEMPLATE } from '../gallery/kit/inks'
import { BLANK_TEXT } from '../gallery/sample'
import type { VariantProps } from '../gallery/types'
import { useDemo } from '../gallery/useDemo'
import CodeEditor from '../gallery/variants/code-editor'
import Exchange from '../gallery/variants/exchange'
import Phosphor from '../gallery/variants/phosphor-terminal'
import type { LivePage } from '../live/hubNotes'
import { emptyData } from '../live/toData'
import { resetPrefs, setOldNotes } from '../prefs'
import { ToolsContext } from './selections'

const DESIGNS: [string, ComponentType<VariantProps>][] = [['code_editor', CodeEditor], ['wireframe', Phosphor], ['exchange', Exchange]]
const GROUPS = ['workspaces', 'todos', 'mail', 'week', 'notes', 'prep', 'models', 'status', 'internships', 'tracks', 'timer']
const LOADS = Object.fromEntries(GROUPS.map((g) => [g, 'ready' as const]))
const page = (path: string, over: Partial<LivePage> = {}): LivePage => ({ id: path, path, title: path, folder: '', edited: '', md: '', loaded: true, state: 'saved', backlinks: [], rev: 1, ...over })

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
  resetPrefs()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function show(Design: ComponentType<VariantProps>, blank: Partial<LivePage> = {}, screen: Screen = 'notes') {
  const notes = { save: vi.fn(async () => {}), reload: vi.fn(async () => {}), keepMine: vi.fn(async () => {}), open: vi.fn(async () => {}), flush: vi.fn(async () => {}) }
  const snap = { pages: [page(BLANK, blank), page('misc/other.md', { title: 'Synthetic other', md: 'Old words' })], ready: true }
  const hub = { work: {}, notes: { subscribe: () => () => {}, get: () => snap, ...notes } }
  const data = emptyData(new Date(2026, 11, 23, 12).getTime())
  const useData = () => ({ ...useDemo(screen, data), live: true, loads: LOADS, hub }) as unknown as ReturnType<typeof useDemo>
  await act(async () => root.render(<ToolsContext.Provider value={() => {}}><Design initialScreen={screen} embed={false} useData={useData} /></ToolsContext.Provider>))
  return notes
}
const area = () => host.querySelector<HTMLTextAreaElement>('.kit-pad textarea')!
const named = (re: RegExp) => [...host.querySelectorAll('button')].find((b) => re.test(b.textContent?.trim() ?? ''))
const click = (re: RegExp) => act(async () => named(re)!.click())
const type = (value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area(), value)
    area().dispatchEvent(new Event('input', { bubbles: true }))
  })
const key = async (k: string, more: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...more })
  await act(async () => void area().dispatchEvent(e))
  return e
}

describe.each(DESIGNS)('%s', (_, Design) => {
  it('opens on the blank page, its own text and nothing else', async () => {
    const notes = await show(Design, { md: 'Lab -> plot -> December 24' })
    expect(notes.open).toHaveBeenCalledWith(BLANK)
    expect(area().value).toBe('Lab -> plot -> December 24')
    expect(host.querySelector('.kit-pad .under')!.textContent).toContain('plot')
    expect(host.textContent).not.toContain('Synthetic other')
    for (const line of BLANK_TEXT.split('\n').filter((l) => l.length > 12)) expect(host.innerHTML).not.toContain(line)
  })

  it('saves once, 1 s after the last key, and at once on Cmd S and on leaving', async () => {
    vi.useFakeTimers()
    const notes = await show(Design, { rev: 4 })
    await type('a')
    await act(async () => void vi.advanceTimersByTime(900))
    await type('ab')
    await act(async () => void vi.advanceTimersByTime(900))
    expect(notes.save).not.toHaveBeenCalled()
    expect(host.textContent).toMatch(/not saved yet/i)
    await act(async () => void vi.advanceTimersByTime(200))
    expect(notes.save.mock.calls).toEqual([[BLANK, 'ab', 4]])
    await type('abc')
    expect((await key('s', { metaKey: true })).defaultPrevented).toBe(true)
    expect(notes.save.mock.calls.at(-1)).toEqual([BLANK, 'abc', 4])
    await type('abcd')
    await act(async () => root.unmount())
    root = createRoot(host)
    expect(notes.save.mock.calls.at(-1)).toEqual([BLANK, 'abcd', 4])
    expect(notes.save).toHaveBeenCalledTimes(3)
  })

  it('adds the template on its own line, and Tab goes from part to part, then out', async () => {
    await show(Design, { md: 'one' })
    await click(/add template/i)
    expect(area().value).toBe(`one\n${TEMPLATE}`)
    const picked = () => area().value.slice(area().selectionStart, area().selectionEnd)
    expect(picked()).toBe('[Class/Topic]')
    await key('Tab')
    expect(picked()).toBe('[specific name of assignment]')
    await key('Tab')
    expect(picked()).toBe('[Month Date]')
    expect((await key('Tab')).defaultPrevented).toBe(false)
  })

  it('offers both ways out of a conflict, and never says that a failed save is saved', async () => {
    const notes = await show(Design, { state: 'conflict', md: 'mine' })
    expect(host.textContent).toMatch(/changed outside waypoint/i)
    await click(/keep mine/i)
    expect(notes.keepMine).toHaveBeenCalledWith(BLANK)
    await click(/reload/i)
    expect(notes.reload).toHaveBeenCalledWith(BLANK)
    await act(async () => root.unmount())
    root = createRoot(host)
    const failed = await show(Design, { state: 'failed', md: 'mine' })
    expect(host.textContent).toMatch(/not saved/i)
    const before = failed.flush.mock.calls.length
    await click(/retry/i)
    expect(failed.flush.mock.calls.length).toBe(before + 1)
  })

  it('takes no typing before the page is read', async () => {
    await show(Design, { loaded: false })
    expect(area()?.readOnly ?? true).toBe(true)
  })

  it('shows Old notes in the bar only with the Dev setting on', async () => {
    await show(Design, {}, 'today')
    expect(named(/old.notes/i)).toBeUndefined()
    await act(async () => setOldNotes(true))
    await click(/old.notes/i)
    expect(host.textContent).toContain('Old words')
    expect(host.querySelector('.kit-pad textarea[aria-label="Edit notes.md"]')).toBeNull()
  })
})

// The field's letters are clear and the colored ones lie under it: any other font on the field moves the caret off its letter.
it('has one font rule for the field and the colored lines, stronger than a design\'s own for text fields', () => {
  const css = readFileSync('src/gallery/kit/pad.css', 'utf8')
  expect(css).toMatch(/\.kit-pad \.under, \.kit-pad > div > textarea \{[^}]*font: var\(--pad-font/)
  expect(css).not.toMatch(/\.kit-pad textarea/)
})

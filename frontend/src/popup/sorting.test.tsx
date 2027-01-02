// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'
import Palette from '../Palette'
import { emit } from '../ui'
import { dropAt, far, DRAG_PX } from './drag'

test('five pixels starts a drag; the whole cell, its contents and Unsorted accept drops', () => {
  const start = { x: 0, y: 0 }
  expect(far(start, { x: 3, y: 3 }, DRAG_PX)).toBe(false)
  expect(far(start, { x: 3, y: 4 }, DRAG_PX)).toBe(true)
  const cell = document.createElement('section')
  cell.innerHTML = '<button><b>Prep</b></button>'
  const hit = () => dropAt(cell.querySelector('b'))
  expect(hit()).toBeNull()
  cell.dataset.drop = '7'
  expect(hit()).toBe(7)
  cell.dataset.drop = 'unsorted'
  expect(hit()).toBe('unsorted')
  cell.dataset.rail = ''
  expect(hit()).toBe('unsorted')
  expect(dropAt(null)).toBeNull()
})

const host = document.createElement('div')
let root: ReturnType<typeof createRoot> | undefined
afterEach(async () => {
  await act(async () => root?.unmount())
  root = undefined
  host.remove()
  vi.unstubAllGlobals()
})

async function open(count = 3, assigned = 0, fail = false, look: 'boxes' | 'list' = 'list') {
  Element.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const rows = Array.from({ length: count }, (_, i) => i + 1).map(id => ({ id, app: 'Code', title: 'File ' + id, mode: id > 5 ? (id % 2 ? 'stored' : 'closed') : 'bar', node_id: id <= assigned ? 42 : null }))
  const writes: unknown[] = []
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') {
      const change = JSON.parse(String(init.body))
      writes.push([url, change.node_id])
      if (fail) throw new Error('Save failed')
      return Response.json(Object.assign(rows[Number(url.split('/').pop()) - 1], change))
    }
    return Response.json(url === '/api/windows' ? rows : url === '/api/nodes' ? [{ id: 42, name: 'Research', windows: 0 }] :
      { ok: true, tasks: [], tabs: [], threads: [] })
  })
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root!.render(<Palette open switcher look={look} onClose={vi.fn()} song={{ st: null, press: vi.fn() }} />))
  return writes
}
const key = (key: string, metaKey = false) => act(async () => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, metaKey, cancelable: true }))
})
const name = () => host.querySelector('.ps-row[aria-pressed=true] .ps-name')?.textContent

test('Sort skips, files, undoes, ends at the last window and exits early with Esc', async () => {
  const writes = await open()
  expect(host.querySelector('.ps-start')?.textContent).toContain('3')
  await key('s', true)
  expect(name()).toBe('File 1')
  await key('ArrowRight')
  expect(name()).toBe('File 2')
  await key('1')
  expect(name()).toBe('File 3')
  await key('z', true)
  expect(name()).toBe('File 2')
  await key('1')
  await key('ArrowRight')
  expect(name()).toBeUndefined()
  expect(writes).toEqual([['/api/windows/2', 42], ['/api/windows/2', null], ['/api/windows/2', 42]])
  await key('s', true)
  await key('Escape')
  expect(name()).toBeUndefined()
  expect(writes).toHaveLength(3)
})

test('only modified digits file outside Sort and closing clears Undo', async () => {
  const writes = await open()
  await key('1')
  expect(writes).toEqual([])
  await key('1', true)
  expect(writes).toEqual([['/api/windows/2', 42]])
  expect(host.querySelector('.ps-line')?.textContent).toContain('Research')
  await act(async () => emit({ type: 'popup-hidden' }))
  await key('z', true)
  expect(writes).toHaveLength(1)
  expect(host.querySelector('.ps-line')).toBeNull()
})

test('Esc during a drag and release outside a target both leave the popup in place', async () => {
  const writes = await open()
  const row = host.querySelector('[data-k="win:2"]')!
  const pointer = (type: string, x: number) => act(async () => {
    row.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x }))
  })
  document.elementFromPoint = () => document.body
  for (const escape of [true, false]) {
    await pointer('pointerdown', 0)
    await pointer('pointermove', 4)
    expect(host.querySelector('.ps-rail')).toBeNull()
    await pointer('pointermove', 5)
    expect(host.querySelector('.ps-rail')).toBeTruthy()
    if (escape) await key('Escape')
    await pointer('pointerup', 20)
    expect(host.querySelector('.ps-rail')).toBeNull()
    expect(host.querySelector('.shell')).toBeTruthy()
  }
  expect(writes).toEqual([])
})

test('Ctrl-S lists every open, hidden and closed window and files the clicked row', async () => {
  const writes = await open(24)
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }))
  })
  const rows = () => host.querySelectorAll<HTMLButtonElement>('.ps-row')
  expect(rows()).toHaveLength(24)
  expect(rows()[22].textContent).toContain('Hidden')
  expect(rows()[23].textContent).toContain('Closed')
  await act(async () => rows()[22].click())
  expect(name()).toBe('File 23')
  expect(writes).toHaveLength(0)
  await act(async () => host.querySelector<HTMLButtonElement>('.ps-box')!.click())
  expect(writes).toEqual([['/api/windows/23', 42]])
  expect(rows()).toHaveLength(23)
  expect(name()).toBe('File 24')
  await key('z', true)
  expect(rows()).toHaveLength(24)
  expect(name()).toBe('File 23')
  await key('ArrowUp')
  expect(name()).toBe('File 22')
  await key('ArrowRight')
  expect(rows()).toHaveLength(24)
  expect(rows()[21].textContent).toContain('Skipped')
  await act(async () => rows()[21].click())
  expect(name()).toBe('File 22')
  await key('1')
  expect(writes.at(-1)).toEqual(['/api/windows/22', 42])
})

const click = (selector: string) => act(async () => host.querySelector<HTMLButtonElement>(selector)!.click())
const browse = '.ps-browse[title="View Research"]'
const unsort = '.ps-box[aria-label="Move to Unsorted"]'

test('browsing is read-only, Move returns just the selected window, and Undo restores it', async () => {
  const writes = await open(8, 7)
  await key('s', true)
  expect(name()).toBe('File 8')
  await click(browse)
  expect(host.querySelectorAll('.ps-row')).toHaveLength(7)
  await click('.ps-row:last-child')
  expect(name()).toBe('File 7')
  expect(writes).toEqual([])
  await click(unsort)
  expect(writes).toEqual([['/api/windows/7', null]])
  expect(host.querySelectorAll('.ps-row')).toHaveLength(6)
  await key('z', true)
  expect(name()).toBe('File 7')
  expect(writes.at(-1)).toEqual(['/api/windows/7', 42])
  await key('0')
  await click('.ps-browse[title="View Unsorted"]')
  expect(host.querySelectorAll('.ps-row')).toHaveLength(2)
  expect(name()).toBe('File 7')
})

test('Sort opens with no Unsorted windows and stays usable after emptying a box', async () => {
  const writes = await open(1, 1)
  await click('.ps-start')
  expect(host.querySelector('.ps-empty')).toBeTruthy()
  await click(browse)
  await click(unsort)
  expect(host.querySelector('.ps-empty')).toBeTruthy()
  await click('.ps-browse[title="View Unsorted"]')
  expect(name()).toBe('File 1')
  expect(writes).toEqual([['/api/windows/1', null]])
})

test('failed unsort restores the row to its category', async () => {
  await open(3, 2, true)
  await key('s', true)
  await click(browse)
  await click('.ps-row:last-child')
  await click(unsort)
  expect(name()).toBe('File 2')
  expect(host.querySelector('.ps-line')?.textContent).toContain('not moved')
})

test('more inside reveals usable windows in that cell only until collapsed or reopened', async () => {
  const writes = await open(12, 6, false, 'boxes')
  const box = '[data-drop="unsorted"]'
  const more = box + ' .pb-more'
  const count = () => host.querySelectorAll(box + ' .pb-win').length
  expect(host.querySelector(more)?.textContent).toBe('2 more inside')
  expect(count()).toBe(4)
  await click(more)
  expect(count()).toBe(6)
  expect(host.querySelectorAll('[data-drop="42"] .pb-win')).toHaveLength(4)
  expect(host.querySelector(more)?.textContent).toBe('Show less')
  expect(host.querySelector('[aria-selected=true]')?.getAttribute('data-k')).toBe('win:11')
  await click(more)
  expect(count()).toBe(4)
  expect(writes).toEqual([])
  await click(more)
  await key('1', true)
  expect(writes).toEqual([['/api/windows/11', 42]])
  await key('z', true)
  expect(count()).toBe(6)
  await act(async () => emit({ type: 'palette' }))
  expect(count()).toBe(4)
})

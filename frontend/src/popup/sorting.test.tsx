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

async function open(count = 3) {
  Element.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const rows = Array.from({ length: count }, (_, i) => i + 1).map(id => ({ id, app: 'Code', title: 'File ' + id, mode: id > 5 ? (id % 2 ? 'stored' : 'closed') : 'bar', node_id: null }))
  const writes: unknown[] = []
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') {
      const change = JSON.parse(String(init.body))
      writes.push([url, change.node_id])
      return Response.json(Object.assign(rows[Number(url.split('/').pop()) - 1], change))
    }
    return Response.json(url === '/api/windows' ? rows : url === '/api/nodes' ? [{ id: 42, name: 'Research', windows: 0 }] :
      { ok: true, tasks: [], tabs: [], threads: [] })
  })
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root!.render(<Palette open switcher onClose={vi.fn()} song={{ st: null, press: vi.fn() }} />))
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

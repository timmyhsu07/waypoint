import { expect, test } from 'vitest'
import { installPause } from './syncPause'

type Win = EventTarget & { waypointMinimized?: (yes: unknown) => void }

function setup(mode: 'app' | 'switcher' | 'browser', fail = false) {
  const win: Win = new EventTarget()
  const sent: [boolean, boolean][] = []
  const installed = installPause(win, mode, (paused, keepalive) => {
    sent.push([paused, keepalive])
    return fail ? Promise.reject(new Error('offline')) : Promise.resolve()
  })
  return { win, sent, installed }
}

test('only Waypoint.app pauses the sync: the popup and a browser tab never do', () => {
  for (const mode of ['switcher', 'browser'] as const) {
    const { win, installed } = setup(mode)
    expect(installed).toBe(false)
    expect(win.waypointMinimized).toBeUndefined()
  }
  expect(setup('app').installed).toBe(true)
})

test('minimized pauses, each renewal pauses again, and coming back resumes', () => {
  const { win, sent } = setup('app')
  win.waypointMinimized?.(true)
  win.waypointMinimized?.(true)
  win.waypointMinimized?.(false)
  expect(sent).toEqual([
    [true, false],
    [true, false],
    [false, false],
  ])
})

test('a page unloading while minimized ends the pause, sent so it outlives the page', () => {
  const { win, sent } = setup('app')
  win.dispatchEvent(new Event('pagehide'))
  expect(sent).toEqual([])
  win.waypointMinimized?.(true)
  win.dispatchEvent(new Event('pagehide'))
  win.dispatchEvent(new Event('pagehide'))
  expect(sent).toEqual([
    [true, false],
    [false, true],
  ])
})

test('anything but true counts as shown', () => {
  const { win, sent } = setup('app')
  win.waypointMinimized?.('yes')
  expect(sent).toEqual([[false, false]])
})

test('a failed send is dropped: the backend lets an unrenewed pause run out by itself', async () => {
  const { win } = setup('app', true)
  expect(() => win.waypointMinimized?.(true)).not.toThrow()
  await Promise.resolve()
})

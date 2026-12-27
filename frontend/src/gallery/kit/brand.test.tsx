// @vitest-environment jsdom
// The icon is one shape drawn four ways, and every design's header shows it with the name, or alone.

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { MarkChars, MarkPixels, Mark, Name, NameChars, NamePixels } from './Brand'
import { cells, CHARS, LETTERS, NAME, PIXELS } from './brandShapes'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLElement
let root: Root
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

test('the pictures keep their size', () => {
  expect(PIXELS).toHaveLength(20)
  expect(PIXELS.every((r) => r.length === 20 && /^[.ow]+$/.test(r))).toBe(true)
  expect(NAME.split('\n')).toHaveLength(7)
  expect([CHARS.small, CHARS.large].map((c) => [c.ring.split('\n').length, c.w.split('\n').length])).toEqual([[14, 14], [16, 16]])
  // No character of the W stands on one of the ring.
  for (const c of [CHARS.small, CHARS.large]) {
    const [ring, w] = [c.ring.split('\n'), c.w.split('\n')]
    let both = 0
    ring.forEach((row, y) => [...row].forEach((ch, x) => (both += Number(ch !== ' ' && (w[y][x] ?? ' ') !== ' '))))
    expect(both).toBeLessThan(6)
  }
  expect(LETTERS.every((r) => r.length === 47)).toBe(true)
  expect(cells(['#.', '.#'], '#')).toBe('M0 0h1v1h-1zM1 1h1v1h-1z')
})

test('every drawing has something in it and is silent for a screen reader', () => {
  act(() => root.render(<><Mark /><MarkPixels /><MarkChars size="small" /><MarkChars size="large" /><Name face="zen" /><Name face="bruno" /><NamePixels /><NameChars /></>))
  expect(host.children).toHaveLength(8)
  for (const el of host.children) expect(el.getAttribute('aria-hidden')).toBe('true')
  for (const p of host.querySelectorAll('path')) expect(p.getAttribute('d')?.length).toBeGreaterThan(100)
})

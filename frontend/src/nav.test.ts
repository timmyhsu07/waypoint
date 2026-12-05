import { expect, test } from 'vitest'
import { escape, escLabel, placeholder, pop, push, scopeOf, top, type View } from './nav'

const ROOT: View = { kind: 'root' }
const REAL: View = { kind: 'node', node: 3, title: 'RealTorch' }

test('escape follows panel, back, clear, close', () => {
  const inside = push([ROOT], REAL)
  expect(escape({ stack: inside, query: 'x', panelOpen: true })).toBe('close-panel')
  expect(escape({ stack: inside, query: 'x', panelOpen: false })).toBe('back')
  expect(escape({ stack: [ROOT], query: 'x', panelOpen: false })).toBe('clear')
  expect(escape({ stack: [ROOT], query: '', panelOpen: false })).toBe('close-palette')
  expect(top(inside)).toEqual(REAL)
  expect(pop(inside)).toEqual([ROOT])
  expect(pop([ROOT])).toEqual([ROOT])
  expect(scopeOf(REAL)).toEqual({ node: 3 })
  expect(scopeOf({ kind: 'node', node: 'unsorted', title: 'Unsorted' })).toEqual({ node: 'unsorted' })
  expect(scopeOf(ROOT)).toBeNull()
})

test('placeholders and Esc labels per view', () => {
  expect(placeholder(ROOT)).toBe('Search boxes, windows, tabs, commands')
  expect(placeholder(REAL)).toBe('Filter this box')
  expect(placeholder({ kind: 'move', windowId: 7, title: 'Code · app.py' })).toBe(
    'Move Code · app.py to which box?',
  )
  expect(placeholder({ kind: 'prompt', purpose: 'new-node', title: '' })).toBe('Name the new box')
  expect(placeholder({ kind: 'prompt', purpose: 'rename', nodeId: 3, title: 'RealTorch' })).toBe(
    'New name for RealTorch',
  )
  expect(escLabel({ stack: [ROOT, REAL], query: '', panelOpen: true })).toBe('Close actions')
  expect(escLabel({ stack: [ROOT, REAL], query: '', panelOpen: false })).toBe('Back')
  expect(escLabel({ stack: [ROOT], query: 'a', panelOpen: false })).toBe('Clear')
  expect(escLabel({ stack: [ROOT], query: '', panelOpen: false })).toBe('Close')
})

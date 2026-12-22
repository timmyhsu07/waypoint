import { describe, expect, it } from 'vitest'
import { along, clock12, liveMem, splitLinks, toMarkdown } from './helpers'

describe('cyber-wave helpers', () => {
  it('sums only live memory', () => {
    expect(liveMem([{ memGb: 0.62, mode: 'live' }, { memGb: 0.4, mode: 'asleep' }, { memGb: 0.18, mode: 'live' }])).toBe(0.8)
  })
  it('writes 12-hour times', () => {
    expect(clock12(17.5)).toBe('5:30 PM')
    expect(clock12(9)).toBe('9:00 AM')
    expect(clock12(12.25)).toBe('12:15 PM')
  })
  it('clamps positions on a strip', () => {
    expect(along(7, 8, 22)).toBe(0)
    expect(along(15, 8, 22)).toBe(0.5)
  })
  it('turns blocks into markdown and splits links', () => {
    expect(toMarkdown('W', [{ kind: 'h', text: 'Goals' }, { kind: 'check', text: 'A', done: true }])).toBe('# W\n\n## Goals\n- [x] A')
    expect(splitLinks('See [[GLIMPSE log]] now')).toEqual([
      { text: 'See ', link: false },
      { text: 'GLIMPSE log', link: true },
      { text: ' now', link: false },
    ])
  })
})

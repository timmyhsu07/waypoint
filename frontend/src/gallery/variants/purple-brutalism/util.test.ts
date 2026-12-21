import { describe, expect, it } from 'vitest'
import { bandSize, cells, linkParts, pad, span } from './util'

describe('purple brutalism helpers', () => {
  it('pads counts', () => {
    expect(pad(7)).toBe('007')
    expect(pad(12, 2)).toBe('12')
  })
  it('fits the band word', () => {
    expect(bandSize('MAP', 600)).toBe(150)
    expect(bandSize('WORKSPACES', 600)).toBeLessThan(100)
  })
  it('fills cells by share', () => {
    expect(cells(0.5, 4)).toEqual([true, true, false, false])
    expect(cells(2, 2)).toEqual([true, true])
  })
  it('formats spans', () => {
    expect(span(100)).toBe('1h 40m')
    expect(span(45)).toBe('45m')
    expect(span(120)).toBe('2h')
  })
  it('splits links', () => {
    expect(linkParts('See [[A]] and [[B]].')).toEqual([
      { text: 'See ', link: false },
      { text: 'A', link: true },
      { text: ' and ', link: false },
      { text: 'B', link: true },
      { text: '.', link: false },
    ])
  })
})

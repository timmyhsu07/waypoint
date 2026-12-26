import { describe, expect, it } from 'vitest'
import { SAMPLE_DATA } from '../sample'
import { about, aboutOpen, guessTitle, memWords } from './memory'

describe('memory marks', () => {
  const read = { memGb: 1.2345, estimated: false, status: 'open' }
  const guess = { memGb: 0.25, estimated: true, status: 'open' }

  it('marks a number only when a guess is in it', () => {
    expect(about([read])).toBe('')
    expect(about([])).toBe('')
    expect(about([read, guess])).toBe('≈')
    expect(guessTitle('')).toBeUndefined()
    expect(guessTitle('≈')).toMatch(/estimate/)
  })

  it('ignores guesses the open total leaves out', () => {
    expect(aboutOpen([read, { ...guess, status: 'asleep' }])).toBe('')
    expect(aboutOpen([read, guess])).toBe('≈')
  })

  it('says one window in words', () => {
    expect(memWords(read)).toBe('1.23 GB')
    expect(memWords(guess)).toBe('about 0.25 GB')
  })

  it('leaves the samples unmarked', () => {
    expect(about(SAMPLE_DATA.workspaces.flatMap((w) => w.windows))).toBe('')
  })
})

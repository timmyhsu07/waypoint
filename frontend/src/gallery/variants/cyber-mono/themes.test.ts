import { describe, expect, it } from 'vitest'
import { THEMES, TOKENS, contrast, type Token } from './themes'

describe('cyber-mono themes', () => {
  it('has eight, mono first, each with its own look', () => {
    expect(THEMES.map((t) => t.id)).toEqual(['mono', 'blue', 'red', 'steel', 'daylight-steel', 'orbital', 'arasaka', 'night'])
    expect(new Set(THEMES.map((t) => `${t.t.bg}${t.t.ink}`)).size).toBe(8)
  })
  it.each(THEMES)('$id: text reaches 4.5:1 on every ground and bar', ({ t, hues }) => {
    for (const k of TOKENS) expect(t[k], k).toBeTruthy()
    for (const bg of ['bg', 'panel', 'dot-lo'] as Token[]) {
      for (const k of ['text', 'title', 'bright', 'num', 'soft', 'link'] as Token[]) expect(contrast(t[k], t[bg]), `${k} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      if (bg !== 'dot-lo') expect(contrast(t.off, t[bg]), `off on ${bg}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.urgent, t[bg]), `urgent on ${bg}`).toBeGreaterThanOrEqual(4.5)
      for (const [w, c] of Object.entries(hues ?? {})) expect(contrast(c, t[bg]), `${w} on ${bg}`).toBeGreaterThanOrEqual(4.5)
    }
    for (const [on, bar] of [['on-ink', 'ink'], ['on-ink', 'ink-lo'], ['on-grey', 'grey'], ['on-grey', 'grey-lo'], ['on-next', 'next'], ['on-next', 'next-lo'], ['on-now', 'now'], ['on-urgent', 'urgent'], ['on-clock', 'clock'], ['on-clock', 'clock-lo']] as [Token, Token][])
      expect(contrast(t[on], t[bar]), `${on} on ${bar}`).toBeGreaterThanOrEqual(4.5)
  })
  it('keeps urgent apart from every other fill', () => {
    for (const { id, t } of THEMES) for (const k of ['ink', 'grey', 'cell', 'text', 'soft', 'wire'] as Token[]) expect(t.urgent, `${id} ${k}`).not.toBe(t[k])
  })
})

import { describe, expect, it } from 'vitest'
import { SAMPLE_DATA } from '../../sample'
import { COMMANDS, parseCommand } from './terminal'
import { TEXT_ROLES, THEMES, THEME_IDS, contrast, grounds, swatch } from './themes'

const all = THEME_IDS.map((id) => THEMES[id])

describe('themes', () => {
  it('has fifteen schemes, and each has its own ground and its own set of inks', () => {
    expect(THEME_IDS).toHaveLength(15)
    expect(THEME_IDS[0]).toBe('orbital')
    expect(new Set(all.map((t) => t.bg)).size).toBe(15)
    expect(new Set(all.map((t) => swatch(t).join())).size).toBe(15)
    expect(THEME_IDS.slice(6)).toEqual(['sumi', 'wangan', 'ghostwire', 'gruvbox', 'nord', 'rose-pine', 'solarized', 'blueprint', 'merge'])
    expect(THEME_IDS.slice(9).map((id) => THEMES[id].label)).toEqual(['Gruvbox', 'Nord', 'Rosé Pine', 'Solarized', 'Blueprint', 'Merge'])
    for (const id of THEME_IDS) expect(THEMES[id].id).toBe(id)
  })

  it.each(THEME_IDS)('%s: every text role and workspace reaches 4.5:1 on every ground', (id) => {
    const t = THEMES[id]
    for (const bg of grounds(t)) {
      for (const r of TEXT_ROLES) expect(contrast(t[r], bg), `${r} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      for (const [w, c] of Object.entries(t.ws)) expect(contrast(c, bg), `${w} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      if (t.hotFill) expect(contrast(t.hotFill.bg, bg), `urgent block on ${bg}`).toBeGreaterThanOrEqual(4.5)
    }
    if (t.hotFill) expect(contrast(t.hotFill.fg, t.hotFill.bg)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.rootFg, t.root)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.selFg, t.sel)).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps urgent apart from selection and from every other role', () => {
    for (const t of all) {
      const hot = t.hotFill?.bg ?? t.hot
      expect(hot, t.id).not.toBe(t.sel)
      if (!t.hotFill) for (const r of ['fg', 'br', 'key', 'str', 'num'] as const) expect(t[r], `${t.id} ${r}`).not.toBe(hot)
    }
  })

  it('one-ink schemes step the five workspaces by value and use two weights', () => {
    for (const t of all.filter((x) => x.oneInk)) {
      const ids = Object.keys(t.ws) as (keyof typeof t.ws)[]
      const byValue = ids.sort((a, b) => contrast(t.ws[b], t.bg) - contrast(t.ws[a], t.bg))
      for (let i = 1; i < byValue.length; i++) {
        const [a, b] = [byValue[i - 1], byValue[i]]
        expect(contrast(t.ws[a], t.ws[b]), `${t.id} ${a} ${b}`).toBeGreaterThanOrEqual(1.17)
      }
      expect(new Set(Object.values(t.wsWeight ?? {})).size, t.id).toBe(2)
    }
  })

  it('has a command for every scheme', () => {
    for (const id of THEME_IDS) expect(parseCommand(`theme ${id}`, SAMPLE_DATA)).toEqual({ kind: 'theme', id })
    expect(COMMANDS.some((c) => c.cmd === 'theme <name>')).toBe(true)
  })
})

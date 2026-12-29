import { describe, expect, it } from 'vitest'
import { DEFAULTS as EXCHANGE } from '../gallery/variants/exchange/settings'
import { THEME_IDS as CODE_THEMES } from '../gallery/variants/code-editor/themes'
import { THEME_IDS as EXCHANGE_THEMES } from '../gallery/variants/exchange/themes'
import { DEFAULTS as WIREFRAME, THEMES as WIREFRAME_THEMES } from '../gallery/variants/phosphor-terminal/settings'
import {
  lookKey,
  PICKS,
  STYLES,
  styleFrom,
  styleRootClass,
  themeIds,
  themeKey,
} from './styles'

const PATTERN = /^[a-z][a-z0-9_]{0,39}$/

describe('styles', () => {
  it('keys match the settings pattern', () => {
    for (const s of STYLES) {
      const k = themeKey(s.id)
      if (k) expect(k).toMatch(PATTERN)
      expect(lookKey(s.id, 'glow')).toMatch(PATTERN)
    }
    expect(themeKey('code_editor')).toBe('theme_code_editor')
    expect(() => lookKey('code_editor', 'Bad Key')).toThrow()
  })

  it('styleFrom defaults and falls back', () => {
    const d = styleFrom({})
    expect(d.style).toBe('code_editor')
    expect(styleFrom({style: 'topographic'}).style).toBe('terminal')
    const r = styleFrom({ style: 'contour', theme_contour: 'orbital', theme_code_editor: 'nope' })
    expect(r.style).toBe('contour')
    expect(r.themes.contour).toBe('orbital')
    expect(r.themes.code_editor).toBe('orbital')
    expect(styleFrom({ style: 'zzz' }).style).toBe('code_editor')
    // A saved Mono or Contour stays until another one is picked.
    expect(styleFrom({ style: 'terminal' }).style).toBe('terminal')
  })

  it('saves every option of the round 5 designs as a settings row', () => {
    for (const [id, d] of [['wireframe', WIREFRAME], ['exchange', EXCHANGE]] as const) {
      for (const k of Object.keys(d)) expect(lookKey(id, k)).toMatch(PATTERN)
      expect(themeIds(id)[0]).toBe(d.theme)
    }
  })

  it('lists the same themes as each design', () => {
    expect(themeIds('code_editor')).toEqual(CODE_THEMES)
    expect(themeIds('wireframe')).toEqual(WIREFRAME_THEMES.map((t) => t.id))
    expect(themeIds('exchange')).toEqual(EXCHANGE_THEMES)
  })

  it('opens a design in its default when the saved theme was cut in 0.12', () => {
    const cut = {
      code_editor: ['orbital', ['ice', 'arasaka', 'scarlet', 'phosphor', 'amber']],
      wireframe: ['orbital', ['steel', 'amber', 'phosphor', 'mono-red']],
    } as const
    for (const id of ['code_editor', 'wireframe'] as const) {
      const [first, gone] = cut[id]
      for (const theme of gone) expect(styleFrom({ style: id, [themeKey(id)]: theme }), `${id} ${theme}`).toMatchObject({ style: id, themes: { [id]: first } })
    }
    // Mono keeps its own Ice and Arasaka.
    for (const theme of ['ice', 'arasaka']) expect(styleFrom({ style: 'terminal', colorway: theme }).themes.terminal).toBe(theme)
  })

  it('opens the one Cyber where a setting names a design it took the place of, in its first color', () => {
    for (const style of ['cyber', 'cyber_code']) expect(styleFrom({ style, theme_cyber: 'arasaka', theme_cyber_code: 'glow' })).toMatchObject({ style: 'exchange', themes: { exchange: 'amber' } })
    expect(styleFrom({ style: 'constructor' }).style).toBe('code_editor')
  })

  it('offers three designs, and keeps Mono and Contour out of the panel', () => {
    expect(PICKS.map((s) => s.label)).toEqual(['Code terminal', 'Wireframe terminal', 'Cyber'])
    expect(STYLES.map((s) => s.label).slice(3)).toEqual(['Mono', 'Contour'])
  })

  it('uses the original colorways in Mono and falls back from retired layouts', () => {
    expect(themeIds('terminal')).toEqual(['mono', 'arasaka', 'orbital', 'ice'])
    expect(styleFrom({style: 'abstract', colorway: 'arasaka'}).style).toBe('terminal')
    expect(styleRootClass('contour', 'abstract')).toBe('st-contour th-abstract')
  })
})

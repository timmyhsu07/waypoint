import { describe, expect, it } from 'vitest'
import { DEFAULTS as CYBER_CODE } from '../gallery/variants/cyber-code/settings'
import { DEFAULTS as CYBER } from '../gallery/variants/cyber-mono/settings'
import { DEFAULTS as WIREFRAME } from '../gallery/variants/phosphor-terminal/settings'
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
    for (const [id, d] of [['wireframe', WIREFRAME], ['cyber', CYBER], ['cyber_code', CYBER_CODE]] as const) {
      for (const k of Object.keys(d)) expect(lookKey(id, k)).toMatch(PATTERN)
      expect(themeIds(id)[0]).toBe(d.theme)
    }
  })

  it('offers the four designs, and keeps Mono and Contour out of the panel', () => {
    expect(PICKS.map((s) => s.label)).toEqual(['Code terminal', 'Wireframe terminal', 'Cyber + Mono', 'Cyber + code'])
    expect(STYLES.map((s) => s.label).slice(4)).toEqual(['Mono', 'Contour'])
  })

  it('uses the original colorways in Mono and falls back from retired layouts', () => {
    expect(themeIds('terminal')).toEqual(['mono', 'arasaka', 'orbital', 'ice'])
    expect(styleFrom({style: 'abstract', colorway: 'arasaka'}).style).toBe('terminal')
    expect(styleRootClass('contour', 'abstract')).toBe('st-contour th-abstract')
  })
})

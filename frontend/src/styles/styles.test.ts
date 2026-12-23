import { describe, expect, it } from 'vitest'
import {
  lookKey,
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
    expect(d.style).toBe('terminal')
    expect(styleFrom({style: 'topographic'}).style).toBe('terminal')
    const r = styleFrom({ style: 'contour', theme_contour: 'orbital', theme_code_editor: 'nope' })
    expect(r.style).toBe('contour')
    expect(r.themes.contour).toBe('orbital')
    expect(r.themes.code_editor).toBe('orbital')
    expect(styleFrom({ style: 'zzz' }).style).toBe('terminal')
  })

  it('offers only the three supported layouts', () => {
    expect(STYLES.map(s => s.label)).toEqual(['Code', 'Mono', 'Contour'])
  })

  it('uses the original colorways in Mono and falls back from retired layouts', () => {
    expect(themeIds('terminal')).toEqual(['mono', 'arasaka', 'orbital', 'ice'])
    expect(styleFrom({style: 'abstract', colorway: 'arasaka'}).style).toBe('terminal')
    expect(styleRootClass('contour', 'abstract')).toBe('st-contour th-abstract')
  })
})

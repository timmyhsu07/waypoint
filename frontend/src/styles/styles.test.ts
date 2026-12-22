import { describe, expect, it } from 'vitest'
import {
  lookKey,
  nextStyle,
  nextTheme,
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
    expect(themeKey('terminal')).toBeNull()
    expect(() => lookKey('terminal', 'Bad Key')).toThrow()
  })

  it('styleFrom defaults and falls back', () => {
    const d = styleFrom({})
    expect(d.style).toBe('terminal')
    expect(d.themes.topographic).toBe('alpine')
    const r = styleFrom({ style: 'contour', theme_contour: 'orbital', theme_code_editor: 'nope' })
    expect(r.style).toBe('contour')
    expect(r.themes.contour).toBe('orbital')
    expect(r.themes.code_editor).toBe('orbital')
    expect(styleFrom({ style: 'zzz' }).style).toBe('terminal')
  })

  it('wraps around', () => {
    expect(nextStyle('terminal')).toBe('code_editor')
    expect(nextStyle('contour')).toBe('terminal')
    expect(nextTheme('topographic', 'night')).toBe('alpine')
    expect(nextTheme('code_editor', 'mono')).toBe('daylight')
  })

  it('abstract has one theme', () => {
    expect(themeIds('abstract')).toEqual(['white_on_black'])
    expect(nextTheme('abstract', 'white_on_black')).toBe('white_on_black')
    expect(styleRootClass('abstract', 'white_on_black')).toBe('st-abstract th-white_on_black')
  })
})

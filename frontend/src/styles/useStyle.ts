import { startTransition, useCallback, useEffect, useState } from 'react'
import { getSettings, putSetting } from '../api'
import type { Look } from '../control'
import { DEFAULT_STYLE, nextStyle, nextTheme, STYLE_KEY, styleFrom, themeKey, defaultTheme, STYLES, type StyleId } from './styles'

/** The style and its theme, read from the settings once and saved as they change. Terminal's theme is look.theme. */
export function useStyle(look: Look, onLook: (patch: Partial<Look>) => void) {
  const [style, setStyleState] = useState<StyleId>(DEFAULT_STYLE)
  const [customRows, setCustomRows] = useState<Record<string, unknown>>({})
  const [themes, setThemes] = useState<Record<StyleId, string>>(
    () => Object.fromEntries(STYLES.map((s) => [s.id, defaultTheme(s.id)])) as Record<StyleId, string>,
  )

  const reload = useCallback(() => {
    getSettings()
      .then((s) => {
        const r = styleFrom(s)
        startTransition(() => {
          setCustomRows({ ...s })
          setStyleState(r.style)
          setThemes(r.themes)
        })
      })
      .catch(() => {})
  }, [])

  useEffect(reload, [reload])

  const theme = style === 'terminal' ? look.theme : themes[style]

  const setStyle = useCallback((id: StyleId) => {
    startTransition(() => setStyleState(id))
    putSetting(STYLE_KEY, id).catch(() => {})
  }, [])

  const setTheme = useCallback(
    (t: string) => {
      if (style === 'terminal') {
        onLook({ theme: t as Look['theme'] })
        return
      }
      setThemes((prev) => ({ ...prev, [style]: t }))
      const key = themeKey(style)
      if (key) putSetting(key, t).catch(() => {})
    },
    [style, onLook],
  )

  const cycleStyle = useCallback(() => setStyle(nextStyle(style)), [setStyle, style])
  const cycleTheme = useCallback(() => setTheme(nextTheme(style, theme)), [setTheme, style, theme])

  return { style, theme, customRows, reload, setStyle, setTheme, cycleStyle, cycleTheme }
}

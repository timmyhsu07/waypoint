import { startTransition, useCallback, useEffect, useState } from 'react'
import { getSettings, putSetting } from '../api'
import { DEFAULT_STYLE, themeIds, STYLE_KEY, styleFrom, themeKey, defaultTheme, STYLES, type StyleId } from './styles'

/** The style and its theme, read from the settings once and saved as they change. */
export function useStyle() {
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

  const setStyle = useCallback((id: StyleId, theme?: string) => {
    const valid = theme !== undefined && themeIds(id).includes(theme)
    startTransition(() => {
      setStyleState(id)
      if (valid) setThemes(prev => ({ ...prev, [id]: theme }))
    })
    if (valid) putSetting(themeKey(id), theme).catch(() => {})
    if (id !== style) putSetting(STYLE_KEY, id).catch(() => {})
  }, [style])

  const setTheme = useCallback((theme: string) => setStyle(style, theme), [setStyle, style])
  return { style, theme: themes[style], customRows, reload, setStyle, setTheme }
}

// Build 0.10 (CP-1, CP-2): the first two rows of Customize in the live app. Style names the design in use and
// switches to the next one; Theme shows this style's current theme and cycles it. A style with one theme shows
// Theme disabled. In the gallery there is no Style row and Theme cycles the design's own palettes.

import { ONE_THEME, themeRow, type ThemeChoice } from './styleThemes'

export function StyleRows({
  style,
  theme,
  themes,
  onTheme,
}: {
  style?: { label: string; next: () => void }
  theme: string
  themes: readonly ThemeChoice[]
  onTheme: (id: string) => void
}) {
  const row = themeRow(themes, theme)
  const ids = themes.map((t) => t.id)
  const after = ids[(Math.max(0, ids.indexOf(theme)) + 1) % ids.length]
  return (
    <>
      {style && (
        <div className="tp-ctl">
          <h2>Style</h2>
          <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={style.next} aria-label={`Style: ${style.label}. Switch to the next style`}>
            {style.label}
          </button>
        </div>
      )}
      <div className="tp-ctl">
        <h2>Theme</h2>
        <button
          type="button"
          className="tp-btn tp-btn-quiet tp-btn-sm"
          disabled={row.single}
          title={row.single ? ONE_THEME : undefined}
          onClick={() => onTheme(after)}
          aria-label={`Theme: ${row.label}. Switch to the next theme`}
        >
          {row.label}
        </button>
      </div>
    </>
  )
}

export const THEMES = [
  { id: 'mono', label: 'Mono' },
  { id: 'ice', label: 'Ice' },
  { id: 'arasaka', label: 'Arasaka' },
  { id: 'orbital', label: 'Orbital' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']

export const DEFAULT_THEME: ThemeId = 'mono'

/** Every theme defines all of these (theme.test.ts checks theme.css against this list). */
export const REQUIRED_VARS = [
  'bg', 'side', 'panel', 'line', 'line-hi', 'border', 'fg', 'bright', 'dim', 'accent', 'on-accent', 'block', 'hot',
  'hot-bg', 'hot-fg', 'road', 'route', 'you', 'ok', 'alert', 'event', 'rule', 'inv-bg', 'inv-fg', 'glow', 'due',
  'teal', 'due-teal', 'done',
] as const

export function isThemeId(v: unknown): v is ThemeId {
  return THEMES.some((t) => t.id === v)
}

/** A saved colorway as a theme: Scarlet was renamed Arasaka; Tokyo and anything unknown fall back to Mono. */
export function themeFrom(v: unknown): ThemeId {
  if (v === 'scarlet') return 'arasaka'
  return isThemeId(v) ? v : DEFAULT_THEME
}

/** Swap the th-* class on the root element; all colors follow from the variables. */
export function applyTheme(root: HTMLElement, id: ThemeId): void {
  for (const t of THEMES) root.classList.remove(`th-${t.id}`)
  root.classList.add(`th-${id}`)
}

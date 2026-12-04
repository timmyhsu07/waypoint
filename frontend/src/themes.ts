export const THEMES = [
  { id: 'orbital', label: 'Orbital' },
  { id: 'ice', label: 'Ice' },
  { id: 'scarlet', label: 'Scarlet' },
  { id: 'tokyo', label: 'Tokyo' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']

export const DEFAULT_THEME: ThemeId = 'orbital'

/** Every theme defines all of these (theme.test.ts checks theme.css against this list). */
export const REQUIRED_VARS = [
  'bg', 'side', 'panel', 'line', 'line-hi', 'border', 'fg', 'bright', 'dim', 'accent', 'on-accent', 'block', 'hot',
  'hot-bg', 'hot-fg', 'road', 'route', 'you', 'ok', 'alert', 'event', 'rule', 'inv-bg', 'inv-fg', 'glow',
] as const

export function isThemeId(v: unknown): v is ThemeId {
  return THEMES.some((t) => t.id === v)
}

/** Swap the th-* class on the root element; all colors follow from the variables. */
export function applyTheme(root: HTMLElement, id: ThemeId): void {
  for (const t of THEMES) root.classList.remove(`th-${t.id}`)
  root.classList.add(`th-${id}`)
}

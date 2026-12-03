export const THEMES = [
  { id: 'orbital', label: 'Orbital' },
  { id: 'arasaka', label: 'Arasaka' },
  { id: 'tokyo', label: 'Tokyo' },
  { id: 'scarlet', label: 'Scarlet' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']

export const DEFAULT_THEME: ThemeId = 'tokyo'

/** Every colorway defines all of these (theme.test.ts checks theme.css against this list). */
export const REQUIRED_VARS = [
  'bg', 'side', 'panel', 'panel-a', 'line', 'line-hi', 'border', 'fg', 'bright', 'dim', 'accent',
  'on-accent', 'block', 'hot', 'road', 'route', 'you', 'ok', 'alert', 'event', 'brand1', 'brand2',
] as const

export function isThemeId(v: unknown): v is ThemeId {
  return THEMES.some((t) => t.id === v)
}

/** Swap the th-* class on the root element; all colors follow from the variables. */
export function applyTheme(root: HTMLElement, id: ThemeId): void {
  for (const t of THEMES) root.classList.remove(`th-${t.id}`)
  root.classList.add(`th-${id}`)
}

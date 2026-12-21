import { THEMES } from '../themes'

export const STYLES = [
  { id: 'terminal', label: 'Terminal', themes: THEMES },
  {
    id: 'code_editor',
    label: 'Code editor',
    themes: [
      { id: 'orbital', label: 'Orbital' },
      { id: 'mono', label: 'Mono' },
      { id: 'daylight', label: 'Daylight' },
    ],
  },
  {
    id: 'topographic',
    label: 'Topographic',
    themes: [
      { id: 'alpine', label: 'Alpine' },
      { id: 'dusk', label: 'Dusk' },
      { id: 'overcast', label: 'Overcast' },
      { id: 'night', label: 'Night' },
    ],
  },
  { id: 'abstract', label: 'Abstract', themes: [{ id: 'white_on_black', label: 'White on black' }] },
  {
    id: 'contour',
    label: 'Contour',
    themes: [
      { id: 'abstract', label: 'Abstract' },
      { id: 'orbital', label: 'Orbital HUD' },
    ],
  },
] as const

export type StyleId = (typeof STYLES)[number]['id']
export type ThemeOf<S extends StyleId> = Extract<(typeof STYLES)[number], { id: S }>['themes'][number]['id']

export const STYLE_KEY = 'style'
export const DEFAULT_STYLE: StyleId = 'terminal'

const KEY_PATTERN = /^[a-z][a-z0-9_]{0,39}$/

function entry(style: StyleId) {
  return STYLES.find((s) => s.id === style) ?? STYLES[0]
}

export function themeIds(style: StyleId): string[] {
  return entry(style).themes.map((t) => t.id)
}

export function defaultTheme(style: StyleId): string {
  return entry(style).themes[0].id
}

/** The settings key a style's theme is saved under; Terminal's stays look.theme (colorway), so it has none. */
export function themeKey(style: StyleId): string | null {
  return style === 'terminal' ? null : `theme_${style}`
}

/** The settings key for one of a style's own look fields. */
export function lookKey(style: StyleId, key: string): string {
  const k = `look_${style}_${key}`
  if (!KEY_PATTERN.test(k)) throw new Error(`bad settings key: ${k}`)
  return k
}

export function isStyleId(v: unknown): v is StyleId {
  return STYLES.some((s) => s.id === v)
}

export function styleFrom(settings: Record<string, unknown>): { style: StyleId; themes: Record<StyleId, string> } {
  const raw = settings[STYLE_KEY]
  const style = isStyleId(raw) ? raw : DEFAULT_STYLE
  const themes = {} as Record<StyleId, string>
  for (const s of STYLES) {
    const key = themeKey(s.id)
    const v = key ? settings[key] : undefined
    themes[s.id] = typeof v === 'string' && themeIds(s.id).includes(v) ? v : defaultTheme(s.id)
  }
  return { style, themes }
}

export function nextStyle(id: StyleId): StyleId {
  const i = STYLES.findIndex((s) => s.id === id)
  return STYLES[(i + 1) % STYLES.length].id
}

export function nextTheme(style: StyleId, theme: string): string {
  const ids = themeIds(style)
  const i = ids.indexOf(theme)
  return ids[(i + 1) % ids.length]
}

export function styleRootClass(style: StyleId, theme: string): string {
  return `st-${style} th-${theme}`
}

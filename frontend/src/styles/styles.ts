export const STYLES = [
  {
    id: 'code_editor',
    label: 'Code',
    themes: [
      { id: 'orbital', label: 'Orbital' },
      { id: 'mono', label: 'Mono' },
      { id: 'daylight', label: 'Daylight' },
    ],
  },
  {
    id: 'terminal',
    label: 'Mono',
    themes: [
      { id: 'mono', label: 'White' },
      { id: 'arasaka', label: 'Red' },
      { id: 'orbital', label: 'Orbital' },
      { id: 'ice', label: 'Ice' },
    ],
  },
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

export function themeKey(style: StyleId): string {
  return style === 'terminal' ? 'colorway' : `theme_${style}`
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
    const v = settings[key]
    themes[s.id] = typeof v === 'string' && themeIds(s.id).includes(v) ? v : defaultTheme(s.id)
  }
  return { style, themes }
}

export function styleRootClass(style: StyleId, theme: string): string {
  return `st-${style} th-${theme}`
}

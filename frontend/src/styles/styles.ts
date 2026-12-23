/** The app's looks. A hidden one is not offered in the control panel; Search still opens it. */
export const STYLES = [
  {
    id: 'code_editor',
    label: 'Code terminal',
    themes: [
      { id: 'orbital', label: 'Orbital' },
      { id: 'ice', label: 'Ice' },
      { id: 'arasaka', label: 'Arasaka' },
      { id: 'scarlet', label: 'Scarlet' },
      { id: 'tokyo', label: 'Tokyo' },
      { id: 'phosphor', label: 'Phosphor' },
      { id: 'amber', label: 'Amber' },
      { id: 'mono', label: 'Mono' },
      { id: 'mono-red', label: 'Mono red' },
      { id: 'mono-blue', label: 'Mono blue' },
      { id: 'daylight', label: 'Daylight' },
    ],
  },
  {
    id: 'wireframe',
    label: 'Wireframe terminal',
    themes: [
      { id: 'orbital', label: 'Orbital' },
      { id: 'night', label: 'Night map' },
      { id: 'steel', label: 'Steel' },
      { id: 'amber', label: 'Amber' },
      { id: 'phosphor', label: 'Phosphor' },
      { id: 'mono-red', label: 'Mono red' },
      { id: 'mono-blue', label: 'Mono blue' },
      { id: 'ice', label: 'Ice' },
    ],
  },
  {
    id: 'cyber',
    label: 'Cyber + Mono',
    themes: [
      { id: 'mono', label: 'Mono' },
      { id: 'blue', label: 'Mono blue' },
      { id: 'red', label: 'Mono red' },
      { id: 'steel', label: 'Steel' },
      { id: 'daylight-steel', label: 'Steel light' },
      { id: 'orbital', label: 'Orbital' },
      { id: 'arasaka', label: 'Arasaka' },
      { id: 'night', label: 'Night map' },
    ],
  },
  {
    id: 'cyber_code',
    label: 'Cyber + code',
    themes: [
      { id: 'orbital', label: 'Orbital' },
      { id: 'glow', label: 'Glow' },
      { id: 'mono', label: 'Mono' },
      { id: 'steel', label: 'Steel' },
      { id: 'amber', label: 'Amber' },
      { id: 'night', label: 'Night map' },
    ],
  },
  {
    id: 'terminal',
    label: 'Mono',
    hidden: true,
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
    hidden: true,
    themes: [
      { id: 'abstract', label: 'Abstract' },
      { id: 'orbital', label: 'Orbital HUD' },
    ],
  },
] as const

/** The four designs the control panel offers. */
export const PICKS = STYLES.filter((s) => !('hidden' in s))

export type StyleId = (typeof STYLES)[number]['id']
export type ThemeOf<S extends StyleId> = Extract<(typeof STYLES)[number], { id: S }>['themes'][number]['id']

export const STYLE_KEY = 'style'
/** What a fresh install opens in. */
export const DEFAULT_STYLE: StyleId = 'code_editor'
/** The original frame: shown until the settings are read, or when they can't be, and the way out of a broken design. */
export const FRAME: StyleId = 'terminal'
/** Layouts that are gone. A setting that still names one opens the original frame, as it has since 0.10. */
const RETIRED = ['topographic', 'abstract']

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
  const style = isStyleId(raw) ? raw : RETIRED.includes(raw as string) ? FRAME : DEFAULT_STYLE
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

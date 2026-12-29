/** The app's looks. A hidden one is not offered in the control panel; Search still opens it. */
export const STYLES = [
  {
    id: 'code_editor',
    label: 'Code',
    themes: [
      { id: 'orbital', label: 'Orbital' },
      { id: 'tokyo', label: 'Tokyo' },
      { id: 'mono-red', label: 'Mono red' },
      { id: 'sumi', label: 'Sumi' },
      { id: 'wangan', label: 'Wangan' },
      { id: 'ghostwire', label: 'Ghostwire' },
      { id: 'solarized', label: 'Solarized' },
      { id: 'merge', label: 'Merge' },
    ],
  },
  {
    id: 'wireframe',
    label: 'Night City',
    themes: [
      { id: 'orbital', label: 'Orbital' },
      { id: 'night', label: 'Night map' },
      { id: 'ice', label: 'Ice' },
      { id: 'sumi', label: 'Sumi' },
      { id: 'wangan', label: 'Wangan' },
      { id: 'ghostwire', label: 'Ghostwire' },
      { id: 'sodium', label: 'Sodium' },
      { id: 'blackout', label: 'Blackout' },
    ],
  },
  {
    id: 'exchange',
    label: 'Terminal',
    themes: [
      { id: 'amber', label: 'Amber' },
      { id: 'crimson', label: 'Crimson' },
      { id: 'midnight', label: 'Midnight' },
      { id: 'steel', label: 'Steel' },
      { id: 'paper', label: 'Paper' },
      { id: 'bone', label: 'Bone' },
      { id: 'white', label: 'White' },
      { id: 'cobalt', label: 'Cobalt' },
      { id: 'ledger', label: 'Ledger' },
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

/** The designs the control panel offers. */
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
/** Designs another one took the place of (0.19: Cyber + Mono and Cyber + code). A setting that names one opens the new one. */
const MOVED: Record<string, StyleId> = { cyber: 'exchange', cyber_code: 'exchange' }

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
  const style = isStyleId(raw) ? raw : typeof raw === 'string' && Object.hasOwn(MOVED, raw) ? MOVED[raw] : RETIRED.includes(raw as string) ? FRAME : DEFAULT_STYLE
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

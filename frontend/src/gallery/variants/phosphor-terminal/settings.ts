// Phosphor terminal: its Customize defaults (a module constant, as useCustomize needs) and its six color schemes (colors in theme.css).
export const DEFAULTS = { theme: 'amber', texture: true, glow: true, todosOnMap: true }
export type Settings = typeof DEFAULTS

export const THEMES = [
  { id: 'amber', label: 'Amber' },
  { id: 'phosphor', label: 'Phosphor' },
  { id: 'orbital', label: 'Orbital' },
  { id: 'mono-red', label: 'Mono red' },
  { id: 'mono-blue', label: 'Mono blue' },
  { id: 'ice', label: 'Ice' },
]

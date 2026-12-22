// Cyber mono: its Customize defaults (a module constant, as useCustomize needs). `places` holds the Map boxes
// moved from their default spot, as JSON ({ id: [dx, dy] }); empty means none moved.
export const DEFAULTS = { theme: 'mono', scanlines: true, glow: 'full', places: '' }
export type Settings = typeof DEFAULTS

export const THEMES = [
  { id: 'mono', label: 'Mono', ink: '#ffffff' },
  { id: 'blue', label: 'Mono blue', ink: '#7aa7ff' },
  { id: 'red', label: 'Mono red', ink: '#ff5a5a' },
]

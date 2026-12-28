// The Settings page in three colors besides its text (0.19): a section's name, a switch that is on or the picked choice,
// and a value (a percentage, a key, a button). Picked for each color from the ones it already has, so a new color
// needs a line here; without one the page keeps the design's own.

export type Tones = { head: string; on: string; value: string; name?: string }
export const TONES: Record<string, Tones> = {
  orbital: { head: '#39d6c8', on: '#47ffa9', value: '#ff8a4a' },
  mono: { head: '#ffffff', on: '#f4f4f1', value: '#9d9d98', name: '#c4c4bf' },
  sumi: { head: '#aa0e28', on: '#1c1b19', value: '#6b5a3c' },
  wangan: { head: '#f5eaa8', on: '#4fb4ff', value: '#ff7a80' },
  ghostwire: { head: '#ff6a98', on: '#17e5c8', value: '#a9d4ff' },
  ice: { head: '#ffd98a', on: '#eaf8ff', value: '#7fc4ff' },
  night: { head: '#ffe34a', on: '#5df2ff', value: '#ff8ac0' },
  'mono-blue': { head: '#ffffff', on: '#7ba2ff', value: '#a9c0ff' },
  'mono-red': { head: '#ffffff', on: '#ff7272', value: '#ffb0b0' },
  tokyo: { head: '#bb9af7', on: '#9ece6a', value: '#e0af68' },
  daylight: { head: '#1f4fa8', on: '#0f6b3c', value: '#8a4300' },
  arasaka: { head: '#ffffff', on: '#ff6a6a', value: '#ffc9a8' },
  glow: { head: '#ffd27a', on: '#45ff7a', value: '#8fc4f0' },
  steel: { head: '#ffffff', on: '#a9d6ff', value: '#f0c98a' },
}
export const toneVars = (color: string): Record<string, string> => {
  const t = TONES[color]
  return t ? { '--s-head': t.head, '--s-on': t.on, '--s-val': t.value, ...(t.name && { '--x-fg': t.name }) } : {}
}

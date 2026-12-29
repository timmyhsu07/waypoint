// The Settings page in three colors besides its text (0.19): a section's name, a switch that is on or the picked choice,
// and a value (a percentage, a key, a button). Picked for each color from the ones it already has, so a new color
// needs a line here; without one the page keeps the design's own.

export type Tones = { head: string; on: string; value: string; name?: string }
export const TONES: Record<string, Tones> = {
  orbital: { head: '#39d6c8', on: '#47ffa9', value: '#ff8a4a' },
  sumi: { head: '#aa0e28', on: '#1c1b19', value: '#6b5a3c' },
  wangan: { head: '#f5eaa8', on: '#4fb4ff', value: '#ff7a80' },
  ghostwire: { head: '#ff6a98', on: '#17e5c8', value: '#a9d4ff' },
  ice: { head: '#ffd98a', on: '#eaf8ff', value: '#7fc4ff' },
  night: { head: '#ffe34a', on: '#5df2ff', value: '#ff8ac0' },
  'mono-red': { head: '#ffffff', on: '#ff7272', value: '#ffb0b0' },
  tokyo: { head: '#bb9af7', on: '#9ece6a', value: '#e0af68' },
  arasaka: { head: '#ffffff', on: '#ff6a6a', value: '#ffc9a8' },
  steel: { head: '#eef2f4', on: '#8fd0d8', value: '#e2b04a' },
  amber: { head: '#ffd98a', on: '#47ffa9', value: '#39d6c8' },
  crimson: { head: '#f6efe4', on: '#ff4b3b', value: '#d39a8c' },
  midnight: { head: '#f1f4f9', on: '#9fc2ff', value: '#e29a72' },
  paper: { head: '#b3231a', on: '#0d0c0b', value: '#4c4940' },
  bone: { head: '#fbf6e8', on: '#4fd796', value: '#e0a63a' },
  solarized: { head: '#1a659c', on: '#0f6f67', value: '#a83c0c' },
  merge: { head: '#4fd675', on: '#8be3a3', value: '#d9b8ff' },
  sodium: { head: '#fff1de', on: '#a8e6ff', value: '#ffd98c' },
  blackout: { head: '#ffffff', on: '#ffd98a', value: '#a6a9b0' },
  cobalt: { head: '#ffffff', on: '#86f7ff', value: '#ffe45c' },
  ledger: { head: '#08180e', on: '#28557f', value: '#0d6438' },
  white: { head: '#ffffff', on: '#eef0f2', value: '#9aa1a7' },
}
export const toneVars = (color: string): Record<string, string> => {
  const t = TONES[color]
  return t ? { '--s-head': t.head, '--s-on': t.on, '--s-val': t.value, ...(t.name && { '--x-fg': t.name }) } : {}
}

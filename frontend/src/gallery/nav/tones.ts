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
  steel: { head: '#eef2f4', on: '#8fd0d8', value: '#e2b04a' },
  amber: { head: '#ffd98a', on: '#47ffa9', value: '#39d6c8' },
  crimson: { head: '#f6efe4', on: '#ff4b3b', value: '#d39a8c' },
  midnight: { head: '#f1f4f9', on: '#9fc2ff', value: '#e29a72' },
  olive: { head: '#eef0d8', on: '#b6cc62', value: '#c9b53f' },
  paper: { head: '#b3231a', on: '#0d0c0b', value: '#4c4940' },
  bone: { head: '#fbf6e8', on: '#4fd796', value: '#e0a63a' },
  gruvbox: { head: '#fbf1c7', on: '#b8bb26', value: '#fabd2f' },
  nord: { head: '#eceff4', on: '#a3be8c', value: '#ebcb8b' },
  'rose-pine': { head: '#ebbcba', on: '#f6c177', value: '#9ccfd8' },
  solarized: { head: '#1a659c', on: '#0f6f67', value: '#a83c0c' },
  blueprint: { head: '#ffffff', on: '#bfe6d6', value: '#ffdc6b' },
  merge: { head: '#4fd675', on: '#8be3a3', value: '#d9b8ff' },
  kabukicho: { head: '#8cf0ff', on: '#ff62bc', value: '#ffd166' },
  taxi: { head: '#ffffff', on: '#3fe2f0', value: '#ff9a4d' },
  sodium: { head: '#fff1de', on: '#a8e6ff', value: '#ffd98c' },
  harbor: { head: '#f0fff7', on: '#6dffc0', value: '#ff9f5e' },
  blackout: { head: '#ffffff', on: '#ffd98a', value: '#a6a9b0' },
  daybreak: { head: '#1c1230', on: '#a81a56', value: '#a3380f' },
  phosphor: { head: '#ccffd6', on: '#8fdcb4', value: '#b8f060' },
  mainframe: { head: '#ffffff', on: '#5cf08a', value: '#f2ec6a' },
  plasma: { head: '#ffd9b8', on: '#ffe9cf', value: '#ffb35e' },
  cobalt: { head: '#ffffff', on: '#86f7ff', value: '#ffe45c' },
  vault: { head: '#f7eecb', on: '#86e2b8', value: '#dcae48' },
  ledger: { head: '#08180e', on: '#28557f', value: '#0d6438' },
  white: { head: '#ffffff', on: '#eef0f2', value: '#9aa1a7' },
}
export const toneVars = (color: string): Record<string, string> => {
  const t = TONES[color]
  return t ? { '--s-head': t.head, '--s-on': t.on, '--s-val': t.value, ...(t.name && { '--x-fg': t.name }) } : {}
}

// Topographic: the Map's Control panels (the app's Control menu) and where the towns go with them on.

import { mapSafe, mapSafeWide } from './frames'

export type PanelId = 'stats' | 'tokens' | 'now' | 'status' | 'log'
export const PANELS: { id: PanelId; label: string }[] = [
  { id: 'stats', label: 'Stats' },
  { id: 'tokens', label: 'Tokens' },
  { id: 'now', label: 'Now playing' },
  { id: 'status', label: 'Status' },
  { id: 'log', label: 'Log' },
]

export const mapSafeFor = (panels: PanelId[]) => (panels.length ? mapSafe : mapSafeWide)

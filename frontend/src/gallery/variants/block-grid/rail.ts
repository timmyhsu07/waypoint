// Block grid: the right rail's items, what the black tile can show on each screen.

import type { Screen } from '../../demo'
import type { IconName } from './parts'

export type PanelId = 'feature' | 'playing' | 'tokens' | 'search' | 'log'
export type RailItem = { id: PanelId; label: string; title: string; icon: IconName }

const FEATURE: Record<Screen, Omit<RailItem, 'id'>> = {
  map: { label: 'Playing', title: 'Now playing', icon: 'music' },
  today: { label: 'Next', title: 'Next event', icon: 'clock' },
  workspaces: { label: 'Memory', title: 'Memory', icon: 'chip' },
  notes: { label: 'Linked', title: 'Linked to dos', icon: 'link' },
  inbox: { label: 'Reply', title: 'Reply', icon: 'pen' },
  calendar: { label: 'Add', title: 'Add an event', icon: 'plus' },
  prep: { label: 'Hours', title: 'Hours this week', icon: 'hours' },
  models: { label: 'Cap', title: 'Daily token cap', icon: 'gauge' },
}

const SHARED: RailItem[] = [
  { id: 'playing', label: 'Playing', title: 'Now playing', icon: 'music' },
  { id: 'tokens', label: 'Tokens', title: 'Tokens, last 14 days', icon: 'tokens' },
  { id: 'search', label: 'Search', title: 'Search', icon: 'search' },
  { id: 'log', label: 'Log', title: 'Log', icon: 'log' },
]

/** The rail for a screen: its own feature first, then the shared panels (the Map's feature is now playing). */
export function railItems(screen: Screen): RailItem[] {
  const own: RailItem = { id: 'feature', ...FEATURE[screen] }
  return [own, ...SHARED.filter((s) => !(screen === 'map' && s.id === 'playing'))]
}


// Contour: the screens, one file each (screens-map, -today, -ws, -notes, -inbox, -cal, -prep, -models). Each centers one thing; lists sit to the sides; the contour language appears
// where it carries meaning (the land, the day's profile) and steps aside where reading matters.

import type { Demo } from '../../useDemo'
import type { Look } from './looks'
import { MapScreen } from './screens-map'
import { CalendarScreen } from './screens-cal'
import { InboxScreen } from './screens-inbox'
import { ModelsScreen } from './screens-models'
import { PrepScreen } from './screens-prep'
import { TodayScreen } from './screens-today'
import { NotesScreen } from './screens-notes'
import { WorkspacesScreen } from './screens-ws'

export type Opts = {
  look: Look
  /** Contour interval in GB. */
  interval: number
  labels: 'full' | 'names'
  motion: boolean
  narrow: boolean
  embed: boolean
  panels: Set<string>
  togglePanel: (id: string) => void
}

export type ScreenProps = { d: Demo; o: Opts }

export function ScreenView({ d, o }: ScreenProps) {
  switch (d.state.screen) {
    case 'map':
      return <MapScreen d={d} o={o} />
    case 'today':
      return <TodayScreen d={d} o={o} />
    case 'workspaces':
      return <WorkspacesScreen d={d} o={o} />
    case 'notes':
      return <NotesScreen d={d} o={o} />
    case 'inbox':
      return <InboxScreen d={d} o={o} />
    case 'calendar':
      return <CalendarScreen d={d} o={o} />
    case 'prep':
      return <PrepScreen d={d} o={o} />
    case 'models':
      return <ModelsScreen d={d} o={o} />
  }
}

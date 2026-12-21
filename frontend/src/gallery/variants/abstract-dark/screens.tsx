// Abstract, white on black: the eight screens. Each lives in its own file; this picks the one to show.

import type { Demo } from '../../useDemo'
import { CalendarScreen } from './calendar'
import { InboxScreen } from './inbox'
import { MapScreen } from './map'
import { ModelsScreen } from './models'
import { NotesScreen } from './notes'
import { PrepScreen } from './prep'
import { TodayScreen } from './today'
import { WorkspacesScreen } from './workspaces'

export function ScreenView({ d }: { d: Demo }) {
  switch (d.state.screen) {
    case 'map':
      return <MapScreen d={d} />
    case 'today':
      return <TodayScreen d={d} />
    case 'workspaces':
      return <WorkspacesScreen d={d} />
    case 'notes':
      return <NotesScreen d={d} />
    case 'inbox':
      return <InboxScreen d={d} />
    case 'calendar':
      return <CalendarScreen d={d} />
    case 'prep':
      return <PrepScreen d={d} />
    case 'models':
      return <ModelsScreen d={d} />
  }
}

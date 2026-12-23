// A new weekly agenda for Academic, by the app's own rule (notes/agenda.ts): the week that holds today, or the one
// after the newest agenda. The three code-like designs share it, so none of them names a page its own way.

import { AGENDA_DIR, agendaName, nextAgendaWeek } from '../../notes/agenda'

export function weekPage(pages: { path: string }[], iso: string, title: string): { title: string; path: string } {
  const w = nextAgendaWeek(
    pages.map((p) => p.path),
    new Date(`${iso}T12:00:00`),
  )
  return { title: `Week ${w.n}, ${title}`, path: `${AGENDA_DIR}/${agendaName(w.year, w.n, title)}.md` }
}

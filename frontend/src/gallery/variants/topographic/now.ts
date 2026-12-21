// Topographic: the shown moment's words, worked out from the data's `now` (no sample constants).

import { clockOf } from '../../demo'
import type { DemoData, WorkspaceId } from '../../sample'

export function nowOf(data: DemoData) {
  const c = clockOf(data.now)
  const dt = new Date(data.now)
  const weekday = dt.toLocaleString('en-US', { weekday: 'long' })
  const month = dt.toLocaleString('en-US', { month: 'long' })
  return {
    hour: c.hour,
    time: c.time,
    weekLabel: c.weekLabel,
    dateLong: `${weekday}, ${dt.getDate()} ${month}`,
    dateShort: `${weekday.slice(0, 3)} ${dt.getDate()} ${month.slice(0, 3)}`,
  }
}
export type Now = ReturnType<typeof nowOf>

/** A day name from the week's labels, or '' when the week is empty. */
export const dayName = (days: string[], i: number) => days[i] ?? ''

/** A note folder named like a workspace belongs to it; any other folder belongs to none. */
export function folderWs(folder: string, workspaces: { id: WorkspaceId; name: string }[]): WorkspaceId | null {
  return workspaces.find((w) => w.name === folder)?.id ?? null
}

import { createContext, useCallback, useContext, useState, type Dispatch, type SetStateAction } from 'react'
import type { Demo } from '../gallery/useDemo'
import { useKept } from './putBack'
import { useTodoDraft } from './todoDraft'

type Lines = Record<number, string>
type State<T> = [T, Dispatch<SetStateAction<T>>]
export const PrepDraft = createContext<State<string> | null>(null)
export const TaskDrafts = createContext<State<Lines> | null>(null)
export const CloseDrafts = createContext<State<Lines> | null>(null)

export function usePrepDraft() {
  const shared = useContext(PrepDraft)
  const local = useState('')
  return shared ?? local
}

export function useTaskDrafts() {
  const shared = useContext(TaskDrafts)
  const local = useState<Lines>({})
  return shared ?? local
}

/** Use numeric server IDs, so changing an active box or renaming it cannot
 * move unfinished text to a different workspace. Gallery cards stay local. */
export function useWorkspaceLine(kind: 'task' | 'close', id: number | undefined): [string, (text: string) => void] {
  const shared = useContext(kind === 'task' ? TaskDrafts : CloseDrafts)
  const [local, setLocal] = useState<Record<number, string>>({})
  const [lines, setLines] = shared && id !== undefined ? shared : [local, setLocal]
  const key = id ?? -1
  const set = useCallback((next: SetStateAction<string>) => setLines((prev) => ({ ...prev, [key]: typeof next === 'function' ? next(prev[key] ?? '') : next })), [setLines, key])
  return useKept([lines[key] ?? '', set])
}

export function useBoxLine(d: Demo, kind: 'task' | 'close', slug: string) {
  const box = d.state.data.workspaces.find(w => w.id === slug)
  return useWorkspaceLine(kind, box?.nodeId)
}

/** The Notes page's "this week" line, kept beside the workspaces' lines; no workspace has this ID. */
const WEEK_LINE = -2

/** The unfinished text of a design's add field: Today's line, a workspace's (by name) or this week's. */
export function useAddLine(d: Demo, box?: string, week = false): [string, (text: string) => void] {
  const today = useTodoDraft()
  const id = box === undefined ? undefined : d.state.data.workspaces.find((w) => w.name === box)?.nodeId
  const other = useWorkspaceLine('task', week ? WEEK_LINE : id)
  return box === undefined && !week ? today : other
}

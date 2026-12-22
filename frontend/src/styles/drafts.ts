import { createContext, useContext, useState, type Dispatch, type SetStateAction } from 'react'
import type { Demo } from '../gallery/useDemo'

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
  return [lines[key] ?? '', text => setLines(prev => ({ ...prev, [key]: text }))]
}

export function useBoxLine(d: Demo, kind: 'task' | 'close', slug: string) {
  const box = d.state.data.workspaces.find(w => w.id === slug)
  return useWorkspaceLine(kind, box?.nodeId)
}

import { createContext, useContext, useEffect, useRef } from 'react'
import type { PageEvent } from '../pages'
import type { Demo } from '../gallery/useDemo'

export const ToolsContext = createContext<(() => void) | null>(null)
export const SelectionContext = createContext<ReturnType<typeof createSelections> | null>(null)
export type Selections = { notes?: string; inbox?: string; workspaces?: number }

export function createSelections() {
  const values: Selections = {}
  return {
    values,
    remember<K extends keyof Selections>(page: K, value: Selections[K]) { values[page] = value },
  }
}

/** The active page owns the selection. Keep identifiers only, in this window. */
export function useRememberSelection<K extends keyof Selections>(active: boolean, page: K, value: Selections[K] | null) {
  const selections = useContext(SelectionContext)
  useEffect(() => {
    if (active && selections && value != null) selections.remember(page, value)
  }, [active, page, selections, value])
}

export function pageTarget(page: PageEvent['page'], selections: Selections): PageEvent {
  if (page === 'notes') return { type: 'page', page, path: selections.notes }
  if (page === 'inbox') return { type: 'page', page, thread: selections.inbox }
  if (page === 'workspaces') return { type: 'page', page, box: selections.workspaces }
  return { type: 'page', page }
}

export function useDesignSelections(d: Demo) {
  const selections = useContext(SelectionContext)
  // Each group loads independently. Reapply its selection once, by stable id.
  const restored = useRef({ inbox: false, notes: false, workspaces: false })
  const { state, selectMail, selectNote, selectWorkspace } = d
  const data = state.data
  const mail = data?.mail
  const notes = data?.notes
  const workspaces = data?.workspaces
  useEffect(() => {
    if (!selections || !mail?.length || restored.current.inbox) return
    restored.current.inbox = true
    const id = selections.values.inbox
    if (id && mail.some(m => m.id === id)) selectMail(id)
  }, [selections, mail, selectMail])
  useEffect(() => {
    if (!selections || !notes?.length || restored.current.notes) return
    restored.current.notes = true
    const id = selections.values.notes
    if (id && notes.some(n => n.id === id)) selectNote(id)
  }, [selections, notes, selectNote])
  useEffect(() => {
    if (!selections || !workspaces?.length || restored.current.workspaces) return
    restored.current.workspaces = true
    const id = selections.values.workspaces
    if (id === undefined) return
    const index = workspaces.findIndex(w => w.nodeId === id)
    if (index >= 0) selectWorkspace(index)
  }, [selections, workspaces, selectWorkspace])
  useRememberSelection(state.screen === 'inbox' && !!mail?.length, 'inbox', state.mailId)
  useRememberSelection(state.screen === 'notes' && !!notes?.length, 'notes', state.noteId)
  useRememberSelection(state.screen === 'workspaces', 'workspaces', workspaces?.[state.wsIndex]?.nodeId)
}

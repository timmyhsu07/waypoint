// The Notes tree's state, shared by the designs: which view, which folders were folded by hand, and adding a page.

import { useMemo, useState } from 'react'
import type { Hub } from './hub'
import { noteRows, topAdd, type Add, type NoteRow, type TreeView } from './dates'
import type { Page } from './notes'

export const TREE_VIEWS: { id: TreeView; label: string }[] = [
  { id: 'dates', label: 'By date' },
  { id: 'workspaces', label: 'By workspace' },
]
const KEY = 'waypoint.notes.tree'
/** Which way the Notes tree is sorted, and saving it; Settings changes the same one. */
export const readTreeView = (): TreeView => {
  try {
    return window.localStorage.getItem(KEY) === 'workspaces' ? 'workspaces' : 'dates'
  } catch {
    return 'dates'
  }
}

export function saveTreeView(next: TreeView) {
  try {
    window.localStorage.setItem(KEY, next)
  } catch {
    // Storage can be off; the view is then forgotten on reload.
  }
}

export function useNoteTree(hub: Hub) {
  const [view, setState] = useState<TreeView>(readTreeView)
  const [shut, setShut] = useState<Record<string, boolean>>({})
  const { pages, page, workspaces, v } = hub
  const iso = v.now.iso
  const rows = useMemo(() => noteRows<Page>(pages, { view, iso, shut, current: page.id, workspaces }), [pages, view, iso, shut, page.id, workspaces])
  const [form, setForm] = useState<string | null>(null)
  const make = (r: NoteRow | 'top', add: Add | undefined, title: string, dated = true) => {
    if (!add || (add.ask && !title)) return
    const made = add.make(title, dated)
    if (r !== 'top') setShut((s) => ({ ...s, [r.key]: false }))
    hub.addPage(made.title, r === 'top' ? '' : (workspaces.find((w) => w.id === r.ws)?.name ?? ''), made.path)
    setForm(null)
  }
  return {
    view,
    rows,
    setView: (next: TreeView) => {
      setState(next)
      saveTreeView(next)
    },
    toggle: (r: NoteRow) => setShut((s) => ({ ...s, [r.key]: r.open })),
    /** The form that is open: a folder's key, 'top', or null. */
    form,
    setForm,
    /** The + of a folder, or of the whole tree: makes the page at once, or opens the form that asks for its title. */
    press: (r: NoteRow | 'top') => {
      const add = r === 'top' ? topAdd(view, iso) : r.add
      const key = r === 'top' ? 'top' : r.key
      if (add?.ask) return setForm(form === key ? null : key)
      make(r, add, '')
    },
    create: (r: NoteRow | 'top', title: string, dated = true) => make(r, r === 'top' ? topAdd(view, iso) : r.add, title.trim(), dated),
  }
}
export type NoteTreeState = ReturnType<typeof useNoteTree>

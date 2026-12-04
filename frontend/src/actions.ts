// P2 action panel: what each row can do, in panel order, each with its single-key shortcut.

import type { NodeRow, TabRow, WindowRow } from './api'
import type { View } from './nav'
import { tabTitle } from './providers/tabs'
import type { Action } from './providers/types'
import { windowTitle } from './providers/windows'
import type { ShellMessage } from './shell'

export const LOCKED = 'Locked: press L to unlock'
/** The app that hosts the extension's tabs (decisions.md: the extension lives in Chrome's Timothy profile). */
export const CHROME = 'com.google.Chrome'

export type ActionDeps = {
  post: (m: ShellMessage) => void
  patchWindow: (id: number, change: { node_id?: number | null; locked?: boolean }) => Promise<unknown>
  forgetWindow: (id: number) => Promise<void>
  open: (view: View) => void
  /** Shows the status message and refreshes the list. */
  done: (status: string) => void
}

/** On bar: Focus, Store, Close, Lock, Move. Stored: no Store. Closed: Reopen, Lock, Move, Forget. */
export function windowActions(row: WindowRow, deps: ActionDeps): Action[] {
  const title = windowTitle(row)
  const locked = row.locked ? LOCKED : undefined
  const lock: Action = {
    id: 'lock',
    label: row.locked ? 'Unlock' : 'Lock',
    key: 'L',
    run: async () => {
      await deps.patchWindow(row.id, { locked: !row.locked })
      deps.done(`${row.locked ? 'Unlock' : 'Lock'}: ${title}`)
    },
  }
  const move: Action = {
    id: 'move',
    label: 'Move to category',
    key: 'M',
    run: () => deps.open({ kind: 'move', windowId: row.id, title }),
  }
  const wid = row.wid
  if (row.mode === 'closed' || wid === null) {
    const reopen: Action = {
      id: 'reopen',
      label: 'Reopen',
      key: '↵',
      run: () => deps.post({ type: 'reopen', bundle_id: row.bundle_id, pointer: row.pointer }),
    }
    const forget: Action = {
      id: 'forget',
      label: 'Forget',
      key: 'F',
      disabled: locked,
      run: async () => {
        await deps.forgetWindow(row.id)
        deps.done(`Forget: ${title}`)
      },
    }
    return [reopen, lock, move, forget]
  }
  const shell = (type: 'store' | 'close', label: string, key: string): Action => ({
    id: type,
    label,
    key,
    disabled: locked,
    run: () => {
      deps.post({ type, wid })
      deps.done(`${label}: ${title}`)
    },
  })
  const focus: Action = {
    id: 'focus',
    label: 'Focus',
    key: '↵',
    run: () => deps.post({ type: 'focus', wid, space: row.space }),
  }
  const close = shell('close', 'Close', 'C')
  return row.mode === 'stored'
    ? [focus, close, lock, move]
    : [focus, shell('store', 'Store', 'S'), close, lock, move]
}

/** A category: Open, Rename, Delete. Unsorted can only be opened. */
export function nodeActions(node: NodeRow | 'unsorted', deps: Pick<ActionDeps, 'open'>): Action[] {
  if (node === 'unsorted') {
    return [
      {
        id: 'open',
        label: 'Open',
        key: '↵',
        run: () => deps.open({ kind: 'node', node: 'unsorted', title: 'Unsorted' }),
      },
    ]
  }
  return [
    { id: 'open', label: 'Open', key: '↵', run: () => deps.open({ kind: 'node', node: node.id, title: node.name }) },
    {
      id: 'rename',
      label: 'Rename',
      key: 'R',
      run: () => deps.open({ kind: 'prompt', purpose: 'rename', nodeId: node.id, title: node.name }),
    },
    {
      id: 'delete',
      label: 'Delete',
      key: 'D',
      run: () => deps.open({ kind: 'confirm', nodeId: node.id, title: node.name, windows: node.windows }),
    },
  ]
}

/** A letter typed while the panel is open: the action it runs, the reason it can't, or nothing. */
export function panelKey(actions: Action[], key: string): { run: Action } | { refused: string } | null {
  if (key.length !== 1) return null
  const action = actions.find((a) => a.key === key.toUpperCase())
  if (!action) return null
  return action.disabled ? { refused: action.disabled } : { run: action }
}

export type TabActionDeps = {
  focusTab: (id: number) => Promise<void>
  closeTab: (id: number) => Promise<void>
  post: (m: ShellMessage) => void
  /** Shows the status message and refreshes the list. */
  done: (status: string) => void
}

/**
 * L3: Focus, Close, Copy link. Focus makes the tab active and its window key in Chrome, then has Hammerspoon
 * activate Chrome, which moves macOS to that window's Space; if Chrome refuses, it throws and the HUD stays.
 */
export function tabActions(tab: TabRow, deps: TabActionDeps): Action[] {
  const title = tabTitle(tab)
  return [
    {
      id: 'focus',
      label: 'Focus',
      key: '↵',
      run: async () => {
        await deps.focusTab(tab.id)
        deps.post({ type: 'activate', bundle_id: CHROME })
      },
    },
    {
      id: 'close',
      label: 'Close',
      key: 'C',
      run: async () => {
        await deps.closeTab(tab.id)
        deps.done(`Close: ${title}`)
      },
    },
    {
      id: 'copy',
      label: 'Copy link',
      key: 'U',
      run: () => {
        deps.post({ type: 'copy', text: tab.url })
        deps.done(`Copied: ${title}`)
      },
    },
  ]
}

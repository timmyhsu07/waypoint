// N1 + N4: the pushed views that aren't searches. Each is a small provider, so it reuses the list,
// the selection and Enter: the Move picker, the category name prompt and the delete confirm.

import type { NodeRow } from './api'
import type { View } from './nav'
import type { Item, Provider } from './providers/types'
import { score } from './search/fuzzy'

export type ViewDeps = {
  /** The categories as last loaded. */
  nodes: () => NodeRow[]
  createNode: (name: string) => Promise<NodeRow>
  renameNode: (id: number, name: string) => Promise<NodeRow>
  deleteNode: (id: number) => Promise<{ moved: number }>
  patchWindow: (id: number, change: { node_id: number | null }) => Promise<unknown>
  /** 0.22, the popup: the move that can be undone. It says itself what went wrong, and then answers false. */
  move?: (id: number, box: { id: number | null; name: string }) => Promise<boolean>
  /** Done: show the status, then go back one view (or to the root) and refresh. */
  finish: (status: string, toRoot: boolean) => void
  /** Refused: show the message and stay in the view. */
  fail: (message: string) => void
}

type Pushed = Exclude<View, { kind: 'root' } | { kind: 'node' }>

function windows(n: number): string {
  return n === 1 ? '1 window' : `${n} windows`
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function provider(id: string, label: string, search: (q: string) => Item[], enter: (item: Item) => Promise<void>, verb: string): Provider {
  return {
    id,
    label,
    refresh: async () => {},
    search: (q) => search(q),
    actions: (item) => [{ id, label: verb, key: '↵', run: () => enter(item) }],
  }
}

function moveView(view: Extract<Pushed, { kind: 'move' }>, deps: ViewDeps): Provider {
  let name = ''
  const file = async (nodeId: number | null, nodeName: string) => {
    if (deps.move) {
      if (!(await deps.move(view.windowId, { id: nodeId, name: nodeName }))) return
    } else {
      await deps.patchWindow(view.windowId, { node_id: nodeId })
    }
    deps.finish(`Moved: ${view.title} → ${nodeName}`, false)
  }
  const search = (q: string): Item[] => {
    name = q.trim()
    const rows = deps.nodes()
    const all: Item[] = [
      ...rows.map((n): Item => ({ key: `move:${n.id}`, kind: 'node', code: 'BOX', title: n.name })),
      { key: 'move:unsorted', kind: 'node', code: 'UNSORTED', title: 'Unsorted' },
    ]
    if (name === '') return all
    const hits = all
      .map((item, i) => ({ s: score(name, item.title), i, item }))
      .filter((h) => h.s > 0)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((h) => h.item)
    const exact = rows.some((n) => n.name.toLowerCase() === name.toLowerCase()) || name.toLowerCase() === 'unsorted'
    return exact ? hits : [...hits, { key: 'move:new', kind: 'node', code: 'NEW', title: `New box: ${name}` }]
  }
  const enter = async (item: Item) => {
    try {
      if (item.key === 'move:new') {
        const created = await deps.createNode(name)
        await file(created.id, created.name)
      } else if (item.key === 'move:unsorted') {
        await file(null, 'Unsorted')
      } else {
        const node = deps.nodes().find((n) => `move:${n.id}` === item.key)
        if (node) await file(node.id, node.name)
      }
    } catch (e) {
      deps.fail(message(e))
    }
  }
  return provider('move', 'MOVE TO', search, enter, 'Move here')
}

function promptView(view: Extract<Pushed, { kind: 'prompt' }>, deps: ViewDeps): Provider {
  let name = ''
  const creating = view.purpose === 'new-node'
  const search = (q: string): Item[] => {
    name = q.trim()
    const title = creating
      ? name
        ? `Create box: ${name}`
        : 'Type a name for the new box'
      : name
        ? `Rename ${view.title} to ${name}`
        : `Type a new name for ${view.title}`
    return [{ key: 'prompt', kind: 'node', code: creating ? 'NEW' : 'BOX', title }]
  }
  const enter = async () => {
    if (name === '') return deps.fail('Type a name first')
    try {
      if (creating) {
        const created = await deps.createNode(name)
        deps.finish(`Created: ${created.name}`, false)
      } else if (view.nodeId !== undefined) {
        const renamed = await deps.renameNode(view.nodeId, name)
        deps.finish(`Renamed: ${view.title} → ${renamed.name}`, false)
      }
    } catch (e) {
      deps.fail(message(e))
    }
  }
  return provider('prompt', creating ? 'NEW BOX' : 'RENAME', search, enter, creating ? 'Create' : 'Rename')
}

function confirmView(view: Extract<Pushed, { kind: 'confirm' }>, deps: ViewDeps): Provider {
  const verb = view.windows === 1 ? 'moves' : 'move'
  const item: Item = {
    key: 'confirm',
    kind: 'node',
    code: 'BOX',
    title: `Delete ${view.title}: its ${windows(view.windows)} ${verb} to Unsorted`,
  }
  const enter = async () => {
    try {
      const { moved } = await deps.deleteNode(view.nodeId)
      deps.finish(`Deleted: ${view.title} · ${windows(moved)} moved to Unsorted`, true)
    } catch (e) {
      deps.fail(message(e))
    }
  }
  return provider('confirm', 'DELETE BOX', () => [item], enter, 'Delete')
}

/** The provider for a pushed view (Move, prompt, confirm). */
export function viewProvider(view: Pushed, deps: ViewDeps): Provider {
  switch (view.kind) {
    case 'move':
      return moveView(view, deps)
    case 'prompt':
      return promptView(view, deps)
    case 'confirm':
      return confirmView(view, deps)
  }
}

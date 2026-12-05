// P3 push/pop navigation: the switcher is a stack of views, the root at the bottom (Raycast-style).

import type { Scope } from './providers/types'

export type View =
  | { kind: 'root' }
  | { kind: 'node'; node: number | 'unsorted'; title: string }
  | { kind: 'move'; windowId: number; title: string }
  | { kind: 'prompt'; purpose: 'new-node' | 'rename'; nodeId?: number; title: string }
  | { kind: 'confirm'; nodeId: number; title: string; windows: number }

export const ROOT: View = { kind: 'root' }

export function push(stack: View[], view: View): View[] {
  return [...stack, view]
}

/** Never removes the root. */
export function pop(stack: View[]): View[] {
  return stack.length > 1 ? stack.slice(0, -1) : stack
}

export function top(stack: View[]): View {
  return stack[stack.length - 1] ?? ROOT
}

/** A category view searches only that category; every other view searches everything. */
export function scopeOf(view: View): Scope | null {
  return view.kind === 'node' ? { node: view.node } : null
}

export type EscState = { stack: View[]; query: string; panelOpen: boolean }
export type EscStep = 'close-panel' | 'back' | 'clear' | 'close-palette'

/** What Esc does now: close the action panel, else go back a view, else clear the query, else close the
 * palette (the page under it stays). */
export function escape({ stack, query, panelOpen }: EscState): EscStep {
  if (panelOpen) return 'close-panel'
  if (stack.length > 1) return 'back'
  if (query !== '') return 'clear'
  return 'close-palette'
}

const ESC_LABEL: Record<EscStep, string> = {
  'close-panel': 'Close actions',
  back: 'Back',
  clear: 'Clear',
  'close-palette': 'Close',
}

export function escLabel(state: EscState): string {
  return ESC_LABEL[escape(state)]
}

export function placeholder(view: View): string {
  switch (view.kind) {
    case 'root':
      return 'Search boxes, windows, tabs, commands'
    case 'node':
      return 'Filter this box'
    case 'move':
      return `Move ${view.title} to which box?`
    case 'prompt':
      return view.purpose === 'new-node' ? 'Name the new box' : `New name for ${view.title}`
    case 'confirm':
      return `Delete ${view.title}?`
  }
}

// P3 push/pop navigation: the switcher is a stack of views, the root at the bottom (Raycast-style).

export type View =
  | { kind: 'root' }
  | { kind: 'node'; node: number | 'unsorted'; title: string }
  | { kind: 'move'; windowId: number; title: string }
  | { kind: 'prompt'; purpose: 'new-node' | 'rename'; nodeId?: number; title: string }
  | { kind: 'confirm'; nodeId: number; title: string; windows: number }

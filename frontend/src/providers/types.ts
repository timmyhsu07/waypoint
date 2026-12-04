// P1: every source the switcher searches is a Provider.

export type Item = {
  key: string
  kind: 'window' | 'command'
  title: string
  sub?: string
  tag?: string
  hint?: string
}

export type Action = { id: string; label: string; run: () => void }

export interface Provider {
  readonly id: string
  readonly label: string
  /** Reload data from its source. A failure keeps the data it had. */
  refresh(): Promise<void>
  /** Synchronous, over data already in memory; best match first. */
  search(query: string): Item[]
  /** actions(item)[0] is what Enter does. */
  actions(item: Item): Action[]
}

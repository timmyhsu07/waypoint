// P1: every source the switcher searches is a Provider.

export type Item = {
  key: string
  kind: 'window' | 'node' | 'command' | 'tab' | 'mail' | 'task' | 'prep' | 'event' | 'note' | 'guide'
  /** The row's kind column: BOX, UNSORTED, WINDOW, TAB, TO DO, MAIL, COMMAND, NEW, REVIEW, LOG, EVENT, NOTE, IN. */
  code: string
  title: string
  sub?: string
  tag?: string
  hint?: string
}

/** key is '↵' for the first action (what Enter does) and a capital letter for the others. */
export type Action = {
  id: string
  label: string
  key: string
  /** Why it can't run now (shown instead of running), e.g. 'Locked: press L to unlock'. */
  disabled?: string
  run: () => void | Promise<void>
}

/** Search inside one category, or inside Unsorted. */
export type Scope = { node: number | 'unsorted' }

export interface Provider {
  readonly id: string
  readonly label: string
  /** A fallback (Add to do): its group comes after every other, however well it matches. */
  readonly last?: boolean
  /** A typed prefix this provider answers (`lc ...`): its group then comes before the others. */
  leads?(query: string): boolean
  /** Reload data from its source. A failure keeps the data it had. */
  refresh(): Promise<void>
  /** Synchronous, over data already in memory; best match first. scope null is the root. */
  search(query: string, scope: Scope | null): Item[]
  /** actions(item)[0] is what Enter does. */
  actions(item: Item): Action[]
}

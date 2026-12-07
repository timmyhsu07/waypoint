// P10: guided search in the bottom bar. Step 1 picks a tab to search (each says what it searches); step 2
// searches only inside it. Typing before picking a tab searches everything, with "Search in <tab>" rows first.

import { score } from './fuzzy'

export type GuideTab = {
  id: string
  label: string
  /** What it searches, shown beside the tab. */
  what: string
  /** The palette providers it searches. */
  providers: string[]
  /** A prefix its provider answers to (Prep's `lc`). */
  prefix?: string
}

export const GUIDE_TABS: GuideTab[] = [
  { id: 'workspaces', label: 'Workspaces', what: 'your boxes, by name', providers: ['nodes'] },
  { id: 'windows', label: 'Windows', what: 'open and closed app windows', providers: ['windows'] },
  { id: 'tabs', label: 'Chrome tabs', what: 'tabs open in Chrome', providers: ['tabs'] },
  { id: 'todos', label: 'To dos', what: 'open to dos, or add one', providers: ['tasks', 'add'] },
  { id: 'inbox', label: 'Inbox', what: 'mail threads, by sender and subject', providers: ['mail'] },
  { id: 'calendar', label: 'Calendar', what: 'events, 2 weeks back to 6 ahead', providers: ['calendar'] },
  { id: 'notes', label: 'Notes', what: 'note pages, by name', providers: ['notes'] },
  { id: 'prep', label: 'Prep', what: 'LeetCode reviews due, or log one', providers: ['prep'], prefix: 'lc' },
  { id: 'commands', label: 'Commands', what: 'pages, sync, themes and more', providers: ['commands'] },
]

/** Every tab for nothing typed; else the tabs whose name matches, best first. */
export function tabsFor(query: string): GuideTab[] {
  if (query.trim() === '') return GUIDE_TABS
  return GUIDE_TABS.map((t) => ({ t, s: score(query, t.label) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.t)
}

/** The provider ids a tab searches; null (no tab) means all of them. */
export function providersFor(tab: GuideTab | null): string[] | null {
  return tab ? tab.providers : null
}

/** The query its providers get: Prep's reads as `lc <query>`. */
export function queryFor(tab: GuideTab | null, query: string): string {
  if (!tab?.prefix) return query
  return query.trim() === '' ? tab.prefix : `${tab.prefix} ${query}`
}

/** What a tab with no results says: what it searches before typing, that nothing matched after. */
export function emptyText(tab: GuideTab | null, query: string): string | undefined {
  if (!tab) return undefined
  const q = query.trim()
  return q === '' ? `Type to search ${tab.what}` : `Nothing in ${tab.label} matches "${q}"`
}

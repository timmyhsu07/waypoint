// H1: `lc` in the switcher. `lc` alone lists the reviews due (Enter opens the problem, L logs it on the Prep
// page); `lc <slug or URL>` first offers to log that problem, then the due ones that match. Logging goes to the
// Prep page with the add row filled in, so the verdict and confidence are still asked.

import type { DueReview, Prep } from '../api'
import { reviewLabel, slugFrom } from '../prep/labels'
import { score } from '../search/fuzzy'
import type { Action, Item, Provider } from './types'

type Deps = {
  fetchPrep: () => Promise<Prep>
  openUrl: (url: string) => void
  /** Go to the Prep page with the add row filled with this slug. */
  goPrep: (prefill: string) => void
  today: () => string
}

const WORD = 'lc'

/** The text after `lc`, or null when the query isn't an lc query. */
function rest(query: string): string | null {
  const q = query.trimStart()
  const [first] = q.split(/\s/, 1)
  if (first.toLowerCase() !== WORD) return null
  return q.slice(first.length).trim()
}

export function prepProvider(deps: Deps): Provider {
  let due: DueReview[] = []

  const toItem = (r: DueReview): Item => ({
    key: `lc:${r.slug}`,
    kind: 'prep',
    code: 'REVIEW',
    title: r.title,
    sub: reviewLabel(r.step, r.due_date, deps.today()),
    tag: r.difficulty?.toUpperCase(),
  })

  return {
    id: 'prep',
    label: 'PREP',

    leads(query) {
      return rest(query) !== null
    },

    async refresh() {
      due = (await deps.fetchPrep()).due
    },

    search(query, scope) {
      const r = rest(query)
      if (scope !== null || r === null) return []
      if (r === '') return due.map(toItem)
      const slug = slugFrom(r)
      const log: Item[] = slug
        ? [{ key: `lc-log:${slug}`, kind: 'prep', code: 'LOG', title: `Log an attempt: ${slug}` }]
        : []
      const words = slug ? slug.replace(/-/g, ' ') : r
      const hits = due.filter((d) => score(words, d.title) > 0 || (slug !== null && d.slug === slug))
      return slug ? [...log, ...hits.map(toItem)] : []
    },

    actions(item): Action[] {
      if (item.key.startsWith('lc-log:')) {
        const slug = item.key.slice('lc-log:'.length)
        return [{ id: 'log', label: 'Log', key: '↵', run: () => deps.goPrep(slug) }]
      }
      if (!item.key.startsWith('lc:')) return []
      const slug = item.key.slice('lc:'.length)
      const r = due.find((d) => d.slug === slug)
      return [
        { id: 'open', label: 'Open', key: '↵', run: () => r && deps.openUrl(r.url) },
        { id: 'log', label: 'Log', key: 'L', run: () => deps.goPrep(slug) },
      ]
    },
  }
}

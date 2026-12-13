// C5: inbox threads in the palette. Like tabs, they show only when typing at the root; Read opens the Inbox
// on that thread, and Original (C6) shows it in Gmail, in Chrome.

import type { MailThread } from '../api'
import { score } from '../search/fuzzy'
import type { Action, Item, Provider } from './types'

export type MailActionDeps = {
  read: (threadId: string) => void
  original: (threadId: string) => Promise<void>
}

type Deps = {
  fetchMail: () => Promise<MailThread[]>
  act: MailActionDeps
}

const MAX_ROWS = 20

function toItem(t: MailThread): Item {
  return {
    key: `mail:${t.thread_id}`,
    kind: 'mail',
    code: 'MAIL',
    title: t.subject.trim() === '' ? '(no subject)' : t.subject,
    sub: t.from_name || t.from_addr,
    tag: t.unread ? 'UNREAD' : undefined, // triage is off since 0.7: no REPLY tag
  }
}

export function mailProvider(deps: Deps): Provider {
  let rows: MailThread[] = []

  return {
    id: 'mail',
    label: 'MAIL',

    async refresh() {
      rows = await deps.fetchMail()
    },

    search(query, scope) {
      if (scope !== null || query.trim() === '') return []
      const hits: { s: number; t: MailThread }[] = []
      for (const t of rows) {
        const s = score(query, `${t.subject} ${t.from_name} ${t.from_addr}`)
        if (s > 0) hits.push({ s, t })
      }
      hits.sort((a, b) => b.s - a.s || b.t.date_ms - a.t.date_ms)
      return hits.slice(0, MAX_ROWS).map((h) => toItem(h.t))
    },

    actions(item): Action[] {
      if (!item.key.startsWith('mail:')) return []
      const id = item.key.slice('mail:'.length)
      return [
        { id: 'read', label: 'Read', key: '↵', run: () => deps.act.read(id) },
        { id: 'original', label: 'Original', key: 'O', run: () => deps.act.original(id) },
      ]
    },
  }
}

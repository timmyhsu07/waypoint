// The blank Notes page as the two terminals show it: its text while it is typed, what it says about itself, and the
// template. Terminal has its own page around the same editor (variants/exchange/notes.tsx).

import { useRef, useState } from 'react'
import { itemsOf, TEMPLATE } from './inks'
import type { Page } from './notes'
import { savedWord, type PadApi, type Typed } from './Pad'

/** Where the page's text comes from and goes to; the hub has all of it (hub.ts). */
export type BlankFrom = {
  page: Page
  now: { time: string; iso: string }
  save: (id: string, md: string, rev: number) => void
  flush: () => Promise<unknown>
  reload: () => void
  keep: () => void
}

export function useBlank(from: BlankFrom) {
  const { page } = from
  const api = useRef<PadApi | null>(null)
  const conflict = page.state === 'conflict'
  /** The text the editor started from; a page reloaded from its file is another one. */
  const open = `${page.id}:${page.rev}:${conflict}`
  const [typed, setTyped] = useState<{ of: string; is: Typed } | null>(null)
  const [draft, setDraft] = useState<{ of: string; text: string } | null>(null)
  const text = draft?.of === open ? draft.text : page.md
  const items = itemsOf(text)
  return {
    page,
    conflict,
    /** The last save failed: tries it again. Null when there is nothing to try. */
    retry: page.state === 'failed' ? () => void from.flush() : null,
    ready: !!page.id && page.loaded,
    says: savedWord(page, typed?.of === open ? typed.is : null, from.now.time),
    items: items ? `${items} item${items === 1 ? '' : 's'}` : '',
    insert: () => api.current?.insert(TEMPLATE),
    open,
    pad: { page, iso: from.now.iso, save: from.save, flush: from.flush, apiRef: api, onTyped: (is: Typed) => setTyped({ of: open, is }), onText: (t: string) => setDraft({ of: open, text: t }) },
  }
}

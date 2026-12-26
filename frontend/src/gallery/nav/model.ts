// Three simpler ways to get around, drawn in each of the four designs (gallery only, until Tim picks one):
// 1 groups, 2 a rail, 3 one menu. All three put Models and Control inside one Settings page, so eight pages, Search,
// Control and Page tools become seven pages, Search and Settings.

import { useCallback, useEffect, useState } from 'react'
import type { Screen } from '../demo'
import type { Demo } from '../useDemo'

export type NavOption = 0 | 1 | 2 | 3
export const NAV_NAMES = ['Today’s', 'Groups', 'Rail', 'One menu'] as const

/** Pages that are used together sit together. Models is not here: it is part of Settings. */
export const GROUPS: { id: string; label: string; pages: { id: Screen; label: string; hint: string }[] }[] = [
  { id: 'home', label: 'Home', pages: [{ id: 'today', label: 'Today', hint: 'To dos, events and what is next' }, { id: 'map', label: 'Map', hint: 'Every workspace at once' }] },
  { id: 'work', label: 'Work', pages: [{ id: 'workspaces', label: 'Workspaces', hint: 'Windows, tabs and boards' }, { id: 'notes', label: 'Notes', hint: 'Pages by week or workspace' }] },
  { id: 'plan', label: 'Plan', pages: [{ id: 'inbox', label: 'Inbox', hint: 'Mail that needs you' }, { id: 'calendar', label: 'Calendar', hint: 'This week and month' }] },
  { id: 'prep', label: 'Prep', pages: [{ id: 'prep', label: 'Prep', hint: 'Reviews and practice time' }] },
]

/** Cmd or Ctrl with a number goes to a group; the same number again goes to its other page. */
export function nextIn(n: number, screen: Screen): Screen | null {
  const pages = GROUPS[n - 1]?.pages
  if (!pages) return null
  const at = pages.findIndex((p) => p.id === screen)
  return pages[(at + 1) % pages.length].id
}

/** What waits on a page, in one number. */
export type Counts = Partial<Record<Screen, number>>
export function countsOf(d: Demo, unread: (id: string) => boolean): Counts {
  return {
    today: d.view.todos.filter((t) => !t.done).length,
    inbox: d.view.mails.filter((m) => unread(m.id)).length,
    prep: d.view.reviews.length,
  }
}

const param = (k: string) => (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get(k))

export function useNav(d: Demo, unread: (id: string) => boolean) {
  const [option] = useState<NavOption>(() => {
    const asked = param('nav')
    return !d.live && asked && /^[1-3]$/.test(asked) ? (Number(asked) as NavOption) : 0
  })
  const [settings, setSettings] = useState(() => option > 0 && param('open') === 'settings')
  /** Bumped to open the quick look panel over the page. */
  const [look, setLook] = useState(0)
  const screen = d.state.screen
  const { go: goTo } = d
  const go = useCallback((s: Screen) => {
    setSettings(false)
    goTo(s)
  }, [goTo])
  useEffect(() => {
    if (!option) return
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return
      if (e.key === ',') setSettings(true)
      else {
        const to = nextIn(Number(e.key), screen)
        if (!to) return
        go(to)
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [option, screen, go])
  return {
    option,
    settings,
    screen,
    go,
    counts: countsOf(d, unread),
    startOpen: param('open') === 'nav',
    openSettings: () => setSettings(true),
    search: d.openSwitcher,
    look,
    /** Back to the page, with the quick look panel over it. */
    openLook: () => {
      setSettings(false)
      setLook((n) => n + 1)
    },
  }
}
export type Nav = ReturnType<typeof useNav>

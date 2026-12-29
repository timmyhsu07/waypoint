// Getting around (build 0.15): seven pages in four groups, Sync (0.19) and Settings, which both open over the page. Models is a part of Settings: its page is opened
// from there, and keeps Settings lit. The four designs share this and draw it with Nav.tsx in their own skin.

import { useCallback, useEffect, useState } from 'react'
import type { Screen } from '../demo'
import { emit, onUi } from '../../ui'
import { usePrefs } from '../../prefs'
import { openOld, useOldOpen } from '../kit/blank'
import type { Demo } from '../useDemo'
import { usePopover } from '../usePopover'

/** Pages that are used together sit together. */
export const GROUPS: { id: string; label: string; pages: { id: Screen; label: string }[] }[] = [
  { id: 'home', label: 'Home', pages: [{ id: 'today', label: 'Today' }, { id: 'map', label: 'Map' }] },
  { id: 'work', label: 'Work', pages: [{ id: 'workspaces', label: 'Workspaces' }, { id: 'notes', label: 'Notes' }] },
  { id: 'plan', label: 'Plan', pages: [{ id: 'inbox', label: 'Inbox' }, { id: 'calendar', label: 'Calendar' }] },
  { id: 'prep', label: 'Prep', pages: [{ id: 'prep', label: 'Prep' }] },
]

/** Cmd or Ctrl with a number goes to a group; the same number again goes to its other page. */
export function nextIn(n: number, screen: Screen): Screen | null {
  const pages = GROUPS[n - 1]?.pages
  if (!pages) return null
  const at = pages.findIndex((p) => p.id === screen)
  return pages[(at + 1) % pages.length].id
}

/** What waits on a page, in one number: open to dos, unread mail, reviews due. */
export type Counts = Partial<Record<Screen, number>>

/** Picking another design mounts it afresh: what was open over the page opens again in the new one. */
type Over = 'settings' | 'sync'
let reopen: 'dock' | Over | null = null
export const keepOpen = (what: typeof reopen) => {
  reopen = what
}

/** A link opens Settings or Sync over the page, or leaves them for one. When no design is on screen yet, the next one opens in it. */
export const showOver = (what: Over | null) => {
  reopen = what
  emit({ type: 'settings', open: what !== null, ...(what === 'sync' && { sync: true }) })
}

const asked = (d: Demo) => (d.live || typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('open'))

export function useNav(d: Demo, unread: number) {
  const dock = usePopover()
  const { setOpen } = dock
  const { screen, switcherOpen } = d.state
  const [over, setOver] = useState<Over | null>(() => (['settings', 'sync'] as const).find((x) => reopen === x || asked(d) === x) ?? null)
  // Wherever a page change comes from (Search, a link, a command), it leaves Settings and Sync; so does opening Search.
  const [seen, setSeen] = useState({ screen, switcherOpen })
  if (seen.screen !== screen || seen.switcherOpen !== switcherOpen) {
    setSeen({ screen, switcherOpen })
    if (seen.screen !== screen || switcherOpen) setOver(null)
  }
  const [openDock] = useState(() => reopen === 'dock' || asked(d) === 'control')
  useEffect(() => {
    reopen = null
    if (openDock) setOpen(true)
  }, [openDock, setOpen])

  const { go: goTo, closeSwitcher } = d
  const go = useCallback((s: Screen) => {
    setOver(null)
    // Notes is the blank page; the old notes have their own place (openOldNotes).
    if (s === 'notes') openOld(false)
    goTo(s)
  }, [goTo])
  const openOver = useCallback((what: Over) => {
    setOpen(false)
    setOver(what)
  }, [setOpen])
  const openSettings = useCallback(() => openOver('settings'), [openOver])
  const openSync = useCallback(() => openOver('sync'), [openOver])
  useEffect(() => onUi((ev) => {
    if (ev.type !== 'settings') return
    reopen = null
    if (!ev.open) return setOver(null)
    closeSwitcher()
    openOver(ev.sync ? 'sync' : 'settings')
  }), [closeSwitcher, openOver])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.defaultPrevented) return
      const to = e.key === ',' ? null : nextIn(Number(e.key), screen)
      if (e.key === ',') openSettings()
      else if (e.key === '5') openSync()
      else if (to) go(to)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [screen, go, openSettings, openSync])

  const { oldNotes } = usePrefs()
  const oldOpen = useOldOpen()
  // An old page opened from a link is left with its page, unless the old notes are kept in the bar.
  useEffect(() => {
    if (screen !== 'notes' && !oldNotes) openOld(false)
  }, [screen, oldNotes])

  const counts: Counts = { today: d.view.todos.filter((t) => !t.done).length, inbox: unread, prep: d.view.reviews.length }
  return {
    /** What is open over the page. */
    over,
    settings: over === 'settings',
    sync: over === 'sync',
    screen,
    go,
    counts,
    /** The old notes are what Notes shows; their place in the bar is there with Dev settings' switch, or while one is open. */
    oldOpen,
    hasOld: oldNotes || oldOpen,
    openOldNotes: () => {
      setOver(null)
      openOld(true)
      goTo('notes')
    },
    openSettings,
    openSync,
    /** Back to the page under Settings or Sync. */
    leave: () => setOver(null),
    dock,
    /** Back to the page, with the dock under it. */
    openLook: () => {
      setOver(null)
      setOpen(true)
    },
  }
}
export type Nav = ReturnType<typeof useNav>

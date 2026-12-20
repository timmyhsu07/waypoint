// Design gallery: the shared state as a hook. Each variant calls useDemo once and draws from its selectors;
// the hook adds the one-second clock (focus timer, now playing) and the shared keys: Cmd or Ctrl K toggles the
// switcher, Esc closes it, and inside it the arrows move and Enter runs the row.

import { useCallback, useEffect, useMemo, useReducer } from 'react'
import * as demo from './demo'
import type { DemoAction, DemoState, Screen } from './demo'

export type Demo = ReturnType<typeof useDemo>

export function useDemo(initialScreen: Screen = 'map') {
  const [s, dispatch] = useReducer(demo.reduce, initialScreen, demo.initialState)

  const ticking = s.focus.running || s.track.playing
  useEffect(() => {
    if (!ticking) return
    const id = window.setInterval(() => dispatch({ type: 'tick' }), 1000)
    return () => window.clearInterval(id)
  }, [ticking])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        dispatch({ type: 'switcher', open: !s.switcherOpen })
        return
      }
      if (!s.switcherOpen) return
      if (e.key === 'Escape') dispatch({ type: 'switcher', open: false })
      else if (e.key === 'ArrowDown') {
        e.preventDefault()
        dispatch({ type: 'switcherMove', by: 1 })
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        dispatch({ type: 'switcherMove', by: -1 })
      } else if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault()
        dispatch({ type: 'switcherRun' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [s.switcherOpen])

  const act = useCallback((a: DemoAction) => dispatch(a), [])

  // Named actions, so variants read as plain calls.
  const actions = useMemo(
    () => ({
      go: (screen: Screen) => act({ type: 'go', screen }),
      openSwitcher: () => act({ type: 'switcher', open: true }),
      closeSwitcher: () => act({ type: 'switcher', open: false }),
      setQuery: (text: string) => act({ type: 'query', text }),
      runRow: (index: number) => act({ type: 'switcherRun', index }),
      toggleTodo: (id: string) => act({ type: 'toggleTodo', id }),
      addTodo: (text: string) => act({ type: 'addTodo', text }),
      selectWorkspace: (index: number) => act({ type: 'selectWorkspace', index }),
      openWorkspace: (index: number) => {
        act({ type: 'selectWorkspace', index })
        act({ type: 'go', screen: 'workspaces' })
      },
      flipWindow: (ws: demo.WorkspaceView['id'], index: number) => act({ type: 'flipWindow', ws, index }),
      openAll: () => act({ type: 'openAll' }),
      park: () => act({ type: 'park' }),
      fileHere: () => act({ type: 'fileHere' }),
      setMailFilter: (filter: demo.MailFilter) => act({ type: 'mailFilter', filter }),
      selectMail: (id: string) => act({ type: 'selectMail', id }),
      setDraft: (id: string, text: string) => act({ type: 'draft', id, text }),
      saveDraft: () => act({ type: 'saveDraft' }),
      prevWeek: () => act({ type: 'week', by: -1 }),
      nextWeek: () => act({ type: 'week', by: 1 }),
      thisWeek: (offset: number) => act({ type: 'week', by: -offset }),
      setEventText: (text: string) => act({ type: 'eventText', text }),
      addEvent: () => act({ type: 'addEvent' }),
      review: (problem: string) => act({ type: 'review', problem }),
      selectNote: (id: string) => act({ type: 'selectNote', id }),
      capDown: () => act({ type: 'cap', byK: -10 }),
      capUp: () => act({ type: 'cap', byK: 10 }),
      cycleModel: (job: string) => act({ type: 'cycleModel', job }),
      toggleFocus: () => act({ type: 'focus' }),
      togglePlay: () => act({ type: 'play' }),
      prevTrack: () => act({ type: 'track', by: -1 }),
      nextTrack: () => act({ type: 'track', by: 1 }),
      openSpotify: () => act({ type: 'openSpotify' }),
    }),
    [act],
  )

  return { state: s as DemoState, ...actions, view: selectors(s) }
}

/** Everything a screen draws, computed from the state. */
function selectors(s: DemoState) {
  return {
    todos: demo.todos(s),
    doneCount: demo.doneCount(s),
    workspaces: demo.workspaces(s),
    workspace: demo.workspaceView(s, s.wsIndex),
    mails: demo.mails(s),
    mail: demo.mail(s),
    week: demo.week(s),
    reviews: demo.reviews(s),
    note: demo.note(s),
    jobs: demo.jobs(s),
    nowPlaying: demo.nowPlaying(s),
    focus: demo.focusView(s),
    switcherRows: demo.switcherRows(s),
    switcherAdd: demo.switcherEmptyAdd(s),
  }
}

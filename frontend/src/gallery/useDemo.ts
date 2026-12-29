// Design gallery: the shared state as a hook. Each variant calls useDemo once and draws from its selectors;
// the hook adds the one-second clock (focus timer, now playing) and the shared keys: Cmd or Ctrl K toggles the
// switcher, Esc closes it, and inside it the arrows move and Enter runs the row.

import { useCallback, useEffect, useMemo, useReducer } from 'react'
import * as demo from './demo'
import type { DemoAction, DemoState, Screen } from './demo'
import type { Group } from '../live/actions'
import type { Fresh } from '../live/freshness'
import type { LiveHub, Loads } from './kit/hubLive'
import type { SyncId } from './kit/sync'
import type { DemoData, SampleQuestion } from './sample'

export type Demo = ReturnType<typeof useDemo>

export function useDemo(initialScreen: Screen = 'map', initialData?: DemoData) {
  const [s, dispatch] = useReducer(demo.reduce, initialScreen, (screen: Screen) => demo.initialState(screen, initialData))

  const ticking = s.focus.running || s.track.playing || s.practice.running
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
      pickModel: (job: string, model: string) => act({ type: 'pickModel', job, model }),
      toggleFocus: () => act({ type: 'focus' }),
      resetFocus: () => act({ type: 'resetFocus' }),
      togglePlay: () => act({ type: 'play' }),
      prevTrack: () => act({ type: 'track', by: -1 }),
      nextTrack: () => act({ type: 'track', by: 1 }),
      openSpotify: () => act({ type: 'openSpotify' }),
      doAct: (verb: string, what: string) => act({ type: 'act', verb, what }),
      togglePriority: (id: string) => act({ type: 'togglePriority', id }),
      practiceStart: () => act({ type: 'practiceStart' }),
      practiceStop: () => act({ type: 'practiceStop' }),
      setCalView: (view: demo.CalView) => act({ type: 'calView', view }),
      toggleEventDone: (key: string) => act({ type: 'eventDone', key }),
      /** Removes an event from Waypoint (never from Google). A repeating one is asked about first, unless `every` is given. */
      removeEvent: (event: demo.AnyEvent, every?: boolean) => act({ type: 'removeEvent', event, every }),
      keepEvent: () => act({ type: 'askRemove', event: null }),
      putBackEvent: (id: string) => act({ type: 'putBackEvent', id }),
      moveMiniMonth: (by: number) => act({ type: 'miniMonth', by }),
      pickEvent: (key: string | null) => act({ type: 'pickEvent', key }),
      setNotesTab: (tab: demo.NotesTabId) => act({ type: 'notesTab', tab }),
      setNoteMode: (mode: 'edit' | 'preview') => act({ type: 'noteMode', mode }),
      setControlOpen: (open: boolean) => act({ type: 'controlOpen', open }),
      setLook: (patch: Partial<demo.Look>) => act({ type: 'look', patch }),
      resetLook: () => act({ type: 'resetLook' }),
      setPanel: (id: demo.PanelKey, on: boolean) => act({ type: 'panel', id, on }),
      /** `closeWorkspace(id, note)`, or `closeWorkspace(note)` for the selected workspace. */
      closeWorkspace: (idOrNote: string, note?: string) =>
        note === undefined ? act({ type: 'closeWorkspace', note: idOrNote }) : act({ type: 'closeWorkspace', id: idOrNote, note }),
      cycleTabMode: (ws: string, index: number) => act({ type: 'cycleTabMode', ws, index }),
      forgetTab: (ws: string, index: number) => act({ type: 'forgetTab', ws, index }),
      addWorkspace: (name: string) => act({ type: 'addWorkspace', name }),
      renameWorkspace: (id: string, name: string) => act({ type: 'renameWorkspace', id, name }),
      deleteWorkspace: (id: string) => act({ type: 'deleteWorkspace', id }),
      reviewResult: (problem: string, result: demo.ReviewResult['result'], confidence: number) =>
        act({ type: 'reviewResult', problem, result, confidence }),
      setPrepUrl: (text: string) => act({ type: 'prepUrl', text }),
      /** Adds from `text`, or from the Prep link field when called with nothing. */
      addProblem: (text?: string, _result?: demo.ReviewResult['result'], _confidence?: number) => act({ type: 'addProblem', text }),
      /** Logs one try at a probability question. */
      addQuestion: (question: Omit<SampleQuestion, 'id' | 'day'>) => act({ type: 'addQuestion', question }),
      removeQuestion: (id: string) => act({ type: 'removeQuestion', id }),
      removeKey: () => act({ type: 'saveKey', saved: false }),
      prepSync: () => act({ type: 'prepSync' }),
      /** Y2: one row of the Sync page; and everything on it that needs no model. */
      syncOne: (id: SyncId) => act(id === 'story' ? { type: 'checkStory' } : id === 'prep' ? { type: 'prepSync' } : { type: 'syncOne', id }),
      syncAll: () => (act({ type: 'syncMail' }), act({ type: 'prepSync' })),
      setDaily: (patch: { on?: boolean; at?: string }) => act({ type: 'daily', patch }),
      setWriteBack: (on: boolean) => act({ type: 'writeBack', on }),
      editPatterns: (problem: string, pattern: string) => act({ type: 'editPatterns', problem, pattern }),
      /** The demo only flips the flag; the live app takes the key's text (never stored or shown). */
      saveKey: (key: boolean | string) => act({ type: 'saveKey', saved: typeof key === 'string' ? key !== '' : key }),
      jobUp: (job: string, index: number) => act({ type: 'jobUp', job, index }),
      jobRemove: (job: string, index: number) => act({ type: 'jobRemove', job, index }),
      jobBackup: (job: string) => act({ type: 'jobBackup', job }),
      jobReset: (job: string) => act({ type: 'jobReset', job }),
      // gallery round 2 (2026-12-20)
      toggleOriginal: () => act({ type: 'original' }),
      syncMail: () => act({ type: 'syncMail' }),
      openInGmail: () => act({ type: 'openInGmail' }),
      setTabMode: (ws: string, index: number, mode: demo.TabView['mode']) => act({ type: 'tabMode', ws, index, mode }),
      saveTabs: () => act({ type: 'saveTabs' }),
      addLastWindow: () => act({ type: 'addLastWindow' }),
      togglePrepTimer: () => act({ type: 'prepTimer' }),
      testAccount: (name: string) => act({ type: 'testAccount', name }),
      callAccount: (name: string) => act({ type: 'callAccount', name }),
      startTodo: (id: string) => act({ type: 'startTodo', id }),
      addSuggestion: (index: number) => act({ type: 'suggestion', index, verdict: 'added' }),
      skipSuggestion: (index: number) => act({ type: 'suggestion', index, verdict: 'skipped' }),
      checkStory: () => act({ type: 'checkStory' }),
    }),
    [act],
  )

  /** `live` is false here; useLive() says true, so a design can hide controls that have no real route (add event, drafts). `hub` is the live app's (kit/hubLive.ts); so are `loads`, `fresh` (how old each group is) and `reload`. */
  return { state: s as DemoState, act, ...actions, view: demo.viewOf(s), live: false as boolean, hub: undefined as LiveHub | undefined, loads: undefined as Loads | undefined, fresh: undefined as Fresh | undefined, reload: undefined as ((groups: Group[]) => Promise<void>) | undefined }
}

/** Everything a screen draws, computed from the state. */
/** Everything a screen draws (kept under its old name; the selectors live in demo.ts as `viewOf`). */
export const selectors = demo.viewOf

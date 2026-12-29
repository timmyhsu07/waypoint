// ST-F4: no action leaves a title, subject, sender, URL, note text or the API key in the status line, the log or the
// console. Every such field in the fixtures is a unique marker string.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { viewOf } from '../gallery/demo'
import { NoteChanged } from '../api'
import * as f from './fixtures'
import { createNotesStore, type NotesApi } from './hubNotes'

const KEY = 'KEYMARK-sk-9f3a'
const MARKS: [string, string][] = [
  ['Run the ablation', 'TODOMARK1'], ['Write the plan', 'TODOMARK2'], ['Someday thing', 'TODOMARK3'],
  ['Start date', 'SUBJMARK1'], ['Dana Fox', 'FROMMARK1'], ['dana@example.org', 'ADDRMARK1'], ['Can you start Monday?', 'SNIPMARK1'],
  ['Paper A', 'WINMARK1'], ['Doc B', 'TABMARK1'], ['pipeline', 'WINMARK2'], ['Team room', 'WINMARK3'],
  ['https://papers.example.org/a', 'https://urlmark1.example'], ['https://docs.example.org/b', 'https://urlmark2.example'],
  ['Merge Intervals', 'PROBMARK1'], ['Coin Change', 'PROBMARK2'], ['Acme Trading', 'COMPMARK1'], ['Dev Intern', 'ROLEMARK1'],
  ['Lab sync', 'EVMARK1'], ['Review', 'EVMARK2'], ['Standup', 'EVMARK3'], ['Seed 2 drifts after epoch 40.', 'NOTEMARK1'],
]
const MARKERS = [...MARKS.map(([, m]) => m), KEY, 'NOTETEXTMARK', 'TYPEDMARK', 'PATHMARK']
const marked = <T>(v: T): T => JSON.parse(MARKS.reduce((t, [a, b]) => t.split(a).join(b), JSON.stringify(v)))

const fail = async (): Promise<never> => {
  throw new Error('NOTETEXTMARK')
}
const noteApi: NotesApi = {
  getNote: async (path) => ({ path, text: '# NOTETEXTMARK', version: 'v1', backlinks: [] }), saveNote: async () => ({ version: 'v2' }),
  createNote: async (path) => ({ path, version: 'v1' }), deleteNote: async () => {}, ensureWeek: async () => ({ path: 'PATHMARK.md', created: false }),
  getLinks: async () => [], addLink: async (node_id, title, url) => ({ id: 1, node_id, title, url, created_ms: 0 }),
  editLink: async (id, title, url) => ({ id, node_id: 1, title, url, created_ms: 0 }), deleteLink: async () => {},
}

describe('privacy', () => {
  afterEach(() => vi.restoreAllMocks())

  it('keeps every marker out of the status line, the log and the console', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {}))
    const src = marked(f.SOURCE)
    for (const failing of [[], ['updateTask', 'setPriority', 'setParkMode', 'addAttempt', 'saveApiKey', 'createTask', 'openOriginal', 'patchWindow', 'deleteTask', 'closeWorkspace', 'forgetWindow']]) {
      const h = f.harness(src, failing)
      const a = h.actions
      const todo = viewOf(h.s()).todos[0]
      const seen: string[] = []
      const calls: (() => unknown)[] = [
        () => a.toggleTodo?.('11'), () => a.addTodo?.('TYPEDMARK #research fri'), () => a.startTodo?.('11'), () => a.toggleFocus?.(), () => a.resetFocus?.(),
        () => a.flipWindow?.('research', 0), () => a.flipWindow?.('research', 1), () => a.openAll?.(), () => a.park?.(),
        () => a.closeWorkspace?.('NOTETEXTMARK'), () => a.closeWorkspace?.('realtorch', 'NOTETEXTMARK'), () => a.fileHere?.(),
        () => a.addLastWindow?.(), () => a.saveTabs?.(), () => a.cycleTabMode?.('research', 0), () => a.setTabMode?.('research', 1, 'live'),
        () => a.forgetTab?.('research', 1), () => a.addWorkspace?.('TYPEDMARK'), () => a.renameWorkspace?.('side-quest', 'TYPEDMARK'),
        () => a.deleteWorkspace?.('side-quest'), () => a.togglePriority?.('th1'), () => a.syncMail?.(), () => a.openInGmail?.(),
        () => a.setDraft?.('th1', 'TYPEDMARK'), () => a.saveDraft?.(), () => a.setEventText?.('TYPEDMARK'), () => a.addEvent?.(),
        () => a.toggleEventDone?.('0:13:EVMARK1'), () => a.review?.('PROBMARK1'), () => a.reviewResult?.('PROBMARK2', 'Accepted', 3),
        () => a.addProblem?.('https://leetcode.com/problems/two-sum/', 'Accepted', 2), () => a.prepSync?.(), () => a.setWriteBack?.(true),
        () => a.editPatterns?.('PROBMARK1', 'TYPEDMARK'), () => a.practiceStart?.(), () => a.practiceStop?.(), () => a.togglePrepTimer?.(),
        () => a.capUp?.(), () => a.capDown?.(), () => a.cycleModel?.('Reply drafts'), () => a.jobUp?.('Reply drafts', 1),
        () => a.jobRemove?.('Reply drafts', 0), () => a.jobBackup?.('Reply drafts'), () => a.jobReset?.('Reply drafts'),
        () => a.testAccount?.('Claude Pro'), () => a.callAccount?.('Claude Pro'), () => a.saveKey?.(KEY), () => a.removeKey?.(), () => a.checkStory?.(),
        () => a.addSuggestion?.(0), () => a.skipSuggestion?.(0), () => a.togglePlay?.(), () => a.prevTrack?.(), () => a.nextTrack?.(),
        () => a.openSpotify?.(), () => a.doAct?.('Opened', 'PROBMARK1 TYPEDMARK'),
        // the round 5 designs' hub (build 0.11)
        () => h.work.openWindow(1), () => h.work.openWindow(3), () => h.work.flip(1), () => h.work.flip(2), () => h.work.closeWindow(1),
        () => h.work.forgetWindow(3), () => h.work.lockWindow(1), () => h.work.fileWindow(1, 'realtorch'), () => h.work.openAll('research'),
        () => h.work.closeAll('research', 'NOTETEXTMARK'), () => h.work.editTodo(todo, 'TYPEDMARK #RealTorch fri'), () => h.work.todoToday('11'),
        () => h.work.deleteTodo('11'),
      ]
      const notes = createNotesStore({
        api: { ...noteApi, ...(failing.length ? { saveNote: async () => { throw new NoteChanged('v2') }, addLink: fail, deleteNote: fail, createNote: fail } : {}) },
        say: (verb, what) => h.env.act({ type: 'act', verb, what }), now: () => f.NOW, reload: async () => {},
      })
      calls.push(
        () => notes.setIndex({ pages: [{ path: 'PATHMARK.md', bytes: 1, mtime_ms: 0 }], week: '', git: { ok: true, last_commit_ms: null } }, []),
        () => notes.open('PATHMARK.md'), () => notes.save('PATHMARK.md', 'NOTETEXTMARK 2', 1), () => notes.flush(), () => notes.keepMine('PATHMARK.md'),
        () => notes.save('PATHMARK.md', 'NOTETEXTMARK 3', 0), () => notes.reload('PATHMARK.md'), () => notes.create('PATHMARK2.md', 'NOTETEXTMARK'),
        () => notes.applyLinks(1, [], [{ label: 'TYPEDMARK', url: 'https://urlmark1.example' }]),
        () => notes.applyLinks(1, [{ label: 'TYPEDMARK', url: 'https://urlmark1.example' }], []), () => notes.remove('PATHMARK.md'), () => notes.week(),
      )
      for (const call of calls) {
        await call()
        seen.push(JSON.stringify([h.s().status, h.s().log]))
      }
      const text = seen.join('\n')
      for (const m of MARKERS) expect(text, m).not.toContain(m)
      expect(h.calls.length).toBeGreaterThan(20)
    }
    expect(spies.every((s) => s.mock.calls.length === 0)).toBe(true)
  })
})

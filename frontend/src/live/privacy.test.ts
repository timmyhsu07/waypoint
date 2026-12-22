// ST-F4: no action leaves a title, subject, sender, URL, note text or the API key in the status line, the log or the
// console. Every such field in the fixtures is a unique marker string.
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as f from './fixtures'

const KEY = 'KEYMARK-sk-9f3a'
const MARKS: [string, string][] = [
  ['Run the ablation', 'TODOMARK1'], ['Write the plan', 'TODOMARK2'], ['Someday thing', 'TODOMARK3'],
  ['Start date', 'SUBJMARK1'], ['Dana Fox', 'FROMMARK1'], ['dana@example.org', 'ADDRMARK1'], ['Can you start Monday?', 'SNIPMARK1'],
  ['Paper A', 'WINMARK1'], ['Doc B', 'TABMARK1'], ['pipeline', 'WINMARK2'], ['Team room', 'WINMARK3'],
  ['https://papers.example.org/a', 'https://urlmark1.example'], ['https://docs.example.org/b', 'https://urlmark2.example'],
  ['Merge Intervals', 'PROBMARK1'], ['Coin Change', 'PROBMARK2'], ['Acme Trading', 'COMPMARK1'], ['Dev Intern', 'ROLEMARK1'],
  ['Lab sync', 'EVMARK1'], ['Review', 'EVMARK2'], ['Standup', 'EVMARK3'], ['Seed 2 drifts after epoch 40.', 'NOTEMARK1'],
]
const MARKERS = [...MARKS.map(([, m]) => m), KEY, 'NOTETEXTMARK', 'TYPEDMARK']
const marked = <T>(v: T): T => JSON.parse(MARKS.reduce((t, [a, b]) => t.split(a).join(b), JSON.stringify(v)))

describe('privacy', () => {
  afterEach(() => vi.restoreAllMocks())

  it('keeps every marker out of the status line, the log and the console', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {}))
    const src = marked(f.SOURCE)
    for (const failing of [[], ['updateTask', 'setPriority', 'setParkMode', 'addAttempt', 'saveApiKey', 'createTask', 'openOriginal']]) {
      const h = f.harness(src, failing)
      const a = h.actions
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
        () => a.capUp?.(), () => a.capDown?.(), () => a.cycleModel?.('Draft reply'), () => a.jobUp?.('Draft reply', 1),
        () => a.jobRemove?.('Draft reply', 0), () => a.jobBackup?.('Draft reply'), () => a.jobReset?.('Draft reply'),
        () => a.testAccount?.('Claude Pro'), () => a.saveKey?.(KEY), () => a.removeKey?.(), () => a.checkStory?.(),
        () => a.addSuggestion?.(0), () => a.skipSuggestion?.(0), () => a.togglePlay?.(), () => a.prevTrack?.(), () => a.nextTrack?.(),
        () => a.openSpotify?.(), () => a.doAct?.('Opened', 'PROBMARK1 TYPEDMARK'),
      ]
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

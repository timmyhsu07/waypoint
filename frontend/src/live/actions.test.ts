import { describe, expect, it } from 'vitest'
import { reduce } from '../gallery/demo'
import { CAP_MAX_K } from './actions'
import { NOW, SOURCE, WEEK, harness } from './fixtures'
import { weekEvents } from './actions'

const named = (h: ReturnType<typeof harness>, name: string) => h.calls.filter((c) => c[0] === name).map((c) => c[1])

describe('live actions call their routes and reload their group', () => {
  it('to dos', async () => {
    const h = harness()
    await h.actions.toggleTodo?.('11')
    expect(named(h, 'updateTask')).toEqual([[11, { status: 'done' }]])
    expect(h.reloaded.at(-1)).toContain('todos')
    expect(h.s().status).toBe('Marked 1 to do done')
    await h.actions.addTodo?.('Plan trip #research fri')
    const made = named(h, 'createTask')[0][0] as { title: string; node_id: number }
    expect([made.title, made.node_id]).toEqual(['Plan trip', 1])
    await h.actions.addTodo?.('#research')
    expect(named(h, 'createTask').length).toBe(1)
    expect(h.s().status).toBe("Couldn't add the to do")
  })

  it('hands back a typed line that was not saved', async () => {
    const h = harness(undefined, ['createTask', 'addQuestion'])
    const back: string[] = []
    Object.assign(h.env, { unsaved: (line: string) => back.push(line) })
    await h.actions.addTodo?.('Plan trip #research fri')
    expect(h.s().status).toBe("Couldn't save to do")
    await h.actions.addQuestion?.({ question: 'Two dice', topic: 'Dice', result: 'right' } as never)
    await h.actions.toggleTodo?.('11')
    expect(back).toEqual(['Plan trip #research fri', 'Two dice'])
  })

  it('workspaces, windows and saved tabs', async () => {
    const h = harness()
    await h.actions.flipWindow?.('research', 0)
    await h.actions.flipWindow?.('research', 1)
    expect(h.sent).toEqual([{ type: 'store', wid: 1 }, { type: 'focus', wid: 2, space: 1 }])
    await h.actions.openAll?.()
    expect(named(h, 'openWorkspace')).toEqual([[1]])
    await h.actions.park?.()
    expect(h.sent.at(-1)).toEqual({ type: 'store', wid: 1 })
    await h.actions.closeWorkspace?.('left off here')
    await h.actions.closeWorkspace?.('realtorch', 'note')
    expect(named(h, 'closeWorkspace')).toEqual([[1, 'left off here'], [2, 'note']])
    await h.actions.saveTabs?.()
    await h.actions.fileHere?.()
    await h.actions.addLastWindow?.()
    expect(named(h, 'saveWorkspaceTabs')).toEqual([[1]])
    expect(named(h, 'fileFrontWindow')).toEqual([[1], [1]])
    await h.actions.cycleTabMode?.('research', 0)
    await h.actions.setTabMode?.('research', 1, 'close')
    await h.actions.forgetTab?.('research', 1)
    expect(named(h, 'setParkMode')).toEqual([[1, 1, 'close'], [1, 2, 'close']])
    expect(named(h, 'removeWorkspaceItem')).toEqual([[1, 2]])
    await h.actions.addWorkspace?.('Lab')
    await h.actions.renameWorkspace?.('side-quest', 'Lab 2')
    await h.actions.deleteWorkspace?.('side-quest')
    expect(named(h, 'createNode')).toEqual([['Lab']])
    expect(named(h, 'renameNode')).toEqual([[9, 'Lab 2']])
    expect(named(h, 'deleteNode')).toEqual([[9]])
    expect(h.reloaded.every((g) => g.length === 0 || g.includes('workspaces'))).toBe(true)
  })

  it('mail and calendar; drafts and add event do nothing', async () => {
    const h = harness()
    await h.actions.togglePriority?.('th1')
    expect(named(h, 'setPriority')).toEqual([['th1', false]])
    await h.actions.syncMail?.()
    await h.actions.openInGmail?.()
    expect(named(h, 'syncGoogle').length).toBe(1)
    expect(named(h, 'openOriginal')).toEqual([['th1']])
    await h.actions.toggleEventDone?.('0:13:Lab sync')
    const [ev, done] = named(h, 'setEventDone')[0] as [{ id: string }, boolean]
    expect([ev.id, done]).toEqual(['e1', true])
    const before = h.calls.length
    const reloads = h.reloaded.length
    h.actions.setDraft?.('th1', 'x')
    h.actions.saveDraft?.()
    h.actions.setEventText?.('Fri 3pm')
    h.actions.addEvent?.()
    expect(h.calls.length).toBe(before)
    expect(h.reloaded.length).toBe(reloads)
  })

  it('removes an event from Waypoint only, asks about one that repeats, and says nothing about it in the log', async () => {
    const h = harness()
    const lab = () => h.s().data.week.find((e) => e.title === 'Lab sync')
    const e = lab()!
    await h.actions.removeEvent?.({ ...e, repeats: true })
    expect([h.s().removing?.title, named(h, 'hideEvent').length, !!lab()]).toEqual(['Lab sync', 0, true])
    await h.actions.removeEvent?.({ ...e, repeats: true }, true)
    expect(named(h, 'hideEvent')).toEqual([[{ calendar_id: 'c', id: 'e1' }, true]])
    expect([h.s().removing, h.s().removedNow?.title, h.s().status, !!lab()]).toEqual([null, 'Lab sync', 'Removed 1 repeating event', false])
    await h.actions.putBackEvent?.('7')
    expect([named(h, 'putBackEvent'), h.s().removedNow]).toEqual([[[7]], null])
    expect(h.reloaded.at(-1)).toContain('week')
  })

  it('prep: results come from the design, never invented', async () => {
    const h = harness()
    await h.actions.review?.('Merge Intervals')
    expect(h.calls.length).toBe(0)
    await h.actions.reviewResult?.('Coin Change', 'Wrong answer', 9)
    await h.actions.addProblem?.('https://leetcode.com/problems/two-sum/', 'Accepted', 3)
    expect(named(h, 'addAttempt')).toEqual([
      [{ problem: 'coin-change', verdict: 'Wrong Answer', confidence: 4 }],
      [{ problem: 'two-sum', verdict: 'Accepted', confidence: 3 }],
    ])
    await h.actions.reviewResult?.('Coin Change', 'Hint', 2)
    await h.actions.addProblem?.('two-sum', 'Hint')
    expect(named(h, 'addAttempt').slice(2)).toEqual([
      [{ problem: 'coin-change', verdict: 'Accepted', hint: true, confidence: 2 }],
      [{ problem: 'two-sum', verdict: 'Accepted', hint: true }],
    ])
    await h.actions.addProblem?.('not a link!', 'Accepted')
    expect(h.s().status).toBe('Not a LeetCode or NeetCode link ')
    await h.actions.addProblem?.('two-sum')
    expect(h.s().status).toBe('Pick a result before adding')
    expect(named(h, 'addAttempt').length).toBe(4)
    await h.actions.prepSync?.()
    await h.actions.setWriteBack?.(true)
    await h.actions.editPatterns?.('Merge Intervals', 'Intervals')
    expect(named(h, 'syncPrep').length).toBe(1)
    expect(named(h, 'setPrepWrite')).toEqual([[true]])
    expect(named(h, 'setPatterns')).toEqual([['merge-intervals', ['Intervals']]])
    expect(h.reloaded.at(-1)).toEqual(['prep'])
  })

  it('syncs one source by its own route, and everything without a model call or a sweep', async () => {
    const h = harness()
    await h.actions.syncOne?.('mail')
    await h.actions.syncOne?.('calendar')
    expect(named(h, 'syncGoogle')).toEqual([[undefined, 'gmail'], [undefined, 'calendar']])
    await h.actions.syncAll?.()
    expect(named(h, 'syncGoogle').length).toBe(3)
    expect(named(h, 'syncPrep').length).toBe(1)
    expect(named(h, 'startStoryCheck').length).toBe(0)
    await h.actions.setDaily?.({ at: '06:00' })
    expect(named(h, 'putDaily')).toEqual([[{ at: '06:00' }]])
    expect(h.reloaded.every((g) => g.includes('status'))).toBe(true)
  })

  it('practice follows the server: no start while it runs, no stop while it does not', async () => {
    const h = harness()
    await h.actions.practiceStop?.()
    expect(named(h, 'stopPractice').length).toBe(0)
    await h.actions.practiceStart?.()
    await h.actions.togglePrepTimer?.()
    expect(named(h, 'startPractice').length).toBe(2)
    const r = harness({ ...SOURCE, practice: { ...SOURCE.practice, running: true } })
    await r.actions.practiceStart?.()
    expect(named(r, 'startPractice').length).toBe(0)
    expect(r.s().status).toBe('Practice timer is already running')
    await r.actions.togglePrepTimer?.()
    expect(named(r, 'stopPractice').length).toBe(1)
    const bad = harness(undefined, ['startPractice'])
    await bad.actions.practiceStart?.()
    expect(bad.s().status).toBe("Couldn't save practice timer")
    expect(bad.reloaded.at(-1)).toEqual(['prep'])
  })

  it('a load takes key, write-back, practice and focus from the server', () => {
    const h = harness()
    const s = reduce(h.s(), { type: 'data', data: {}, fresh: true, server: { keySaved: true, writeBack: true, practice: { running: true, startedS: 30 }, focus: { running: true, leftS: 900, what: 'x' } } })
    expect([s.keySaved, s.writeBack, s.practice.running, s.practice.startedS, s.focus.leftS]).toEqual([true, true, true, 30, 900])
    const t = reduce(s, { type: 'data', data: {}, fresh: true, server: { keySaved: false, writeBack: false, practice: { running: false, startedS: null } } })
    expect([t.keySaved, t.writeBack, t.practice.running]).toEqual([false, false, false])
  })

  it('acts on the item by id, and says so when it is gone', async () => {
    const h = harness()
    h.ids.tabs.research = [2, 1]
    await h.actions.setTabMode?.('research', 0, 'close')
    expect(named(h, 'setParkMode')).toEqual([[1, 2, 'close']])
    h.ids.tabs.research = [999]
    await h.actions.forgetTab?.('research', 0)
    expect(named(h, 'removeWorkspaceItem').length).toBe(0)
    expect(h.s().status).toBe('That item changed; reloaded')
    expect(h.reloaded.at(-1)).toEqual(['workspaces'])
    h.ids.suggestions = [42]
    await h.actions.addSuggestion?.(0)
    await h.actions.skipSuggestion?.(0)
    expect(named(h, 'addSuggestion').length + named(h, 'skipSuggestion').length).toBe(0)
    expect(h.s().status).toBe('That item changed; reloaded')
    h.ids.events['0:13:Lab sync'] = { calendar_id: 'c', id: 'gone' }
    await h.actions.toggleEventDone?.('0:13:Lab sync')
    expect(named(h, 'setEventDone').length).toBe(0)
    h.ids.windows.research = [77, 1]
    await h.actions.flipWindow?.('research', 0)
    expect(h.sent.length).toBe(0)
    h.ids.windows.research = [2, 1]
    await h.actions.flipWindow?.('research', 1)
    expect(h.sent).toEqual([{ type: 'store', wid: 1 }])
  })

  it('models, key and internships', async () => {
    const h = harness()
    await h.actions.capUp?.()
    await h.actions.capDown?.()
    expect(named(h, 'setDailyCap')).toEqual([[60_000], [50_000]])
    // The app's limits, not a lower one: a cap over 200K moves by 10K.
    expect(CAP_MAX_K).toBe(1000)
    await h.actions.jobBackup?.('Reply drafts')
    await h.actions.jobReset?.('Reply drafts')
    expect(named(h, 'setJobOrder')).toEqual([['draft_reply', ['Haiku 5.5', 'Sonnet 5.5']]])
    expect(named(h, 'resetJobOrder')).toEqual([['draft_reply']])
    // T3: Test asks for the sign-in and calls no model; the call is its own button.
    await h.actions.testAccount?.('Claude Pro')
    expect(named(h, 'checkModel')).toEqual([['claude']])
    expect(named(h, 'testModel')).toEqual([])
    await h.actions.callAccount?.('Claude Pro')
    expect(named(h, 'testModel')).toEqual([['claude']])
    await h.actions.saveKey?.('sk-test-key')
    await h.actions.saveKey?.('')
    await h.actions.saveKey?.(false)
    expect(named(h, 'removeApiKey').length).toBe(0)
    await h.actions.removeKey?.()
    expect(named(h, 'saveApiKey')).toEqual([['sk-test-key']])
    expect(named(h, 'removeApiKey').length).toBe(1)
    await h.actions.checkStory?.()
    await h.actions.addSuggestion?.(0)
    await h.actions.skipSuggestion?.(0)
    expect(named(h, 'startStoryCheck').length).toBe(1)
    expect(named(h, 'addSuggestion')).toEqual([[1]])
    expect(named(h, 'skipSuggestion')).toEqual([[1]])
  })

  it('resumes the saved remainder and clears the shell deadline on reset', async () => {
    const h = harness({ ...SOURCE, settings: { timer: { state: 'paused', ends_ms: null, left_s: 600, task: null } } })
    await h.actions.toggleFocus?.()
    expect(named(h, 'putSetting')[0]).toEqual(['timer', expect.objectContaining({ state: 'running', left_s: 600 })])
    await h.actions.resetFocus?.()
    expect(named(h, 'putSetting')[1]).toEqual(['timer', expect.objectContaining({ state: 'idle', left_s: 1500, ends_ms: null })])
    expect(h.sent.at(-1)).toEqual({ type: 'timer', ends_ms: null })
    expect(h.reloaded.at(-1)).toEqual(['timer'])
  })

  it('Spotify and the focus timer go through the shell', async () => {
    const h = harness()
    await h.actions.togglePlay?.()
    await h.actions.nextTrack?.()
    expect(h.sent).toEqual([{ type: 'spotify', action: 'toggle' }, { type: 'spotify', action: 'next' }])
    expect(h.reloaded.at(-1)).toEqual(['tracks'])
    await h.actions.toggleFocus?.()
    expect((h.sent.at(-1) as { ends_ms: number | null }).ends_ms).toEqual(expect.any(Number))
    expect((named(h, 'putSetting')[0] as [string, { state: string }])[1].state).toBe('running')
    expect(h.reloaded.at(-1)).toEqual(['timer'])
    const r = harness({ ...SOURCE, settings: { timer: { state: 'running', ends_ms: Date.now() + 600_000, left_s: 1500, task: null } } })
    await r.actions.toggleFocus?.()
    expect(r.sent.at(-1)).toEqual({ type: 'timer', ends_ms: null })
    await h.actions.startTodo?.('11')
    expect((named(h, 'putSetting')[1] as [string, { task: { id: number } }])[1].task.id).toBe(11)
  })

  it('a rejected call says Couldn\'t save and still reloads', async () => {
    const h = harness(undefined, ['updateTask', 'setPriority'])
    await h.actions.toggleTodo?.('11')
    expect(h.s().status).toBe("Couldn't save to do, changed back")
    expect(h.reloaded.length).toBe(1)
    await h.actions.togglePriority?.('th2')
    expect(h.s().status).toBe("Couldn't save priority, changed back")
    expect(h.reloaded.length).toBe(2)
  })
})

describe('S3: a change shows at once, and is taken back when the save fails', () => {
  const cases: [string, string, (h: ReturnType<typeof harness>) => unknown, (h: ReturnType<typeof harness>) => unknown][] = [
    ['a to do', 'updateTask', (h) => h.actions.toggleTodo?.('11'), (h) => !!h.s().done['11']],
    ['a priority', 'setPriority', (h) => h.actions.togglePriority?.('th2'), (h) => !!h.s().priority.th2],
    ['an event done', 'setEventDone', (h) => h.actions.toggleEventDone?.('0:13:Lab sync'), (h) => !!h.s().eventDone['0:13:Lab sync']],
    ['an event removed', 'hideEvent', (h) => h.actions.removeEvent?.(h.s().data.week.find((e) => e.title === 'Lab sync')!), (h) => [h.s().data.week.map((e) => e.title), h.s().data.events.map((e) => e.title)]],
    ['the daily sync', 'putDaily', (h) => h.actions.setDaily?.({ at: '06:30' }), (h) => h.s().data.sync.daily],
    ['the cap', 'setDailyCap', (h) => h.actions.capUp?.(), (h) => h.s().capK],
    ['write done to Obsidian', 'setPrepWrite', (h) => h.actions.setWriteBack?.(!h.s().writeBack), (h) => h.s().writeBack],
  ]
  it.each(cases)('%s', async (_name, route, click, shown) => {
    // The harness's reload reads nothing, as when the backend is away.
    const bad = harness(undefined, [route])
    const before = shown(bad)
    const saving = click(bad)
    const during = shown(bad)
    expect(during).not.toEqual(before)
    await saving
    expect(shown(bad)).toEqual(before)
    expect(bad.s().status).toMatch(/^Couldn't save .*, changed back$/)
    const good = harness()
    await click(good)
    expect(shown(good)).toEqual(during)
  })

  it('two failed clicks go back to what the server has, and an old failure does not undo a newer click', async () => {
    const bad = harness(undefined, ['updateTask', 'setDailyCap'])
    const [done, cap] = [!!bad.s().done['11'], bad.s().capK]
    await Promise.all([bad.actions.toggleTodo?.('11'), bad.actions.toggleTodo?.('11'), bad.actions.capUp?.(), bad.actions.capUp?.()])
    expect([!!bad.s().done['11'], bad.s().capK]).toEqual([done, cap])
    // The first save fails, the second one holds.
    const h = harness()
    let n = 0
    const real = h.api.setDailyCap
    h.api.setDailyCap = async (...a) => (n++ ? real(...a) : Promise.reject(new Error('away')))
    await Promise.all([h.actions.capUp?.(), h.actions.capUp?.()])
    expect(h.s().capK).toBe(cap + 20)
  })

  it('a sync that the server did not start is not called started', async () => {
    const h = harness()
    h.api.syncGoogle = async () => false
    await h.actions.syncOne?.('mail')
    expect(h.s().status).toMatch(/^Not started: a sync is still running/)
  })

  it('a second click on the way sends the other way round, not the same again', async () => {
    const h = harness()
    await Promise.all([h.actions.toggleTodo?.('11'), h.actions.toggleTodo?.('11')])
    expect(named(h, 'updateTask')).toEqual([[11, { status: 'done' }], [11, { status: 'open' }]])
  })
})

it('keeps event keys and ids in step around an all-day event between two timed ones', () => {
  const [a, b, holiday] = WEEK.days[0].events
  const events = weekEvents({ ...WEEK, days: [{ date: '2026-12-14', events: [a, holiday, b] }] }, NOW, '2026-12-14')
  expect(events.map((e) => [e.key, e.raw.id])).toEqual([['2026-12-14:0:13:Lab sync', 'e1'], ['2026-12-14:0:15:Review', 'e2']])
})

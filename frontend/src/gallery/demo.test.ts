import { describe, expect, it } from 'vitest'
import { mergeSaved, isDefault } from './customize'
import * as demo from './demo'
import { parseRoute } from './route'
import { emptyData } from '../live/toData'
import demoSource from './demo.ts?raw'

const run = (s: demo.DemoState, ...actions: demo.DemoAction[]) => actions.reduce(demo.reduce, s)
const start = () => demo.initialState('map')

describe('gallery demo state', () => {
  it('toggles a to do and logs it', () => {
    const s = run(start(), { type: 'toggleTodo', id: 't2' })
    expect(s.done.t2).toBe(true)
    expect(demo.doneCount(s)).toEqual({ done: 2, total: 9 })
    expect(s.status).toBe('Done Jane Street OA')
    expect(demo.todos(s).at(-1)?.done).toBe(true)
  })

  it('removes an event at once, asks about one that repeats, and puts events back', () => {
    const find = (s: demo.DemoState, title: string) => s.data.week.filter((e) => e.title === title)
    let s = start()
    const [meeting] = find(s, 'Imaging lab meeting')
    s = run(s, { type: 'pickEvent', key: demo.eventKey(meeting) }, { type: 'removeEvent', event: meeting })
    expect([find(s, 'Imaging lab meeting').length, s.pickedEvent, s.removedNow?.title]).toEqual([0, null, 'Imaging lab meeting'])
    s = run(s, { type: 'putBackEvent', id: s.removedNow!.id })
    expect([s.data.week, s.data.removed]).toEqual([start().data.week, []])
    const [standup] = find(s, 'RealTorch standup')
    s = run(s, { type: 'removeEvent', event: standup })
    expect([s.removing?.title, find(s, 'RealTorch standup').length]).toEqual(['RealTorch standup', 1])
    expect(run(s, { type: 'askRemove', event: null }).removing).toBeNull()
    s = run(s, { type: 'removeEvent', event: standup, every: true })
    expect([s.removing, find(s, 'RealTorch standup').length, s.data.removed?.[0].every]).toEqual([null, 0, true])
    // Today's own list and its free time follow.
    const [lab] = s.data.events.filter((e) => e.title === 'Lab sync')
    expect(run(s, { type: 'removeEvent', event: lab, every: false }).data.events.some((e) => e.title === 'Lab sync')).toBe(false)
  })

  it('adds a to do with the app parser', () => {
    const s = run(start(), { type: 'addTodo', text: 'Read GLIMPSE draft #research fri 45m !' })
    const t = demo.todos(s).find((x) => x.text === 'Read GLIMPSE draft')
    expect(t).toMatchObject({ ws: 'research', when: 'Fri', length: '45m', urgent: true })
  })

  it('sleeps and wakes windows, and parks a workspace', () => {
    let s = run(start(), { type: 'flipWindow', ws: 'research', index: 0 })
    expect(demo.workspaceView(s, 0).windows[0].mode).toBe('asleep')
    expect(demo.workspaceView(s, 0).state).toBe('Mixed')
    s = run(s, { type: 'park' })
    expect(demo.workspaceView(s, 0).state).toBe('Hidden')
    s = run(s, { type: 'openAll' })
    expect(demo.workspaceView(s, 0).state).toBe('Live')
  })

  it('saves a draft and never sends', () => {
    const s = run(start(), { type: 'saveDraft' })
    expect(demo.mail(s).saved).toBe(true)
    expect(s.status).toBe('Saved draft to RealTorch, not sent')
  })

  it('filters mail and keeps a visible selection', () => {
    const s = run(start(), { type: 'selectMail', id: 'm4' }, { type: 'mailFilter', filter: 'priority' })
    expect(demo.mails(s).every((m) => s.priority[m.id])).toBe(true)
    expect(demo.mailCounts(s)).toEqual({ all: 5, priority: 2 })
    expect(s.mailId).toBe('m1')
  })

  it('parses and adds an event', () => {
    expect(demo.parseEvent('Lunch with lab Friday 12:30')).toMatchObject({ day: 4, start: 12.5, title: 'Lunch with lab' })
    expect(demo.parseEvent('Call mom sun 7pm')).toMatchObject({ day: 6, start: 19, title: 'Call mom' })
    expect(demo.parseEvent('no day here')).toBeNull()
    const s = run(start(), { type: 'addEvent' })
    expect(demo.week(s).events.some((e) => e.title === 'Lunch with lab')).toBe(true)
  })

  it('filters the switcher and runs rows', () => {
    let s = run(start(), { type: 'switcher', open: true }, { type: 'query', text: 'jane' })
    expect(demo.switcherRows(s).map((r) => r.label)).toEqual(['Jane Street portal', 'Jane Street OA', 'Your online assessment link'])
    s = run(s, { type: 'switcherRun' })
    expect(s).toMatchObject({ switcherOpen: false, screen: 'workspaces', wsIndex: 2 })
    s = run(s, { type: 'switcher', open: true }, { type: 'query', text: 'buy milk' }, { type: 'switcherRun' })
    expect(demo.todos(s).some((t) => t.text === 'buy milk')).toBe(true)
  })

  it('runs the focus timer and the track on the clock', () => {
    let s = run(start(), { type: 'focus' }, { type: 'play' }, { type: 'tick' })
    expect(demo.focusView(s).left).toBe('24:59')
    expect(demo.nowPlaying(s).pos).toBe('1:46')
    s = run(s, { type: 'focus' })
    expect(demo.focusView(s)).toMatchObject({ running: false, label: 'Resume focus', left: '24:59' })
    s = run(s, { type: 'tick' }, { type: 'focus' }, { type: 'tick' })
    expect(demo.focusView(s).left).toBe('24:58')
    s = run(s, { type: 'resetFocus' })
    expect(demo.focusView(s)).toMatchObject({ running: false, left: '25:00' })
  })

  it('cycles models and keeps the cap in range', () => {
    const picked = run(start(), { type: 'pickModel', job: 'Story check', model: 'Haiku 5.5' })
    expect(picked.jobOrder['Story check'][0]).toBe('Haiku 5.5')
    expect(picked.jobOrder['Story check'].filter((m) => m === 'Haiku 5.5')).toHaveLength(1)
    let s = run(start(), { type: 'cycleModel', job: 'Story check' })
    expect(demo.jobs(s)[0].model).toBe('Gemini')
    for (let i = 0; i < 10; i++) s = run(s, { type: 'cap', byK: -10 })
    expect(s.capK).toBe(10)
  })

  it('draws a text progress bar', () => {
    expect(demo.asciiBar(0.5, 8)).toBe('[####....]')
  })
})

describe('gallery requirement state', () => {
  const st = (s: demo.DemoState, ...a: demo.DemoAction[]) => run(s, ...a)

  it('logs a generic act', () => {
    const s = st(start(), { type: 'act', verb: 'Synced', what: 'mail' })
    expect(s.status).toBe('Synced mail')
  })
  it('toggles priority', () => {
    const s = st(start(), { type: 'togglePriority', id: 'm3' })
    expect(demo.mailCounts(s).priority).toBe(3)
  })
  it('runs one practice timer', () => {
    let s = st(start(), { type: 'practiceStart' }, { type: 'practiceStart' })
    for (let i = 0; i < 60; i++) s = st(s, { type: 'tick' })
    s = st(s, { type: 'practiceStop' })
    expect(s.practice).toMatchObject({ running: false, startedS: null, weekMin: 391 })
    expect(s.practice.sessions).toHaveLength(4)
  })
  it('sets calendar state', () => {
    const s = st(start(), { type: 'calView', view: 'month' }, { type: 'eventDone', key: 'k' }, { type: 'miniMonth', by: 1 }, { type: 'pickEvent', key: 'k' })
    expect(s).toMatchObject({ calView: 'month', miniMonth: 1, pickedEvent: 'k' })
    expect(s.eventDone.k).toBe(true)
    expect(demo.miniMonthView(s).label).toBe('January 2027')
  })
  it('sets notes tab and mode, and every tab has content', () => {
    const s = st(start(), { type: 'notesTab', tab: 'stats' }, { type: 'noteMode', mode: 'preview' })
    expect(s).toMatchObject({ notesTab: 'stats', noteMode: 'preview' })
    const p = demo.notePanels(s)
    expect(p.outline.length).toBeGreaterThan(0)
    expect(p.linksOut.some((l) => l.missing)).toBe(true)
    expect(p.links.length).toBeGreaterThan(0)
    expect(p.history.length).toBeGreaterThan(0)
    expect(p.stats.open).toBeGreaterThan(0)
  })
  it('sets look and panels', () => {
    let s = st(start(), { type: 'controlOpen', open: true }, { type: 'look', patch: { glow: false, theme: 'ice' } }, { type: 'panel', id: 'log', on: true })
    expect(s.controlOpen).toBe(true)
    expect(s.look).toMatchObject({ glow: false, theme: 'ice' })
    expect(s.panels.log).toBe(true)
    s = st(s, { type: 'resetLook' })
    expect(s.look.glow).toBe(true)
  })
  it('closes, edits and refuses workspaces', () => {
    let s = st(start(), { type: 'closeWorkspace', id: 'research', note: 'Stopped at plots' })
    expect(s.wsLeftOff.research).toBe('Stopped at plots')
    expect(demo.wsWord(s, 'research')).toBe('HIDDEN')
    s = st(s, { type: 'cycleTabMode', ws: 'research', index: 0 })
    expect(s.wsTabs.research[0].mode).toBe('close')
    s = st(s, { type: 'forgetTab', ws: 'research', index: 0 })
    expect(s.wsTabs.research).toHaveLength(2)
    s = st(s, { type: 'addWorkspace', name: 'Side project' })
    expect(demo.wsWord(s, 'w1')).toBe('EMPTY')
    s = st(s, { type: 'renameWorkspace', id: 'w1', name: 'Side' }, { type: 'renameWorkspace', id: 'prep', name: 'X' })
    expect(demo.workspaceList(s).find((w) => w.id === 'w1')?.name).toBe('Side')
    expect(demo.workspaceList(s).find((w) => w.id === 'prep')?.name).toBe('Prep')
    s = st(s, { type: 'deleteWorkspace', id: 'prep' }, { type: 'deleteWorkspace', id: 'w1' })
    expect(demo.workspaceList(s).map((w) => w.id)).toContain('prep')
    expect(demo.workspaceList(s).map((w) => w.id)).not.toContain('w1')
  })

  it('a workspace with no windows is empty, or hidden when it has something saved', () => {
    const s = start()
    const [first, ...rest] = s.data.workspaces
    const bare = { ...s, data: { ...s.data, workspaces: [{ ...first, windows: [] }, ...rest] }, wsTabs: { ...s.wsTabs, [first.id]: [] } }
    expect(demo.wsWord(bare, first.id)).toBe('EMPTY')
    expect(demo.wsWord({ ...bare, wsTabs: s.wsTabs }, first.id)).toBe('HIDDEN')
  })
  it('handles prep actions', () => {
    let s = st(start(), { type: 'reviewResult', problem: 'Coin Change', result: 'Accepted', confidence: 4 })
    expect(demo.reviews(s)[1].result).toEqual({ result: 'Accepted', confidence: 4 })
    s = st(s, { type: 'prepUrl', text: 'https://leetcode.com/problems/two-sum/' }, { type: 'addProblem' })
    expect(s.prepAdded).toEqual(['two-sum'])
    s = st(s, { type: 'prepSync' }, { type: 'writeBack', on: true }, { type: 'editPatterns', problem: 'Coin Change', pattern: 'DP 2D' })
    expect(s).toMatchObject({ prepSynced: true, writeBack: true })
    expect(demo.viewOf(s).sync.rows.find((r) => r.id === 'prep')).toMatchObject({ when: '5:20 PM', said: 'no change' })
    expect(demo.viewOf(st(s, { type: 'daily', patch: { at: '06:30' } })).sync.daily).toMatchObject({ on: true, at: '06:30' })
    expect(demo.reviews(s)[1].pattern).toBe('DP 2D')
  })
  it('handles model order and key', () => {
    let s = st(start(), { type: 'saveKey', saved: false }, { type: 'jobUp', job: 'Story check', index: 1 })
    expect(s.keySaved).toBe(false)
    expect(demo.jobs(s)[0].models).toEqual(['Haiku 5.5', 'ChatGPT'])
    s = st(s, { type: 'jobBackup', job: 'Story check' }, { type: 'jobRemove', job: 'Story check', index: 0 })
    expect(demo.jobs(s)[0].models).toEqual(['ChatGPT', 'Sonnet 5.5'])
    s = st(s, { type: 'jobReset', job: 'Story check' })
    expect(demo.jobs(s)[0].model).toBe('ChatGPT')
  })
  it('asks an account for its sign-in first, and only then makes a call', () => {
    let s = st(start(), { type: 'testAccount', name: 'Ollama' }, { type: 'testAccount', name: 'Gemini' })
    expect(s.tested).toMatchObject({ Ollama: { stage: 'no', says: 'Ollama: not running' }, Gemini: { stage: 'ready', says: 'Signed in' } })
    s = st(s, { type: 'callAccount', name: 'Gemini' })
    expect(s.tested.Gemini).toMatchObject({ stage: 'passed', says: 'Passed in 3.1 s' })
  })
  it('computes free time and week load', () => {
    const s = start()
    expect(demo.freeTime(s).freeMin).toBe(100)
    expect(demo.weekLoad(s)).toHaveLength(7)
  })
})

describe('gallery customization and routes', () => {
  const defaults = { palette: 'alpine', contours: true, density: 1 }

  it('keeps saved values only when they match the defaults', () => {
    expect(mergeSaved(defaults, { palette: 'dusk', contours: 'no', extra: 1 })).toEqual({ ...defaults, palette: 'dusk' })
    expect(mergeSaved(defaults, null)).toEqual(defaults)
    expect(isDefault(defaults, { ...defaults })).toBe(true)
  })

  it('reads the address', () => {
    const ids = ['a', 'b']
    expect(parseRoute('', ids)).toEqual({ kind: 'grid', screen: 'map' })
    expect(parseRoute('?v=a&screen=inbox', ids)).toEqual({ kind: 'full', id: 'a', screen: 'inbox' })
    expect(parseRoute('?v=a&bare=1&screen=nope', ids)).toEqual({ kind: 'alone', id: 'a', screen: 'map', embed: false })
    expect(parseRoute('?v=zz', ids)).toEqual({ kind: 'grid', screen: 'map' })
    expect(parseRoute('?compare=b,a', ids)).toEqual({ kind: 'compare', ids: ['b', 'a'], screen: 'map' })
  })
})

describe('0.7 detail', () => {
  const run = (...as: demo.DemoAction[]) => as.reduce(demo.reduce, demo.initialState('map'))

  it('unflagging the open thread on the Priority tab moves to the next one', () => {
    const s = run({ type: 'mailFilter', filter: 'priority' })
    expect(demo.mails(s).map((m) => [m.id, m.priority])).toEqual([['m1', true], ['m2', true]])
    const off = demo.reduce(s, { type: 'togglePriority', id: 'm1' })
    expect(off.mailId).toBe('m2')
    expect(demo.mail(run({ type: 'original' })).original).toBe(true)
  })

  it('Close sleeps the windows, keeps the note and counts tabs by mode', () => {
    const s = run({ type: 'tabMode', ws: 'research', index: 0, mode: 'close' }, { type: 'closeWorkspace', note: 'stopped at UMAP sweep' })
    expect(demo.workspaceView(s, 0).state).toBe('Hidden')
    expect(s.wsLeftOff.research).toBe('stopped at UMAP sweep')
    expect(s.status).toBe('Closed Research: saved 3 tabs, closed 2, slept 1')
  })

  it('the practice timer logs whole minutes into the week', () => {
    let s = run({ type: 'prepTimer' })
    for (let i = 0; i < 125; i++) s = demo.reduce(s, { type: 'tick' })
    s = demo.reduce(s, { type: 'prepTimer' })
    expect(s.status).toBe('Logged 2 min of practice')
    expect(demo.prepView(s).hours).toBe(6.5)
    expect(demo.prepView(s).loggedMin).toBe(2)
  })

  it('adds a problem from a link or slug once', () => {
    expect(demo.problemTitle('https://leetcode.com/problems/two-sum/')).toBe('Two Sum')
    expect(demo.problemTitle('neetcode.io/problems/group-anagrams')).toBe('Group Anagrams')
    expect(demo.problemTitle('hello world')).toBeNull()
    const s = run({ type: 'addProblem', text: 'two-sum' }, { type: 'addProblem', text: 'two-sum' })
    expect(demo.attempts(s)[0].problem).toBe('Two Sum')
    expect(s.status).toBe('Two Sum is already in the log')
  })

  it('a to do starts the focus timer with its title', () => {
    const s = run({ type: 'startTodo', id: 't1' })
    expect(demo.focusView(s).running).toBe(true)
    expect(demo.focusView(s).what).toBeTruthy()
  })
})

describe('gallery data bundle', () => {
  const hash = (text: string) => [...text].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 0)

  it('shows the same map view as before the bundle', () => {
    const v: Record<string, unknown> = { ...demo.viewOf(demo.initialState('map')) }
    // Build 0.11 added these straight from the data for the round 5 designs; the rest must not have moved.
    for (const k of ['now', 'accounts', 'runs', 'cooldowns', 'patterns', 'status', 'prepSync', 'storyCheck', 'notePaths', 'notes', 'tokensTodayK', 'tokens14d', 'memBudgetGb']) delete v[k]
    // 0.19 added the probability questions the same way.
    for (const k of ['questions', 'topics']) delete v[k]
    // The Sync page (Y2) reads its rows the same way.
    delete v.sync
    // 0.12 added the week's all-day events and load state; without them the view is byte for byte the old one.
    const { allDay, state, ...week } = v.week as ReturnType<typeof demo.week>
    // 0.19 puts what Notes says is due above the hours.
    expect([allDay, state]).toEqual([[{ day: 1, title: 'cheat sheet, Algorithms', due: 'week/2026-w51.md' }], 'ready'])
    // 0.17 says Hidden for a workspace with no window open, where it said Asleep.
    // 0.19 marks the events that repeat, and has a line with a due date in the week's note; its word count is
    // all that moved then (2749701591 before, checked without the line). T4 took the unused jobs out of `jobs` and
    // `runs`, the only two parts that changed (17850, 3143124467 before).
    const json = JSON.stringify({ ...v, week }).replaceAll(',"repeats":true', '').replace('{"kind":"p","text":"Algorithms -> cheat sheet -> December 15"},', '').replaceAll('"state":"Hidden"', '"state":"Asleep"').replaceAll('"word":"HIDDEN"', '"word":"ASLEEP"')
    expect([json.length, hash(json)]).toEqual([17646, 623996008])
  })

  it('names the shown moment in words, across a month end too', () => {
    expect(demo.viewOf(demo.initialState('map')).now).toMatchObject({ day: 0, weekday: 'Monday', dateShort: 'Mon 14 Dec', dateLong: 'Monday, 14 December', weekRange: '14 to 20 December' })
    expect(demo.nowView(new Date(2027, 0, 1, 9).getTime())).toMatchObject({ day: 4, weekRange: '28 December to 3 January' })
  })

  it('gives seven days of load before the week has loaded', () => {
    const s = demo.initialState('map')
    expect(demo.weekLoad({ ...s, data: { ...s.data, weekDays: [], week: [] } })).toHaveLength(7)
  })

  it('the data action replaces to dos and keeps the rest of the state', () => {
    const s0 = run(demo.initialState('inbox'), { type: 'query', text: 'jane' })
    const one = { ...s0.data.todos[0], id: 'z1', text: 'Only one' }
    const s1 = demo.reduce(s0, { type: 'data', data: { todos: [one] } })
    expect(demo.viewOf(s1).todos.map((t) => t.id)).toEqual(['z1'])
    expect(s1.screen).toBe('inbox')
    expect(s1.query).toBe('jane')
    expect(s1.data.workspaces).toBe(s0.data.workspaces)
  })

  it('demo.ts reads sample constants only through the state', () => {
    const block = /import \{([^}]*)\} from '\.\/sample'/.exec(demoSource)![1]
    const names = block.split(',').map((x) => x.trim()).filter((x) => x && !x.startsWith('type '))
    expect(names.sort()).toEqual(['SAMPLE_DATA', 'hourLabel12'])
  })
})

describe('empty data', () => {
  const screens: demo.Screen[] = ['map', 'today', 'workspaces', 'inbox', 'calendar', 'prep', 'notes', 'models']
  it('draws every screen without lists, and ignores actions that need one', () => {
    for (const screen of screens) {
      const s = demo.initialState(screen, emptyData(1))
      expect(() => demo.viewOf(s)).not.toThrow()
      const v = demo.viewOf(s)
      expect(v.workspace.id).toBe('')
      expect(v.mail.id).toBe('')
      expect(v.note.id).toBe('')
      expect(() => [{ type: 'openAll' }, { type: 'park' }, { type: 'fileHere' }, { type: 'saveTabs' }, { type: 'addLastWindow' }, { type: 'closeWorkspace', note: 'x' }, { type: 'play' }, { type: 'tick' }].reduce((a, x) => demo.reduce(a, x as demo.DemoAction), s)).not.toThrow()
    }
  })
  it('a data load keeps the selection in range and local edits', () => {
    let s = demo.initialState('workspaces', emptyData(1))
    const tabs = { a: [{ title: 't', site: 's', mode: 'live' as const }] } as unknown as demo.DemoState['data']['savedTabs']
    const ws = (id: string) => ({ id, name: id, short: id, sub: '', memGb: 0, windows: [] })
    s = demo.reduce(s, { type: 'data', data: { workspaces: [ws('a'), ws('b'), ws('c')], savedTabs: tabs } })
    s = demo.reduce(s, { type: 'selectWorkspace', index: 2 })
    s = demo.reduce(s, { type: 'cycleTabMode', ws: 'a', index: 0 })
    const mode = s.wsTabs.a[0].mode
    s = demo.reduce(s, { type: 'data', data: { workspaces: [ws('a')], savedTabs: tabs } })
    expect(s.wsIndex).toBe(0)
    expect(s.wsTabs.a[0].mode).toBe(mode)
  })
})

describe('live practice hours', () => {
  it('counts minutes logged with a problem, not only the timer sessions', () => {
    const at = new Date(2026, 11, 23, 12).getTime()
    const data = { ...emptyData(at), practiceSeed: [{ day: 0, start: 9, minutes: 90 }], practiceMin: 310 }
    const s = demo.initialState('prep', data)
    expect(demo.prepView(s)).toMatchObject({ hours: 5.2, loggedMin: 0 })
    const next = demo.reduce(demo.initialState('prep', emptyData(at)), { type: 'data', data })
    expect(demo.prepView(next).hours).toBe(5.2)
  })
})

describe('other weeks', () => {
  it('numbers live weeks as the notes do, across the new year', () => {
    const at = new Date(2026, 11, 23, 12).getTime()
    const live = (weekOffset: number) => demo.week({ ...demo.initialState('calendar', emptyData(at)), weekOffset }).label
    expect([-1, 0, 1, 2, 3].map(live)).toEqual(['Week 51', 'Week 52', 'Week 53', 'Week 1', 'Week 2'])
    expect(demo.nowView(at).weekLabel).toBe('Week 52')
    expect(demo.isoWeek(new Date(2028, 0, 1))).toBe(52)
    expect(demo.isoWeek(new Date(2025, 11, 29))).toBe(1)
  })
  const now = new Date(2026, 11, 14, 17, 20).getTime()
  const next = { ...demo.initialState('calendar', emptyData(now)), weekOffset: 1 }
  const weekly = { day: 2, start: 10, end: 11, title: 'Weekly', ws: '' as const, kind: 'event' as const }

  it('is loading live until cached, and empty but ready in the gallery', () => {
    expect(demo.week(next)).toMatchObject({ state: 'loading', events: [], allDay: [], sample: false })
    expect(demo.week({ ...demo.initialState('calendar'), weekOffset: 1 })).toMatchObject({ state: 'ready', events: [] })
  })

  it('gives one date its events from the week it is in', () => {
    const s = {
      ...next, weekOffset: 0,
      data: { ...next.data, week: [weekly], otherWeeks: { '2026-12-07': { state: 'ready' as const, events: [{ ...weekly, week: '2026-12-07' }], allDay: [{ day: 6, title: 'Trip' }] } } },
    }
    expect(demo.dayEvents(s, new Date(2026, 11, 16)).events).toEqual([weekly])
    expect(demo.dayEvents(s, new Date(2026, 11, 9)).events).toMatchObject([{ week: '2026-12-07' }])
    expect(demo.dayEvents(s, new Date(2026, 11, 13))).toMatchObject({ events: [], allDay: [{ title: 'Trip' }], state: 'ready' })
    expect(demo.dayEvents(s, new Date(2026, 10, 30))).toMatchObject({ events: [], state: 'loading' })
  })

  it('keys the same weekly event by its week', () => {
    expect(demo.eventKey(weekly)).toBe('2:10:Weekly')
    expect(demo.eventKey({ ...weekly, week: '2026-12-21' })).toBe('2026-12-21:2:10:Weekly')
  })

  it('dots the mini month on days with events in any loaded week, all-day ones too', () => {
    const otherWeeks = { '2026-12-21': { state: 'ready' as const, events: [weekly], allDay: [{ day: 4, title: 'Trip' }] } }
    const s = { ...next, data: { ...next.data, week: [{ ...weekly, day: 1 }], otherWeeks } }
    expect(demo.miniMonthView(s).cells.filter((c) => c.dot).map((c) => c.day)).toEqual([15, 23, 25])
  })
})

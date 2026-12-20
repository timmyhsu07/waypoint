import { describe, expect, it } from 'vitest'
import { mergeSaved, isDefault } from './customize'
import * as demo from './demo'
import { parseRoute } from './route'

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
    expect(demo.workspaceView(s, 0).state).toBe('Asleep')
    s = run(s, { type: 'openAll' })
    expect(demo.workspaceView(s, 0).state).toBe('Live')
  })

  it('saves a draft and never sends', () => {
    const s = run(start(), { type: 'saveDraft' })
    expect(demo.mail(s).saved).toBe(true)
    expect(s.status).toBe('Saved draft to RealTorch, not sent')
  })

  it('filters mail and keeps a visible selection', () => {
    const s = run(start(), { type: 'selectMail', id: 'm4' }, { type: 'mailFilter', filter: 'reply' })
    expect(demo.mails(s).every((m) => m.needsReply)).toBe(true)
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
    expect(demo.focusView(s)).toMatchObject({ running: false, label: 'Start focus' })
  })

  it('cycles models and keeps the cap in range', () => {
    let s = run(start(), { type: 'cycleModel', job: 'Parse event' })
    expect(demo.jobs(s)[0].model).toBe('Sonnet 5.5')
    for (let i = 0; i < 10; i++) s = run(s, { type: 'cap', byK: -10 })
    expect(s.capK).toBe(10)
  })

  it('draws a text progress bar', () => {
    expect(demo.asciiBar(0.5, 8)).toBe('[####....]')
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

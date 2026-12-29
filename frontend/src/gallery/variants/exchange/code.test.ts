import { describe, expect, it } from 'vitest'
import { complete } from './commands'
import { tagsOf } from './ctx'
import { clock12, evWhen, flipCheck, inOrder, inPlace, liveMem, nextLines, slug, span, weekHours, wsOfEvent } from './helpers'
import { readQuestion } from './cmd-pages'
import { NAME } from './mark'
import { num, read } from './line'
import { TEXT_ROLES, THEME_IDS, THEMES, contrast, onHot } from './themes'

describe('exchange lines', () => {
  it('reads the command, its words and its flags', () => {
    expect(read('  WS  Research ')).toEqual({ head: 'ws', args: ['Research'], rest: 'Research', flags: [] })
    expect(read('delete w1 --yes')).toEqual({ head: 'delete', args: ['w1'], rest: 'w1', flags: ['yes'] })
    expect(read('')).toEqual({ head: '', args: [], rest: '', flags: [] })
    expect([num('2'), num('0'), num('x'), num(undefined)]).toEqual([2, null, null, null])
  })
  it('completes from the front only', () => {
    expect(complete('wa', ['sleep res', 'wake res'])).toBe('wake res')
    expect(complete('wake res', ['wake res'])).toBeNull()
    expect(complete('', ['wake res'])).toBeNull()
  })
  it('tags a new workspace by its name, or its id when that is taken', () => {
    const list = [{ id: 'research', name: 'Research', index: 0 }, { id: 'w1', name: 'Side project', index: -1 }, { id: 'w2', name: 'Reservoir', index: -1 }]
    expect(tagsOf(list, ['RES'])).toEqual({ research: 'res', w1: 'sid', w2: 'w2' })
  })
})

describe('exchange helpers', () => {
  it('times, spans, names and memory', () => {
    expect([clock12(17.5), clock12(9), clock12(12.25), clock12(23.999)]).toEqual(['5:30 PM', '9:00 AM', '12:15 PM', '12:00 AM'])
    expect([span(100), span(30), span(120)]).toEqual(['1 h 40 min', '30 min', '2 h'])
    expect(slug('Top K Frequent')).toBe('top-k-frequent')
    expect(liveMem([{ memGb: 0.62, status: 'open' }, { memGb: 0.4, status: 'asleep' }, { memGb: 0.18, status: 'open' }])).toBe(0.8)
  })
  it('says when an event is', () => {
    const e = { day: 1, start: 9.5, end: 10, title: 'a', ws: 'x' }
    expect([evWhen(e), evWhen(e, 1)]).toEqual(['Tue 9:30 AM', '9:30 AM'])
  })
  it('flips a check line', () => {
    expect(flipCheck('a\n- [ ] One', 1)).toBe('a\n- [x] One')
  })
})

describe('what is next, and how full the week is', () => {
  const list = [{ id: 'research', name: 'Research' }, { id: 'prep', name: 'Prep' }, { id: 'side', name: 'Side project' }]
  const ev = (day: number, start: number, title: string, ws = '', calendar = '') => ({ day, start, end: start + 1, title, ws, calendar, kind: 'event' })
  it('knows a workspace by its own id, else by its name as a whole word', () => {
    expect(wsOfEvent(ev(0, 9, 'x', 'prep'), list)).toBe('prep')
    expect(wsOfEvent(ev(0, 9, 'Side project: demo'), list)).toBe('side')
    expect(wsOfEvent(ev(0, 9, 'Lab', '', 'Research'), list)).toBe('research')
    expect(wsOfEvent(ev(0, 9, 'Prepare slides'), list)).toBeNull()
  })
  it('gives each workspace its next event, and the soonest of the rest while there is room', () => {
    const events = [ev(0, 8, 'over', 'prep'), ev(1, 9, 'Prep mock'), ev(0, 20, 'Dinner'), ev(2, 9, 'Lab', 'research'), ev(3, 9, 'Lab 2', 'research'), ev(4, 9, 'Gym')]
    expect(nextLines(events, list, 12, 0, 4).map((x) => [x.e.title, x.ws])).toEqual([['Dinner', null], ['Prep mock', 'prep'], ['Lab', 'research'], ['Lab 2', 'research']])
    expect(nextLines(events, list, 12, 0, 2).map((x) => x.ws)).toEqual(['research', 'prep'])
    expect(nextLines(events, list, 12, 0, 1)).toHaveLength(1)
  })
  it('keeps the fixed workspaces in one order, then mine as they came', () => {
    expect(inPlace(['z', 'academic', 'prep', 'a', 'research'].map((id) => ({ id }))).map((w) => w.id)).toEqual(['research', 'academic', 'prep', 'z', 'a'])
  })
  it('counts hours a day: late to dos today, a weekday already past not at all', () => {
    const t = (when: string, length: string, done = false) => ({ when, length, done })
    const days = weekHours([ev(2, 9, 'a'), { ...ev(2, 9, 'due'), kind: 'deadline' }], [t('Late 3d', '30m'), t('Today', '1h'), t('Fri', '2h'), t('Mon', '9h'), t('Wed', '1h', true), t('No date', '1h')], 2)
    expect(days.map((d) => [d.events, d.todos])).toEqual([[0, 0], [0, 0], [1, 1.5], [0, 0], [0, 2], [0, 0], [0, 0]])
  })
  it('puts to dos in the order to do them', () => {
    const t = (when: string, done = false, urgent = false) => ({ when, done, urgent })
    const got = inOrder([t('No date'), t('Mon'), t('Today'), t('Fri'), t('Late 2d'), t('Today', true), t('Late 9d'), t('Today', false, true)], 2)
    expect(got.map((x) => `${x.when}${x.urgent ? '!' : ''}${x.done ? ' done' : ''}`)).toEqual(['Late 9d', 'Late 2d', 'Today!', 'Today', 'Fri', 'Mon', 'No date', 'Today done'])
  })
})

it('reads a probability question with its topic, result, how sure and minutes', () => {
  const topics = ['Conditional', 'Markov chains']
  expect(readQuestion('Two aces, 1 of 2 known #cond right 3 6m', topics)).toEqual({ question: 'Two aces, 1 of 2 known', topic: 'Conditional', result: 'right', sure: 3, minutes: 6 })
  expect(readQuestion('Walk to 3 wrong #markov', topics)).toEqual({ question: 'Walk to 3', topic: 'Markov chains', result: 'wrong' })
  expect(readQuestion('Two aces right', topics)).toContain('a topic')
  expect(readQuestion('Two aces #cond', topics)).toContain('right, wrong or hint')
  expect(readQuestion('Two aces #knots right', topics)).toContain('topics:')
  expect(readQuestion('', topics)).toContain('type the question')
})

it('the wordmark is eight letters of one height', () => {
  expect(NAME.d).toHaveLength(8)
  for (const d of NAME.d) {
    const y = [...d.matchAll(/[ML][\d.-]+ ([\d.-]+)/g)].map((m) => Number(m[1]))
    expect([Math.min(...y), Math.max(...y)]).toEqual([0, 100])
  }
})

describe('exchange themes', () => {
  it('lists them in the order they are offered', () => {
    expect(THEME_IDS).toEqual(['amber', 'crimson', 'midnight', 'steel', 'olive', 'paper', 'bone', 'white', 'phosphor', 'mainframe', 'plasma', 'cobalt', 'vault', 'ledger'])
    expect(Object.keys(THEMES)).toEqual([...THEME_IDS])
  })
  for (const [id, t] of Object.entries(THEMES)) {
    it(`${id}: every text role reaches 4.5:1`, () => {
      for (const r of TEXT_ROLES) expect(contrast(t[r], t.bg), r).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.selFg, t.sel)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(onHot(t), t.hot)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.bg, t.am), 'the date on its block').toBeGreaterThanOrEqual(4.5)
    })
  }
})

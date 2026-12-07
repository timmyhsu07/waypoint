import { expect, test } from 'vitest'
import { allPanels, anyPanel, DEFAULT_LOOK, LOOK_KEYS, lookFrom, nextWordmark, PANELS, rootClass } from './control'

test('defaults match the draft', () => {
  expect(DEFAULT_LOOK).toEqual({
    theme: 'mono',
    wordmark: 'ascii',
    timerShown: true,
    scanlines: true,
    glow: true,
    panels: { stats: true, tokens: true, search: true, music: true, status: false, log: false },
  })
})

test('the panels are numbered 06 to 11 in the draft order', () => {
  expect(PANELS.map((p) => `${p.ix} ${p.label}`)).toEqual([
    '06 Stats',
    '07 Tokens',
    '08 Search',
    '09 Now playing',
    '10 Status',
    '11 Log',
  ])
})

test('lookFrom reads every key', () => {
  const look = lookFrom({
    colorway: 'arasaka',
    wordmark: 'led',
    timer_shown: false,
    scanlines: false,
    glow: false,
    panels: { stats: false, tokens: false, search: false, music: false, status: true, log: true },
  })
  expect(look).toEqual({
    theme: 'arasaka',
    wordmark: 'led',
    timerShown: false,
    scanlines: false,
    glow: false,
    panels: { stats: false, tokens: false, search: false, music: false, status: true, log: true },
  })
})

test('lookFrom fills a partial panels setting', () => {
  expect(lookFrom({ panels: { log: true, stats: 'yes' } }).panels).toEqual({
    stats: true,
    tokens: true,
    search: true,
    music: true,
    status: false,
    log: true,
  })
  expect(lookFrom({ panels: 'all' }).panels).toEqual(DEFAULT_LOOK.panels)
})

test('lookFrom ignores garbage', () => {
  expect(lookFrom({ wordmark: 'neon', glow: 1, timer_shown: 'no', colorway: 'scarlet' })).toEqual({
    ...DEFAULT_LOOK,
    theme: 'arasaka',
  })
})

test('every look field has its own settings key', () => {
  expect(LOOK_KEYS).toEqual({
    theme: 'colorway',
    wordmark: 'wordmark',
    timerShown: 'timer_shown',
    scanlines: 'scanlines',
    glow: 'glow',
    panels: 'panels',
  })
})

test('anyPanel is false only when every panel is off', () => {
  expect(anyPanel(allPanels(false))).toBe(false)
  expect(anyPanel({ ...allPanels(false), log: true })).toBe(true)
})

test('allPanels sets every panel', () => {
  expect(Object.values(allPanels(true))).toEqual([true, true, true, true, true, true])
})

test('rootClass adds fx-glow only when glow is on', () => {
  expect(rootClass(DEFAULT_LOOK)).toBe('th-mono fx-glow')
  expect(rootClass({ ...DEFAULT_LOOK, theme: 'ice', glow: false })).toBe('th-ice')
})

test('wordmark flips between ascii and led', () => {
  expect(nextWordmark('ascii')).toBe('led')
  expect(nextWordmark('led')).toBe('ascii')
})

import { expect, test } from 'vitest'
import {
  allPanels,
  anyPanel,
  DEFAULT_LOOK,
  LOGO,
  LOOK_KEYS,
  lookFrom,
  zoomStep,
  nextWordmark,
  PANELS,
  rootClass,
  wordmarkText,
} from './control'

test('defaults match the draft', () => {
  expect(DEFAULT_LOOK).toEqual({
    theme: 'mono',
    wordmark: 'full',
    timerShown: true,
    scanlines: true,
    glow: true,
    zoom: 100,
    panels: { stats: true, tokens: true, music: true, status: false, log: false },
  })
})

test('the panels are numbered 06 to 10; Search moved to the footer (P10)', () => {
  expect(PANELS.map((p) => `${p.ix} ${p.label}`)).toEqual([
    '06 Stats',
    '07 Tokens',
    '08 Now playing',
    '09 Status',
    '10 Log',
  ])
})

test('lookFrom reads every key', () => {
  const look = lookFrom({
    colorway: 'arasaka',
    wordmark: 'w',
    timer_shown: false,
    scanlines: false,
    glow: false,
    app_zoom: 120,
    panels: { stats: false, tokens: false, search: true, music: false, status: true, log: true },
  })
  expect(look).toEqual({
    theme: 'arasaka',
    wordmark: 'w',
    timerShown: false,
    scanlines: false,
    glow: false,
    zoom: 120,
    panels: { stats: false, tokens: false, music: false, status: true, log: true },
  })
})

test('lookFrom fills a partial panels setting', () => {
  expect(lookFrom({ panels: { log: true, stats: 'yes' } }).panels).toEqual({
    stats: true,
    tokens: true,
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
    zoom: 'app_zoom',
    panels: 'panels',
  })
})

test('anyPanel is false only when every panel is off', () => {
  expect(anyPanel(allPanels(false))).toBe(false)
  expect(anyPanel({ ...allPanels(false), log: true })).toBe(true)
})

test('allPanels sets every panel', () => {
  expect(Object.values(allPanels(true))).toEqual([true, true, true, true, true])
})

test('rootClass adds fx-glow only when glow is on', () => {
  expect(rootClass(DEFAULT_LOOK)).toBe('th-mono fx-glow')
  expect(rootClass({ ...DEFAULT_LOOK, theme: 'ice', glow: false })).toBe('th-ice')
})

test('a click hides the wordmark to its W and shows it again (O11); no LED look', () => {
  expect(nextWordmark('full')).toBe('w')
  expect(nextWordmark('w')).toBe('full')
  // The old saved looks (ascii, led) read as the full wordmark.
  expect(lookFrom({ wordmark: 'led' }).wordmark).toBe('full')
  expect(lookFrom({ wordmark: 'ascii' }).wordmark).toBe('full')
})

test('hidden, the wordmark is only its W: the first 6 columns of the logo', () => {
  expect(wordmarkText('full')).toBe(LOGO)
  const w = wordmarkText('w').split('\n')
  expect(w).toEqual(LOGO.split('\n').map((line) => line.slice(0, 6).trimEnd()))
  expect(w[0]).toBe('█   █')
})

test('zoom reads clamped to a step, and 100 when missing or not a number', () => {
  expect(lookFrom({}).zoom).toBe(100)
  expect(lookFrom({ app_zoom: 55 }).zoom).toBe(70)
  expect(lookFrom({ app_zoom: 135 }).zoom).toBe(130)
  expect(lookFrom({ app_zoom: 84 }).zoom).toBe(80)
  expect(lookFrom({ app_zoom: 'x' }).zoom).toBe(100)
})

test('zoomStep stays within 70 to 130', () => {
  expect(zoomStep(130, 1)).toBe(130)
  expect(zoomStep(70, -1)).toBe(70)
  expect(zoomStep(100, 1)).toBe(110)
  expect(zoomStep(100, -1)).toBe(90)
})

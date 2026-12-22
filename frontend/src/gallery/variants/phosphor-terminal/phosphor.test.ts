import { describe, expect, it } from 'vitest'
import { initialState, reduce, viewOf } from '../../demo'
import { buildCity, PX_PER_GB } from './city'
import { command } from './commands'
import { drawPrism, rect, type Camera } from './iso'
import { duration, readings, rising } from './levels'
import { THEMES } from './settings'
import { source, splitLinks } from './text'
import css from './theme.css?raw'

const s0 = initialState('map')
const v = viewOf(s0)
const cam: Camera = { theta: 0.6, scale: 20, tilt: 0.5, cx: 0, cy: 0 }

describe('city', () => {
  it('builds one building per window, as tall as its memory, and one block per open to do', () => {
    const city = buildCity(v.workspaces)
    expect(city.map((d) => d.buildings.filter((b) => b.kind === 'window').length)).toEqual(v.workspaces.map((w) => w.windows.length))
    const tall = Math.max(...city[0].buildings[0].solids.map((p) => p.z1))
    expect(tall).toBeCloseTo(v.workspaces[0].windows[0].memGb * PX_PER_GB)
    expect(city.flatMap((d) => d.buildings).filter((b) => b.kind === 'todo')).toHaveLength(v.doneCount.total - v.doneCount.done)
    expect(buildCity(v.workspaces, false).flatMap((d) => d.buildings).some((b) => b.kind === 'todo')).toBe(false)
  })
  it('shows two sides and the top of a box from every quarter turn', () => {
    for (let q = 0; q < 4; q++) expect(drawPrism({ ...cam, theta: 0.6 + (q * Math.PI) / 2 }, { base: rect(0, 0, 2, 2), z0: 0, z1: 40 }).faces).toHaveLength(3)
  })
})

describe('commands', () => {
  it('sleeps and wakes windows and workspaces by name', () => {
    expect(command('sleep glimpse', v).effects).toEqual([{ do: 'select', index: 0 }, { do: 'flip', ws: 'research', index: 0 }])
    expect(command('wake glimpse', v)).toEqual({ effects: [], say: 'glimpse is already live.' })
    expect(command('sleep academic', v).effects).toEqual([{ do: 'select', index: 1 }, { do: 'park' }])
    expect(command('sleep all', v).effects).toEqual([{ do: 'select', index: 0 }, { do: 'park' }])
    expect(command('wake Prep', v).effects.at(-1)).toEqual({ do: 'openAll' })
  })
  it('finishes, starts and adds to dos', () => {
    expect(command('done jane', v).effects).toEqual([{ do: 'toggleTodo', id: 't2' }])
    expect(command('done course', v).say).toBe('Course Schedule, redo is already done.')
    expect(command('start umap', v).effects).toEqual([{ do: 'startTodo', id: 't1' }])
    expect(command('add Read paper fri 30m', v).effects).toEqual([{ do: 'add', text: 'Read paper fri 30m' }])
  })
  it('starts and stops the timers', () => {
    expect(command('start', v).effects).toEqual([{ do: 'focus' }])
    expect(command('stop', v).effects).toEqual([])
    expect(command('stop', viewOf(reduce(s0, { type: 'focus' }))).effects).toEqual([{ do: 'focus' }])
    expect(command('stop', viewOf(reduce(s0, { type: 'practiceStart' }))).effects).toEqual([{ do: 'practice', on: false }])
  })
  it('opens pages, notes and themes, and says what it could not match', () => {
    expect(command('open notes', v).effects).toEqual([{ do: 'go', screen: 'notes' }])
    expect(command('note oa', v).effects[0]).toEqual({ do: 'note', id: 'oa-prep' })
    expect(command('open glimpse log', v).effects[0]).toEqual({ do: 'note', id: 'glimpse-log' })
    expect(command('theme phosphor', v).effects).toEqual([{ do: 'theme', id: 'phosphor' }])
    expect(command('theme mono red', v).effects).toEqual([{ do: 'theme', id: 'mono-red' }])
    expect(command('theme mono', v).error).toBe(true)
    for (const x of THEMES) expect(command(`theme ${x.label}`, v).effects).toEqual([{ do: 'theme', id: x.id }])
    expect(command('theme', v)).toEqual({ effects: [], say: 'Themes: Amber, Phosphor, Orbital, Mono red, Mono blue, Ice.' })
    expect(command('fly', v).error).toBe(true)
    expect(command('start review', v).say).toMatch(/match/)
  })
})

describe('readings', () => {
  it('levels follow the numbers', () => {
    expect([rising(1, 5, 8), rising(5, 5, 8), rising(8, 5, 8)]).toEqual(['ok', 'warn', 'bad'])
    expect(readings(v, 50).tokens).toMatchObject({ value: '3.1K of 50K', level: 'ok' })
    expect(readings(v, 3).tokens.level).toBe('bad')
    expect(duration(100)).toBe('1 h 40 min')
  })
})

describe('notes', () => {
  it('writes markdown lines and finds links', () => {
    expect(source(v.note).slice(0, 5)).toEqual(['# Week 50', '', expect.any(String), '', '## Goals'])
    expect(splitLinks('See [[A]] now').map((x) => x.link)).toEqual([false, true, false])
  })
})

/** A scheme's variables, from every block that names it before the per-scheme rules start. */
function vars(id: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [, sel, body] of css.split('/* ---- Orbital */')[0].matchAll(/([^{}]+)\{([^}]*)\}/g))
    if (sel.includes(`'${id}'`)) for (const [, k, x] of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[k] = x
  return out
}
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)

describe('schemes', () => {
  it.each(THEMES.map((t) => t.id))('%s keeps every text color at 4.5:1', (id) => {
    const c = vars(id)
    for (const role of ['ink', 'text', 'head', 'hi', 'ok', 'warn', 'bad']) for (const on of ['bg', 'panel']) expect(contrast(c[role], c[on]), `${role} on ${on}`).toBeGreaterThanOrEqual(4.5)
    expect(contrast(c.bg, c.fill)).toBeGreaterThanOrEqual(4.5)
  })
})

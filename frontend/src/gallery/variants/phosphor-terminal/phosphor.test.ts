import { describe, expect, it } from 'vitest'
import { SCREENS, initialState, mails, viewOf } from '../../demo'
import { buildWorkspaces, editTodos } from '../../kit/hub'
import { buildCity, kindOf, PLOT_COUNT, PX_PER_GB } from './city'
import { signFor, signText } from './neon'
import { CARS, cars, lamps, LOOP, onLoop, train } from './cityDetail'
import { ROWS, command, type Ctx } from './commands'
import { drawPrism, rect, type Camera } from './iso'
import { dueToday, duration, readings, rising, type Facts } from './levels'
import { THEMES } from './settings'
import { modelName, wiringHeight, wiringRows } from './wiring'
import css from './theme.css?raw'

const s0 = initialState('map')
const v = viewOf(s0)
const cam: Camera = { theta: 0.6, scale: 20, tilt: 0.5, cx: 0, cy: 0 }
const FRESH = { win: {}, todo: {}, todoGone: {} }
const workspaces = buildWorkspaces(v, FRESH)
const pages = v.notes.map((n) => ({ ...n, path: `${n.id}.md`, md: '', rev: 0, loaded: true, state: 'saved' as const }))
const ctx: Ctx = { workspaces, ws: workspaces[0], todos: editTodos(v, FRESH), pages, focus: { running: false, left: '25:00' }, practice: false }
const facts: Facts = { v, workspaces, todos: ctx.todos, mail: mails(s0), events: v.week.events }

describe('the city in detail', () => {
  it('parks one car per saved tab, up to what the curb holds', () => {
    for (let plot = 0; plot < PLOT_COUNT; plot++) {
      for (const n of [0, 1, 6, 40]) expect(cars({ tabs: Array(n).fill({}) } as never, plot)).toHaveLength(Math.min(n, CARS))
      expect(lamps(plot).length).toBeGreaterThan(3)
    }
  })
  it('sends the train once around Today, 8 AM to 10 PM, and never past the end', () => {
    const nose = (day: number) => train(day)[0].at
    expect(nose(-1)).toEqual(nose(0))
    expect(nose(2)).toEqual(nose(1))
    expect(new Set([0, 0.25, 0.5, 0.75, 1].map((x) => nose(x).join())).size).toBe(5)
    for (let s = 0; s < LOOP; s += 0.5) expect(Math.max(...onLoop(s).at.map(Math.abs))).toBeCloseTo(3.5)
  })
  it('names each building on a neon sign, in letters that read left to right from every side', () => {
    expect(['Google Chrome', 'VS Code', 'Visual Studio Code', 'Code', 'Microsoft Word', 'zoom.us', 'Notability'].map(signText)).toEqual(['CHROME', 'CODE', 'CODE', 'CODE', 'WORD', 'ZOOM', 'NOTABILITY'])
    const city = buildCity(workspaces)
    for (let turn = 0; turn < 4; turn++) {
      const cam = { theta: 0.65 + (turn * Math.PI) / 2, scale: 25, tilt: 0.5, cx: 0, cy: 0 }
      for (const d of city) {
        const tones = d.buildings.filter((b) => b.kind === 'window').map((b) => {
          const sign = signFor(cam, b, workspaces[d.index].windows[b.index].app)
          for (const l of sign?.letters ?? []) expect(Number(l.m.slice(7).split(' ')[0])).toBeGreaterThan(0)
          return sign?.tone
        })
        tones.forEach((t, k) => k && t !== undefined && expect(t).not.toBe(tones[k - 1]))
        expect(d.buildings.filter((b) => b.kind === 'todo').map((b) => signFor(cam, b, 'Chrome'))).not.toContainEqual(expect.anything())
      }
    }
  })
  it("gives the app's own names the right building", () => {
    expect(['Google Chrome', 'Code', 'Notes', 'Slack', 'Terminal', 'Chrome', 'VS Code'].map(kindOf)).toEqual(['browser', 'code', 'notes', 'chat', 'other', 'browser', 'code'])
  })
})

describe('city', () => {
  it('builds one building per window, as tall as its memory, and one block per open to do', () => {
    const city = buildCity(workspaces)
    expect(city.map((d) => d.buildings.filter((b) => b.kind === 'window').length)).toEqual(workspaces.map((w) => w.windows.length))
    const tall = Math.max(...city[0].buildings[0].solids.map((p) => p.z1))
    expect(tall).toBeCloseTo(workspaces[0].windows[0].memGb * PX_PER_GB)
    expect(city.flatMap((d) => d.buildings).filter((b) => b.kind === 'todo')).toHaveLength(v.doneCount.total - v.doneCount.done)
    expect(buildCity(workspaces, false).flatMap((d) => d.buildings).some((b) => b.kind === 'todo')).toBe(false)
  })
  it('leaves a closed window as its footprint, dark, and moves a filed one to its new district', () => {
    const key = workspaces[0].windows[0].key
    const shut = buildCity(buildWorkspaces(v, { ...FRESH, win: { [key]: { closed: true } } }))[0].buildings[0]
    expect(shut).toMatchObject({ live: false, closed: true })
    expect(Math.max(...shut.solids.map((p) => p.z1))).toBeLessThan(5)
    const filed = buildCity(buildWorkspaces(v, { ...FRESH, win: { [key]: { ws: 'prep' } } }))
    expect(filed.map((d) => d.buildings.filter((b) => b.kind === 'window').length)).toEqual([3, 3, 3, 3, 3])
  })
  it('shows two sides and the top of a box from every quarter turn', () => {
    for (let q = 0; q < 4; q++) expect(drawPrism({ ...cam, theta: 0.6 + (q * Math.PI) / 2 }, { base: rect(0, 0, 2, 2), z0: 0, z1: 40 }).faces).toHaveLength(3)
  })
})

describe('commands', () => {
  it('explains every part of every command, and opens on one of them', () => {
    for (const r of ROWS) {
      for (const part of r.use.match(/[<[][^>\]]+[>\]]/g) ?? []) expect(r.params.some(([p]) => p === part), `${r.use} ${part}`).toBe(true)
      if (r.example) expect(command(r.example, ctx).say, r.example).not.toMatch(/^No command/)
    }
    expect(command('help', ctx)).toMatchObject({ effects: [{ do: 'help', of: '' }] })
    expect(command('help add', ctx)).toMatchObject({ effects: [{ do: 'help', of: 'add' }] })
    expect(command('help nonsense', ctx).say).toContain('This is all of them')
    expect(command('hide glimpse', ctx)).toEqual(command('sleep glimpse', ctx))
  })

  it('sleeps, wakes and opens windows and workspaces by name', () => {
    expect(command('sleep glimpse', ctx).effects).toEqual([{ do: 'select', id: 'research' }, { do: 'flip', key: 'research:0' }])
    expect(command('wake glimpse', ctx)).toEqual({ effects: [], say: 'glimpse is already open.' })
    expect(command('sleep academic', ctx).effects).toEqual([{ do: 'select', id: 'academic' }, { do: 'park' }])
    expect(command('sleep all', ctx).effects).toEqual([{ do: 'select', id: 'research' }, { do: 'park' }])
    expect(command('wake Prep', ctx).effects.at(-1)).toEqual({ do: 'openAll' })
    expect(command('open library', ctx).effects.at(-1)).toEqual({ do: 'open', key: 'research:3' })
    expect(command('open realtorch', ctx).effects[0]).toEqual({ do: 'select', id: 'realtorch' })
    expect(command('sleep slack realtorch', ctx).effects.at(-1)).toEqual({ do: 'flip', key: 'realtorch:0' })
    expect(command('open academic', ctx).effects.at(-1)).toEqual({ do: 'go', screen: 'workspaces' })
  })
  it('finishes, starts and adds to dos', () => {
    expect(command('done jane', ctx).effects).toEqual([{ do: 'toggleTodo', id: 't2' }])
    expect(command('done course', ctx).say).toBe('Course Schedule, redo is already done.')
    expect(command('start umap', ctx).effects).toEqual([{ do: 'startTodo', id: 't1' }])
    expect(command('add Read paper fri 30m', ctx).effects).toEqual([{ do: 'add', text: 'Read paper fri 30m' }])
  })
  it('starts, pauses and stops the timers', () => {
    const on = { ...ctx, focus: { running: true, left: '12:00' } }
    expect(command('start', ctx).effects).toEqual([{ do: 'focus', to: 'start' }])
    expect(command('stop', ctx).effects).toEqual([])
    expect(command('pause', on).effects).toEqual([{ do: 'focus', to: 'pause' }])
    expect(command('stop', on).effects).toEqual([{ do: 'focus', to: 'reset' }])
    expect(command('stop', { ...ctx, practice: true }).effects).toEqual([{ do: 'practice', on: false }])
  })
  it('reaches every page by name', () => {
    for (const p of SCREENS) for (const line of [p.id, `open ${p.id}`, p.label]) expect(command(line, ctx).effects).toEqual([{ do: 'go', screen: p.id }])
  })
  it('opens notes and every theme, and says what it could not match', () => {
    expect(command('note oa', ctx).effects[0]).toEqual({ do: 'note', id: 'oa-prep' })
    expect(command('open glimpse log', ctx).effects[0]).toEqual({ do: 'note', id: 'glimpse-log' })
    expect(command('theme steel', ctx).error).toBe(true)
    expect(command('theme mono', ctx).effects).toEqual([{ do: 'theme', id: 'mono-blue' }])
    for (const x of THEMES) for (const n of [x.label, x.id]) expect(command(`theme ${n}`, ctx).effects).toEqual([{ do: 'theme', id: x.id }])
    expect(command('theme', ctx).say).toBe('Themes: Orbital, Night map, Mono blue, Ice, Sumi, Wangan, Ghostwire, Kabukicho, Taxi, Sodium, Harbor, Blackout, Daybreak.')
    expect(command('fly', ctx).error).toBe(true)
    expect(command('start review', ctx).say).toMatch(/match/)
  })
})

describe('readings', () => {
  it('levels follow the numbers', () => {
    expect([rising(1, 5, 8), rising(5, 5, 8), rising(8, 5, 8)]).toEqual(['ok', 'warn', 'bad'])
    expect(readings(facts, 50).tokens).toMatchObject({ value: '3.1K of 50K', level: 'ok' })
    expect(readings(facts, 3).tokens.level).toBe('bad')
    expect(readings(facts, 50).due.value).toBe('30 min')
    expect(dueToday([{ ...ctx.todos[0], when: 'Today', length: '', done: false }])).toEqual({ min: 30, guessed: true })
    expect(duration(100)).toBe('1 h 40 min')
  })
})

/** A scheme's variables, from every block that names it before the per-scheme rules start. */
function vars(id: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [, sel, body] of css.split('/* ---- rules only some schemes need */')[0].matchAll(/([^{}]+)\{([^}]*)\}/g))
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
    const of = (role: string) => c[role] ?? { key: c.head, num: c.head, mark: c.hi, sel: c.fill, selfg: c.bg, hot: c.bad, hotfg: c.bg }[role] ?? ''
    for (const role of ['ink', 'text', 'head', 'dim', 'hi', 'key', 'num', 'mark', 'ok', 'warn']) for (const on of ['bg', 'panel']) expect(contrast(of(role), c[on]), `${role} on ${on}`).toBeGreaterThanOrEqual(4.5)
    expect(contrast(of('selfg'), of('sel'))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(of('hotfg'), of('hot'))).toBeGreaterThanOrEqual(4.5)
  })
  it.each(['orbital', 'sumi', 'wangan', 'ghostwire'])('%s keeps each workspace name readable, each in its own hue', (id) => {
    const c = vars(id)
    const hues = [...css.matchAll(new RegExp(`data-theme='${id}'\\]\\) \\[data-ws='\\w+'\\] \\{\\s*--ws: (#\\w+)`, 'g'))].map((m) => m[1])
    expect(new Set(hues).size).toBe(5)
    for (const hue of hues) for (const on of ['bg', 'panel']) expect(contrast(hue, c[on]), `${hue} on ${on}`).toBeGreaterThanOrEqual(4.5)
  })
  it('sumi is paper: light controls, dark cores, and light that darkens', () => {
    expect(vars('sumi')).toMatchObject({ scheme: 'light', blend: 'multiply', core: '#121212' })
  })
  it('orbital takes the code editor values, workspace hues included', () => {
    expect(vars('orbital')).toMatchObject({ bg: '#05040a', panel: '#0a0713', ink: '#f0b32a', dim: '#a3852f', key: '#39d6c8', hi: '#47ffa9', bad: '#ff4747', sel: '#f0b32a', selfg: '#05040a', scan: '0.22' })
    const hue = Object.fromEntries([...css.matchAll(/data-theme='orbital'\]\) \[data-ws='(\w+)'\] \{\s*--ws: (#\w+)/g)].map((m) => [m[1], m[2]]))
    expect(hue).toEqual({ research: '#39d6c8', academic: '#7d93ff', internships: '#ff5fd2', realtorch: '#ff6a1f', prep: '#47ffa9' })
  })
})

describe('the jobs to models diagram', () => {
  const jobs = [
    { job: 'triage', models: ['claude:haiku', 'anthropic:claude-haiku-5-5'] },
    { job: 'story', models: ['chatgpt:default', 'gemini:default'] },
  ] as Parameters<typeof wiringHeight>[0]
  it('names the account only when two models would read the same', () => {
    const all = jobs.flatMap((j) => j.models)
    expect(all.map((m) => modelName(m, all))).toEqual(['haiku', 'claude-haiku-5-5', 'ChatGPT default', 'Gemini default'])
  })
  it('grows with its models, so their two lines of text never meet', () => {
    const more = [...jobs, { job: 'chat', models: ['claude:sonnet', 'ollama:x'] }] as typeof jobs
    expect(wiringHeight(more) - wiringHeight(jobs)).toBe(2 * 42)
  })
  it('never crosses two first-choice lines, and keeps the models apart', () => {
    const js = ['a', 'b', 'c', 'a', 'b', 'a'].map((m, i) => ({ job: `j${i}`, models: [m, 'z'] })) as typeof jobs
    const p = wiringRows(js, wiringHeight(js))
    const at = p.rows.map((j) => p.modelY(j.models[0]))
    expect(at).toEqual([...at].sort((x, y) => x - y))
    const ys = p.models.map(p.modelY)
    ys.slice(1).forEach((y, i) => expect(y - ys[i]).toBeGreaterThanOrEqual(42 - 1e-6))
    expect(Math.min(...ys)).toBeGreaterThan(0)
  })
})

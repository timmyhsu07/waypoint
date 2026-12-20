import { describe as group, expect, it } from 'vitest'
import * as demo from '../../demo'
import { NOTES, TODOS } from '../../sample'
import { Grid, MAP_W, describe, lineWidth, linkedTodos, mapLayout, page, trunc, type Ctx } from './doc'
import { parseCommand } from './terminal'
import { THEMES, TEXT_ROLES, contrast } from './themes'

function ctxOf(s: demo.DemoState, narrow = false): Ctx {
  const view = {
    todos: demo.todos(s), doneCount: demo.doneCount(s), workspaces: demo.workspaces(s), workspace: demo.workspaceView(s, s.wsIndex),
    mails: demo.mails(s), mail: demo.mail(s), week: demo.week(s), reviews: demo.reviews(s), note: demo.note(s), jobs: demo.jobs(s),
    nowPlaying: demo.nowPlaying(s), focus: demo.focusView(s), switcherRows: demo.switcherRows(s), switcherAdd: demo.switcherEmptyAdd(s),
  }
  return { view, state: s, narrow }
}

const text = (l: { s: { t: string }[] }) => l.s.map((g) => g.t).join('')

group('Grid', () => {
  it('draws boxes and merges runs of one class and action', () => {
    const g = new Grid(10, 3)
    g.box(0, 0, 5, 3, 'a')
    g.put(1, 1, 'hi', 'b', 'go:x')
    const [top, mid] = g.lines()
    expect(text(top)).toBe('┌───┐')
    expect(mid.s.map((x) => [x.t, x.c, x.a ?? ''])).toEqual([['│', 'a', ''], ['hi', 'b', 'go:x'], [' ', '', ''], ['│', 'a', '']])
  })

  it('trunc cuts at a word', () => {
    expect(trunc('time series baseline write-up', 27)).toBe('time series baseline…')
    expect(trunc('short', 10)).toBe('short')
  })
})

group('map.wp', () => {
  const s = demo.initialState('map')
  const map = page('map', ctxOf(s)).g1.lines
  const rows = map.map(text)

  it('fits the drawn width and keeps every box border on its column', () => {
    expect(Math.max(...map.map(lineWidth))).toBeLessThanOrEqual(MAP_W)
    const { pos, hub } = mapLayout()
    for (const [x, y] of Object.values(pos)) {
      for (let yy = y + 1; yy < y + 6; yy++) {
        expect(Array.from(rows[yy])[x]).toMatch(/[│╟╢]/)
        expect(Array.from(rows[yy])[x + 37]).toMatch(/[│╟╢]/)
      }
    }
    for (let yy = hub.y + 1; yy < hub.y + hub.h - 1; yy++) {
      expect(Array.from(rows[yy])[hub.x]).toMatch(/[║╟]/)
      expect(Array.from(rows[yy])[hub.x + hub.w - 1]).toMatch(/[║╢]/)
    }
  })

  it('shows the hub numbers and the boxes as in the draft', () => {
    const all = rows.join('\n')
    expect(all).toContain('6.0h free  · 2 urgent · 1/9 done')
    expect(all).toContain('◇ mock interview 7:00 pm')
    expect(all).toContain(' research ')
    expect(all).toContain('time series baseline…')
    expect(all).toContain('4 win · 1.9G')
  })

  it('makes each to do row one action and the names open workspaces', () => {
    const t1 = map.flatMap((l) => l.s).filter((g) => g.a === 'todo:t1')
    expect(t1.map((g) => g.t).join('')).toContain('umap ablation, 3 seeds')
    expect(map.flatMap((l) => l.s).some((g) => g.a === 'ws:4' && g.t === ' prep ')).toBe(true)
  })

  it('keeps the phone map within 40 columns', () => {
    const narrow = page('map', ctxOf(s, true)).g1.lines
    expect(Math.max(...narrow.map(lineWidth))).toBeLessThanOrEqual(40)
  })
})

group('other files', () => {
  it('stats.json fits beside the map at 1440 px', () => {
    const st = page('map', ctxOf(demo.initialState('map'))).g2!.lines
    expect(Math.max(...st.map(lineWidth))).toBeLessThanOrEqual(43)
    expect(st.map(text).join('\n')).toContain('"progress": "01:45 [')
  })

  it('every page builds, wide and narrow, with an action on each lens', () => {
    for (const sc of demo.SCREENS) {
      for (const narrow of [false, true]) {
        const p = page(sc.id, ctxOf(demo.initialState(sc.id), narrow))
        for (const l of [...p.g1.lines, ...(p.g2?.lines ?? [])]) {
          for (const g of l.s) if (g.c?.includes('lens')) expect(g.a, `${sc.id}: ${g.t}`).toBeTruthy()
        }
      }
    }
  })

  it('links week 50 to the to dos its checklist names', () => {
    const ids = linkedTodos(NOTES[0], TODOS).map((t) => t.id)
    expect(ids.sort()).toEqual(['t1', 't2', 't3', 't9'])
  })

  it('describes toggles for screen readers', () => {
    const s = demo.reduce(demo.initialState('map'), { type: 'toggleTodo', id: 't2' })
    expect(describe('todo:t2', ctxOf(s))).toEqual({ label: 'To do: Jane Street OA', pressed: true })
    expect(describe('ws:0', ctxOf(s)).label).toBe('Open Research workspace')
  })
})

group('terminal', () => {
  it('parses the commands', () => {
    expect(parseCommand('help')).toEqual({ kind: 'help' })
    expect(parseCommand(' today ')).toEqual({ kind: 'go', screen: 'today' })
    expect(parseCommand('inbox.mbox')).toEqual({ kind: 'go', screen: 'inbox' })
    expect(parseCommand('ws research')).toEqual({ kind: 'ws', index: 0 })
    expect(parseCommand('ws rt')).toMatchObject({ kind: 'error' })
    expect(parseCommand('ws real')).toEqual({ kind: 'ws', index: 3 })
    expect(parseCommand('cd prep/')).toEqual({ kind: 'ws', index: 4 })
    expect(parseCommand('focus')).toEqual({ kind: 'focus' })
    expect(parseCommand('clear')).toEqual({ kind: 'clear' })
    expect(parseCommand('add Read paper #research fri 30m')).toEqual({ kind: 'add', text: 'Read paper #research fri 30m' })
    expect(parseCommand('add')).toMatchObject({ kind: 'error' })
    expect(parseCommand('rm -rf')).toMatchObject({ kind: 'error', message: 'command not found: rm. type help' })
    expect(parseCommand('')).toEqual({ kind: 'empty' })
  })
})

group('themes', () => {
  it('every text role reaches 4.5:1 on the editor, the panels and hover', () => {
    for (const t of Object.values(THEMES)) {
      for (const bg of [t.bg, t.side, t.hover]) {
        for (const r of TEXT_ROLES) expect(contrast(t[r], bg), `${t.id} ${r} on ${bg}`).toBeGreaterThanOrEqual(4.5)
        for (const [id, c] of Object.entries(t.ws)) expect(contrast(c, bg), `${t.id} ${id}`).toBeGreaterThanOrEqual(4.5)
      }
      expect(contrast(t.rootFg, t.root)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.selFg, t.sel)).toBeGreaterThanOrEqual(4.5)
    }
  })
})

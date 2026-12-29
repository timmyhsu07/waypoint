import { describe as group, expect, it } from 'vitest'
import * as demo from '../../demo'
import { NOTES, NOTE_PATHS, SAMPLE_DATA, TODOS } from '../../sample'
import { parseHint } from './commands'
import { Grid, MAP_W, describe, lineOf, lineWidth, linkedTodos, mapLayout, page, peek, problems, trunc, uiFor, withoutTips, type Ctx, type Line } from './doc'
import type { Ui } from './lib'
import { hoursBar, intervalFor } from './pages'
import { THEMES, TEXT_ROLES, contrast } from './themes'

function ctxOf(s: demo.DemoState, narrow = false, ui: Partial<Ui> = {}): Ctx {
  return { view: demo.viewOf(s), state: s, narrow, ui: uiFor(s, ui) }
}
const run = (s: demo.DemoState, ...as: demo.DemoAction[]) => as.reduce(demo.reduce, s)
const text = (l: { s: { t: string }[] }) => l.s.map((g) => g.t).join('')
const all = (lines: Line[]) => lines.map(text).join('\n')
const segs = (lines: Line[]) => lines.flatMap((l) => l.s)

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

  const bordersHold = (lines: Line[], folds: demo.WorkspaceView['id'][]) => {
    const r = lines.map(text)
    const { pos, hub, h } = mapLayout(SAMPLE_DATA.workspaces.map((w) => w.id), folds, {}, Object.fromEntries(SAMPLE_DATA.workspaces.map((w) => [w.id, w.windows.length])))
    for (const [id, [x, y]] of Object.entries(pos) as [demo.WorkspaceView['id'], [number, number]][]) {
      for (let yy = y + 1; yy < y + h(id) - 1; yy++) {
        expect(Array.from(r[yy])[x], `${id} left ${yy}`).toMatch(/[│╟╢]/)
        expect(Array.from(r[yy])[x + 37], `${id} right ${yy}`).toMatch(/[│╟╢]/)
      }
    }
    for (let yy = hub.y + 1; yy < hub.y + hub.h - 1; yy++) {
      expect(Array.from(r[yy])[hub.x]).toMatch(/[║╟]/)
      expect(Array.from(r[yy])[hub.x + hub.w - 1]).toMatch(/[║╢]/)
    }
  }

  it('fits the drawn width and keeps every box border on its column', () => {
    expect(Math.max(...map.map(lineWidth))).toBeLessThanOrEqual(MAP_W)
    bordersHold(map, [])
  })

  it('shows the hub numbers and the boxes as in the draft', () => {
    const t = rows.join('\n')
    expect(t).toContain('6.0h free · 2 urgent · 1/9 done')
    expect(t).toContain('◇ mock interview 7:00 pm')
    expect(t).toContain(' research ')
    expect(t).toContain('time series baseline…')
    expect(t).toContain('4 win · 0 closed · 2 to do')
    expect(t).toContain('8 to do · 1 event · 3 unread')
    expect(t).toContain('◐ mixed')
    expect(t).toContain('▸ windows')
  })

  it('unfolds a box into its window rows, which flip, and pushes the rows below down', () => {
    const open = page('map', ctxOf(s, false, { folds: ['research', 'internships'] })).g1.lines
    bordersHold(open, ['research', 'internships'])
    expect(all(open)).toContain('○ zotero')
    expect(segs(open).some((g) => g.a === 'win:research:3')).toBe(true)
    expect(open.length).toBe(map.length + 4 + 3)
    expect(Math.max(...open.map(lineWidth))).toBeLessThanOrEqual(MAP_W)
  })

  it('makes each to do row one action and the names open workspaces', () => {
    const t1 = segs(map).filter((g) => g.a === 'todo:t1')
    expect(t1.map((g) => g.t).join('')).toContain('umap ablation, 3 seeds')
    expect(segs(map).some((g) => g.a === 'box:prep' && g.t === ' prep ')).toBe(true)
  })

  it('keeps the phone map within 40 columns, folded or not', () => {
    for (const folds of [[], ['research', 'prep']] as demo.WorkspaceView['id'][][]) {
      const narrow = page('map', ctxOf(s, true, { folds })).g1.lines
      expect(Math.max(...narrow.map(lineWidth))).toBeLessThanOrEqual(40)
    }
  })
})

group('stats.json', () => {
  it('fits beside the map at 1440 px with every panel on', () => {
    const st = page('map', ctxOf(demo.initialState('map'), false, { panels: { stats: true, tokens: true, playing: true, status: true, log: true } })).g2!.lines
    expect(Math.max(...st.map(lineWidth))).toBeLessThanOrEqual(43)
    const t = all(st)
    expect(t).toContain('"progress": "01:45 [')
    expect(t).toContain('"model"     : ✗ ollama not running')
    expect(t).toContain('"log": [')
  })

  it('drops a panel and keeps the JSON commas right', () => {
    const st = all(page('map', ctxOf(demo.initialState('map'), false, { panels: { stats: true, tokens: false, playing: true, status: false, log: false } })).g2!.lines)
    expect(st).not.toContain('"tokens"')
    expect(st).not.toContain('"status"')
    expect(st).toMatch(/"nowPlaying"[\s\S]*\n {2}\}\n\}$/)
  })
})

group('every page', () => {
  it('builds wide and narrow, with an action on each lens', () => {
    for (const sc of demo.SCREENS) {
      for (const narrow of [false, true]) {
        for (const ui of [{}, { noteMode: 'preview' as const, closing: true }]) {
          const p = page(sc.id, ctxOf(demo.initialState(sc.id), narrow, ui))
          for (const l of [...p.g1.lines, ...(p.g2?.lines ?? [])]) {
            for (const g of l.s) if (g.c?.split(' ').includes('lens')) expect(g.a, `${sc.id}: ${g.t}`).toBeTruthy()
          }
        }
      }
    }
  })

  it('today.md: timers, the grammar hint, deadlines, and the day with now', () => {
    const s = run(demo.initialState('today'), { type: 'startTodo', id: 't2' }, { type: 'toggleTodo', id: 't5' })
    const p = page('today', ctxOf(s))
    const t = all(p.g1.lines)
    expect(t).toContain('⏱ 25:00')
    expect(t).toContain('▸ timer')
    expect(t).toContain('! high or ~ low')
    expect(t).toContain('## deadlines')
    expect(p.g1.lines.find((l) => l.id === 'todo:t5')?.mark).toBe('mod')
    expect(all(p.g2!.lines)).toContain('◀ now 5:20 pm')
  })

  it('research.ws: state word, tabs with modes, links, close note', () => {
    let s = run(demo.initialState('workspaces'), { type: 'tabMode', ws: 'research', index: 1, mode: 'close' }, { type: 'closeWorkspace', note: 'stopped at UMAP sweep' })
    let t = all(page('workspaces', ctxOf(s)).g1.lines)
    expect(t).toContain('state: ○ hidden')
    expect(t).toContain('[close tab]  sleep   keep open')
    expect(t).toContain('"umap docs"')
    expect(t).toContain('left_off: "stopped at UMAP sweep"')
    s = run(s, { type: 'selectWorkspace', index: 2 }, { type: 'suggestion', index: 0, verdict: 'added' })
    t = all(page('workspaces', ctxOf(s)).g1.lines)
    expect(t).toContain('✓ added to the sheet')
    expect(t).toContain('▸ sync.yml')
    expect(t).toContain('jump trading')
  })

  it('inbox: tabs with counts, flags, original', () => {
    let s = demo.initialState('inbox')
    let p = page('inbox', ctxOf(s))
    expect(all(p.g1.lines)).toContain('[all 5]  needs reply / priority 2')
    expect(all(p.g2!.lines)).toContain('X-Waypoint-Priority: yes')
    s = run(s, { type: 'togglePriority', id: 'm1' }, { type: 'original' })
    p = page('inbox', ctxOf(s))
    const t = all(p.g2!.lines)
    expect(t).toContain('To: Tim Hsu')
    expect(t).toContain('Date: Sun 13 Dec, 4:12 PM')
    expect(p.g2!.crumbs.map((c) => c.t)).toEqual(['waypoint', 'inbox.mbox', 'm1.eml', 'original'])
  })

  it('week.ics marks today and the now line', () => {
    const t = all(page('calendar', ctxOf(demo.initialState('calendar'))).g1.lines)
    expect(t).toContain('mon 14 · today')
    expect(t).toContain('━━ now 5:20 pm')
  })

  it('prep.test.py: hours against 12 to 15, timer, sync, added problems', () => {
    const s = run(demo.initialState('prep'), { type: 'addProblem', text: 'https://leetcode.com/problems/two-sum/' })
    const p = page('prep', ctxOf(s))
    const t = all(p.g1.lines)
    expect(t).toContain('goal 12 to 15 h')
    expect(t).toContain('▸ start practice timer')
    expect(t).toContain('▸ sync.yml')
    expect(t).toContain('def test_two_sum():')
    expect(p.g1.lines.find((l) => l.id === 'review:Two Sum')?.mark).toBe('add')
    expect(all(p.g2!.lines)).toContain('two sum')
    expect(hoursBar(6.5, 12, 15)).toBe('██████▌·····░░░')
    expect([1, 2, 3, 6, 9].map(intervalFor)).toEqual([1, 3, 7, 60, 60])
  })

  it('notes: the path, backlinks, this week, links for a workspace page', () => {
    let s = demo.initialState('notes')
    let p = page('notes', ctxOf(s))
    expect(p.g1.crumbs.map((c) => c.t)).toEqual(['waypoint', 'notes', 'week', '2026-w51.md'])
    expect(p.g1.source).toBe(true)
    const side = all(p.g2!.lines)
    expect(all(p.g1.lines)).toContain('3 pages link here')
    expect(side).toContain('this week: 7 open, 1 done')
    s = run(s, { type: 'selectNote', id: 'glimpse-log' })
    p = page('notes', ctxOf(s, false, { noteMode: 'preview' }))
    expect(all(p.g2!.lines)).toContain('// research links')
    expect(all(p.g1.lines)).toContain('☐ Run the ablation with 3 seeds')
  })

  it('models.toml: five accounts with tests, jobs in order, cap, cooldowns', () => {
    const s = run(demo.initialState('models'), { type: 'testAccount', name: 'Ollama' }, { type: 'testAccount', name: 'Gemini' }, { type: 'cycleModel', job: 'Story check' })
    const p = page('models', ctxOf(s))
    const t = all(p.g1.lines)
    expect(segs(p.g1.lines).filter((g) => g.a?.startsWith('test:')).length).toBe(5)
    expect(t).toContain('5:20 pm: ollama: not running')
    // The button that calls a model stands only where the sign-in was found.
    expect(segs(p.g1.lines).filter((g) => g.a?.startsWith('testcall:')).map((g) => g.a)).toEqual(['testcall:Gemini'])
    expect(t).toContain('story_check   = ["gemini" ▾, "haiku 5.5"]')
    expect(p.g1.lines.find((l) => text(l).startsWith('story_check'))?.mark).toBe('mod')
    expect(t).toContain('claude_pro    = { via = "claude -p",        status = "connected" }')
    expect(t).toContain('chatgpt = { until = "6:05 pm", why = "rate limited at 5:05 pm" }')
  })
})

group('problems, peeks and names', () => {
  it('lists urgent to dos, replies, late reviews, cooldowns, status and suggestions, with lines', () => {
    const ps = problems(ctxOf(demo.initialState('map')))
    expect(ps.map((p) => p.sev)).toEqual(['error', 'error', 'warning', 'warning', 'warning', 'warning', 'info', 'info'])
    const today = page('today', ctxOf(demo.initialState('today'))).g1.lines
    expect(ps[0].line).toBe(lineOf(today, ps[0].id))
    expect(ps[0].line).toBeGreaterThan(5)
    const after = problems(ctxOf(run(demo.initialState('map'), { type: 'toggleTodo', id: 't2' }, { type: 'review', problem: 'Coin Change' })))
    expect(after.filter((p) => p.sev === 'error').length).toBe(1)
    expect(after.some((p) => p.msg.includes('coin change'))).toBe(false)
  })

  it('peeks at a linked note and at the review schedule', () => {
    const c = ctxOf(demo.initialState('notes'))
    expect(peek('note:glimpse-log', c)?.title).toBe('workspaces/research/glimpse-log.md')
    expect(peek('step:3', c)?.lines[0].s.map((g) => g.t).join('')).toBe('1 · 3 · [7] · 14 · 30 · 60')
  })

  it('links week 51 to the to dos its checklist names', () => {
    const ids = linkedTodos(NOTES[0], TODOS, NOTE_PATHS).map((t) => t.id)
    expect(ids.sort()).toEqual(['t1', 't2', 't3', 't9'])
  })

  it('describes toggles for screen readers', () => {
    const s = run(demo.initialState('map'), { type: 'toggleTodo', id: 't2' })
    expect(describe('todo:t2', ctxOf(s))).toEqual({ label: 'To do: Jane Street OA', pressed: true })
    expect(describe('ws:0', ctxOf(s)).label).toBe('Open Research workspace')
    expect(describe('fold:research', ctxOf(s, false, { folds: ['research'] })).expanded).toBe(true)
    expect(describe('tab:research:0:live', ctxOf(s))).toEqual({ label: 'UMAP paper: Keep open when I close this workspace', pressed: true })
  })

  it('shows what the add field will make of a line', () => {
    expect(parseHint('read paper #research fri 90m !', SAMPLE_DATA)).toEqual({ ok: true, t: '→ "read paper" · research · fri · 1.5h · high' })
    expect(parseHint('#research', SAMPLE_DATA).ok).toBe(false)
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

group('requirements coverage in the files', () => {
  it('files a window into another box and lists it there', () => {
    const s = demo.initialState('map')
    const ui = uiFor(s)
    ui.x = { ...ui.x, movedWin: { 'research:0': 'prep' }, closedWin: { 'prep:0': true } }
    const t = all(page('map', { view: demo.viewOf(s), state: s, narrow: false, ui: { ...ui, folds: ['prep'] } }).g1.lines)
    expect(t).toContain('3 win · 1 closed')
    expect(t).toContain('closed s')
  })

  it('draws the month, the mini month and the six notes tabs', () => {
    const s = run(demo.initialState('calendar'), { type: 'calView', view: 'month' })
    const p = page('calendar', ctxOf(s))
    expect(all(p.g1.lines)).toContain('december 2026')
    expect(segs(p.g1.lines).some((g) => g.a === 'cdate:15')).toBe(true)
    expect(segs(p.g2!.lines).some((g) => g.a === 'mday:14')).toBe(true)
    const n = run(demo.initialState('notes'), { type: 'notesTab', tab: 'outline' })
    expect(segs(page('notes', ctxOf(n)).g2!.lines).filter((g) => g.a?.startsWith('ntab:')).length).toBe(6)
  })

  it('never offers a reply or a draft', () => {
    const t = all(page('inbox', ctxOf(demo.initialState('inbox'))).g2!.lines)
    expect(t).not.toMatch(/save draft|reply:/)
    expect(page('inbox', ctxOf(demo.initialState('inbox'))).g2!.lines.some((l) => l.slot)).toBe(false)
    expect(t).toContain('Attachments')
  })
})

group('real data (0.12)', () => {
  const base = demo.initialState('today')
  const at = (s: demo.DemoState, patch: Partial<demo.DemoState['data']>, over: Partial<demo.DemoState> = {}) => ({ ...s, ...over, data: { ...s.data, ...patch } })
  const live = (s: demo.DemoState, more: Partial<Ctx> = {}): Ctx => ({ ...ctxOf(s), live: true, more: true, ...more })
  const wed = at(base, { now: base.data.now + 2 * 864e5 })
  const shown = (screen: demo.Screen, c: Ctx) => {
    const p = page(screen, c)
    return all([...p.g1.lines, ...(p.g2?.lines ?? [])])
  }
  const next = new Date(demo.viewOf(base).now.monday)
  next.setDate(next.getDate() + 7)
  const monday = demo.clockOf(next.getTime()).iso
  const event = { day: 2, start: 10, end: 11, title: 'Zeta talk', ws: 'research', kind: 'event' as const, week: monday, place: 'Room Q', calendar: 'Seminars' }
  const otherWeek = at(base, { otherWeeks: { [monday]: { state: 'ready', events: [event], allDay: [{ day: 3, title: 'Offsite' }] } } }, { weekOffset: 1 })

  it('takes today from the clock, not day 0', () => {
    const t = shown('calendar', ctxOf(wed))
    expect(t).toContain('wed 16 · today')
    expect(t).not.toContain('mon 14 · today')
    expect(t).toContain('## wed 16  events')
    expect(shown('calendar', ctxOf(wed, true))).toContain('wed 16  today')
  })

  it('shows another week, its all-day events, and the picked event with its calendar and place', () => {
    const c = live({ ...otherWeek, pickedEvent: demo.eventKey(event) })
    const t = shown('calendar', c)
    expect(t).toContain('zeta talk')
    expect(t).toContain('▌ offsite')
    expect(t).toContain('seminars · room q')
    expect(t).not.toContain('nothing synced')
    expect(segs(page('calendar', c).g1.lines).some((g) => g.a === `ev:${demo.eventKey(event)}`)).toBe(true)
    expect(shown('calendar', live({ ...otherWeek, calView: 'month' }))).toContain('zeta talk')
  })

  it('says loading or failed instead of empty, with a retry', () => {
    const lost = at(base, { otherWeeks: { [monday]: { state: 'failed', events: [], allDay: [] } } }, { weekOffset: 1 })
    const t = shown('calendar', live(lost))
    expect(t).toContain("couldn't load week")
    expect(t).not.toContain('nothing synced')
    const none = at(base, { mail: [], todos: [], events: [] })
    const failed = live(none, { load: () => 'failed' })
    expect(shown('inbox', failed)).not.toContain('no mail yet')
    expect(segs(page('inbox', failed).g1.lines).some((g) => g.a === 'retry:mail')).toBe(true)
    const loading = shown('today', live(none, { load: () => 'loading' }))
    expect(loading).not.toMatch(/nothing due|no events|none today/)
    expect(loading).toContain('// loading')
  })

  it('puts the age of old data on top, with a retry', () => {
    const c = live(base, { stale: (g) => (g === 'mail' ? 'Updated 8 min ago' : null) })
    const [top] = page('inbox', c).g1.lines
    expect(text(top)).toBe('// updated 8 min ago  ▸ retry')
    expect(segs([top]).some((g) => g.a === 'retry:mail')).toBe(true)
    expect(shown('today', c)).not.toContain('updated 8 min')
  })

  it('says nothing more today once the last event is over, and gives the real difficulty', () => {
    const late = new Date(base.data.now)
    late.setHours(23, 0, 0, 0)
    const s = at(base, { now: late.getTime(), otherWeeks: {}, reviews: [{ problem: 'Two Sum', pattern: 'arrays', due: 'Today', step: 1, slug: 'two-sum', difficulty: 'Easy' }] })
    expect(shown('today', live(s))).toContain('nothing more today')
    expect(shown('today', live(s))).not.toContain('in 0 h 0 min')
    expect(shown('today', live(at(s, { events: [] })))).toContain('no events')
    expect(shown('prep', live(s))).toContain('level="easy"')
  })

  it('offers Hint, says no problems yet for an empty pattern, and counts write-back', () => {
    const s = at(base, { patterns: [{ name: 'Tries', solved: 0, total: 0, weak: false, confidence: null, lastMs: null }, { name: 'Heap', solved: 1, total: 4, weak: true, confidence: 2, lastMs: base.data.now - 3 * 864e5 }] })
    const t = shown('prep', live(s))
    expect(t).toContain('no problems yet')
    expect(t).toMatch(/2\/4 +3d/)
    expect(t).toContain('write-back is off')
    expect(shown('prep', live({ ...s, writeBack: true }))).toContain('it would mark 2')
    expect(t).toContain('hint')
    expect(t).not.toContain('▸ note')
  })

  it('counts real model use and spend', () => {
    const s = at(base, { apiUsdToday: 1.5, accounts: [{ name: 'Acme', via: 'api', connected: true, note: '', today: { calls: 7, tokensK: 3.2, usd: 0.25 } }] })
    const t = shown('models', live(s))
    expect(t).toContain('calls 7  tokens 3.2K  spend $0.25')
    expect(t).toContain('api_spend_today = "$1.50"')
  })

  it('draws 30 days of tokens with the picked day by job', () => {
    const tokens30d = Array.from({ length: 30 }, (_, i) => ({ k: i + 1, jobs: [{ job: `job_${i}`, k: i + 1 }] }))
    const s = at(base, { tokens30d })
    const c = live(s)
    c.ui = { ...c.ui, x: { ...c.ui.x, tokRange: 30, tokDay: 0 } }
    const t = shown('map', c)
    expect(t).toContain('30 days')
    expect(t).toContain('job_0')
    expect(t).not.toContain('job_29')
  })
})

group('words that are true', () => {
  const at = (h: number) => {
    const d = new Date(SAMPLE_DATA.now)
    d.setHours(h, 40, 0, 0)
    return demo.initialState('today', { ...SAMPLE_DATA, now: d.getTime() })
  }

  it("keeps today's day bar between 0 and 100%", () => {
    for (const [h, pct] of [[6, '0%'], [23, '100%']] as const) {
      const row = page('today', ctxOf(at(h))).g1.lines.map(text).find((l) => l.startsWith('day'))!
      expect(row.match(/\d+%/)![0], `${h}:40`).toBe(pct)
    }
  })

  it('asks for the key once: the field itself says paste', () => {
    const row = page('models', ctxOf(demo.initialState('models'))).g1.lines.find((l) => l.slot === 'apiKey')!
    expect(text(row)).not.toContain('paste')
  })
})

group('prep columns', () => {
  const s0 = demo.initialState('prep')
  const data = {
    ...SAMPLE_DATA,
    attempts: SAMPLE_DATA.attempts.map((a, i) => (i ? a : { ...a, day: '12:10 PM', result: 'Wrong answer' as const })),
    patterns: [...SAMPLE_DATA.patterns, { ...SAMPLE_DATA.patterns[0], name: 'Bit manipulation and tricks' }],
  }
  const s = { ...s0, data }

  it('keeps a space between every two columns, wide or in two rows', () => {
    for (const side of [99, 48]) {
      const rows = page('prep', { ...ctxOf(s), cols: { main: 70, side } }).g2!.lines
      for (const l of rows) {
        l.s.slice(0, -1).forEach((g, i) => {
          if (g.t.trim() && l.s[i + 1].t.trim()) expect(/\s$/.test(g.t) || /^\s/.test(l.s[i + 1].t) || /[█░]$/.test(g.t), `${side}: "${g.t}" then "${l.s[i + 1].t}"`).toBe(true)
        })
      }
      expect(all(rows)).toContain('bit manipulation and tricks ')
    }
  })

  it('keeps every action of an attempt in the narrow pane', () => {
    const acts = (side: number) => segs(page('prep', { ...ctxOf(s0), cols: { main: 70, side } }).g2!.lines).map((g) => g.a).filter(Boolean).sort()
    expect(acts(48)).toEqual(acts(99))
  })
})

group('tips', () => {
  it('leaves the comments that explain a page out when tips are off, and nothing else', () => {
    for (const screen of ['map', 'today', 'workspaces', 'inbox', 'calendar', 'prep', 'notes', 'models'] as const) {
      const c = ctxOf(demo.initialState(screen))
      const [on, off] = [page(screen, c), page(screen, { ...c, tips: false })]
      const lines = (p: typeof on) => [...p.g1.lines, ...(p.g2?.lines ?? [])]
      expect(segs(lines(off)).some((g) => (g.c ?? '').split(' ').includes('tip')), screen).toBe(false)
      expect(lines(off).filter((l) => l.slot).length, screen).toBe(lines(on).filter((l) => l.slot).length)
      const acts = (p: typeof on) => segs(lines(p)).filter((g) => g.a).length
      expect(acts(off), screen).toBe(acts(on))
    }
    expect(all(page('today', ctxOf(demo.initialState('today'))).g1.lines)).toContain('press A to type here')
    expect(all(page('today', { ...ctxOf(demo.initialState('today')), tips: false }).g1.lines)).not.toContain('press A to type here')
  })
  it('leaves no double blank line where a tip was', () => {
    const l = (t: string, c = ''): Line => ({ s: t ? [{ t, c }] : [] })
    expect(withoutTips([l('a'), l(''), l('// how', 'com tip'), l(''), l('b'), l(''), l('// why', 'com tip')]).map(text)).toEqual(['a', '', 'b'])
  })
})

group('Today, part by part', () => {
  const s = demo.initialState('today')
  const at = (closed: string[] = []) => page('today', ctxOf(s, false, { closed }))
  const heads = (l: Line[]) => l.filter((x) => x.id?.startsWith('sec:')).map((x) => text(x))

  it('puts an arrow before every heading, and closes what is under one', () => {
    expect(heads(at().g1.lines).every((h) => h.startsWith('▾ '))).toBe(true)
    expect(heads(at().g1.lines).length).toBe(8)
    const shut = at(['to do']).g1.lines
    expect(shut.some((l) => l.slot === 'addTodo')).toBe(false)
    expect(heads(shut)[2]).toMatch(/^▸ ## to do {2}⋯ \d+ lines$/)
    // The rest stays as it was.
    expect(heads(shut).filter((h) => !h.includes('to do'))).toEqual(heads(at().g1.lines).filter((h) => !h.includes('to do')))
  })

  it('does the same for the commands beside it, and says what is open', () => {
    expect(at(['waypoint day --today']).g2!.lines.length).toBeLessThan(at().g2!.lines.length - 10)
    expect(describe('sec:to do', ctxOf(s, false, { closed: ['to do'] }))).toMatchObject({ label: 'to do', expanded: false })
  })
})

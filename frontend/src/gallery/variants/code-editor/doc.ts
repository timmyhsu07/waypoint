// Code editor direction: every page as a file of colored, clickable code lines. Pure builders (no React), so
// the map's geometry and the line widths are tested (doc.test.ts). A line is a list of segments; a segment's
// `a` names an action ("todo:t1", "ws:0", "go:today"...), and adjacent segments with the same action become
// one button in index.tsx. Drawn files (the map, stats.json, the week) keep every character on a fixed grid.

import { asciiBar, type DemoState, type Screen } from '../../demo'
import {
  ACCOUNTS,
  ATTEMPTS,
  BACKLINKS,
  EVENTS,
  FREE,
  LOG,
  MAIL,
  MEM_BUDGET_GB,
  NOTES,
  NOW,
  PATTERNS,
  PREP_HOURS,
  RUNS,
  STATS,
  TOKENS_14D,
  TOKENS_TODAY_K,
  TODOS,
  WEEK,
  WEEK_DAYS,
  WORKSPACES,
  hourLabel12,
  type NoteBlock,
  type SampleNote,
  type SampleTodo,
  type WorkspaceId,
} from '../../sample'
import type { Demo } from '../../useDemo'

export type View = Demo['view']
export type Ctx = { view: View; state: DemoState; narrow: boolean }

export type Seg = { t: string; c?: string; a?: string }
export type Slot = 'addTodo' | 'addWsTodo' | 'reply' | 'addEvent'
export type Line = { s: Seg[]; wrap?: boolean; slot?: Slot }
export type Doc = { file: string; crumbs: string; lines: Line[]; fit?: boolean }

// ---- small helpers

const s = (t: string, c = '', a = ''): Seg => (a ? { t, c, a } : { t, c })
const ln = (...segs: Seg[]): Line => ({ s: segs })
const blank = (): Line => ({ s: [] })
const prose = (t: string, c = 'txt'): Line => ({ s: [{ t, c }], wrap: true })
const lc = (x: string) => x.toLowerCase()
/** "7:00 pm": the app's 12-hour times, in this direction's lowercase. */
export const t12 = (h: number) => lc(hourLabel12(h))
const t12c = (h: number) => lc(hourLabel12(h, true))
const pad = (x: string, n: number) => x.padEnd(n)
const len = (x: string) => Array.from(x).length
const wsCls = (id: WorkspaceId) => `w-${id}`
const wsIndex = (id: WorkspaceId) => WORKSPACES.findIndex((w) => w.id === id)
const mm = (x: string) => x.padStart(5, '0')
/** Text and its padding as two segments, so a strikethrough stops at the words. */
const padded = (t: string, n: number, c: string, a = ''): Seg[] => [s(t, c, a), s(' '.repeat(Math.max(0, n - len(t))), '', a)]

/** Cut at a word and add an ellipsis, like the draft's builder. */
export function trunc(t: string, n: number): string {
  if (len(t) <= n) return t
  let cut = Array.from(t).slice(0, n - 1).join('')
  const sp = cut.lastIndexOf(' ')
  if (sp > 0) cut = cut.slice(0, sp)
  return cut.replace(/,$/, '') + '…'
}

export function bar(frac: number, cells: number, on = '█', off = '░'): string {
  const k = Math.max(0, Math.min(cells, Math.round(frac * cells)))
  return on.repeat(k) + off.repeat(cells - k)
}

const SPARK = '▁▂▃▄▅▆▇█'
export function spark(vals: number[]): string {
  const m = Math.max(...vals)
  return vals.map((v) => SPARK[Math.min(7, Math.floor((v / m) * 7.999))]).join('')
}

/** Columns a line takes (code points). */
export function lineWidth(l: Line): number {
  return l.s.reduce((n, g) => n + len(g.t), 0)
}

// ---- a character grid that becomes colored, clickable segments (the map)

export class Grid {
  readonly w: number
  readonly h: number
  private ch: string[][]
  private cl: string[][]
  private ac: string[][]

  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.ch = Array.from({ length: h }, () => Array<string>(w).fill(' '))
    this.cl = Array.from({ length: h }, () => Array<string>(w).fill(''))
    this.ac = Array.from({ length: h }, () => Array<string>(w).fill(''))
  }

  put(x: number, y: number, text: string, c = '', a = '') {
    Array.from(text).forEach((g, i) => {
      if (x + i >= 0 && x + i < this.w && y >= 0 && y < this.h) {
        this.ch[y][x + i] = g
        this.cl[y][x + i] = c
        this.ac[y][x + i] = a
      }
    })
  }

  hline(x0: number, x1: number, y: number, c: string, g = '─') {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.put(x, y, g, c)
  }

  vline(x: number, y0: number, y1: number, c: string, g = '│') {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) this.put(x, y, g, c)
  }

  box(x: number, y: number, w: number, h: number, c: string, double = false) {
    const [tl, tr, bl, br, hz, vt] = double ? ['╔', '╗', '╚', '╝', '═', '║'] : ['┌', '┐', '└', '┘', '─', '│']
    this.put(x, y, tl + hz.repeat(w - 2) + tr, c)
    this.put(x, y + h - 1, bl + hz.repeat(w - 2) + br, c)
    for (let yy = y + 1; yy < y + h - 1; yy++) {
      this.put(x, yy, vt, c)
      this.put(x + w - 1, yy, vt, c)
      this.put(x + 1, yy, ' '.repeat(w - 2))
    }
  }

  charAt(x: number, y: number): string {
    return this.ch[y]?.[x] ?? ' '
  }

  lines(): Line[] {
    return this.ch.map((row, y) => {
      let n = row.length
      while (n > 0 && row[n - 1] === ' ' && !this.ac[y][n - 1]) n--
      const segs: Seg[] = []
      let x = 0
      while (x < n) {
        const c = this.cl[y][x]
        const a = this.ac[y][x]
        let x2 = x
        while (x2 < n && this.cl[y][x2] === c && this.ac[y][x2] === a) x2++
        segs.push(s(row.slice(x, x2).join(''), c, a))
        x = x2
      }
      return { s: segs }
    })
  }
}

// ---- shared facts

/** A workspace's to dos in the sample's order (added ones last), with their state. */
function wsTodos(ctx: Ctx, id: WorkspaceId) {
  const byId = new Map(ctx.view.todos.map((t) => [t.id, t]))
  return [...TODOS, ...ctx.state.added].filter((t) => t.ws === id).map((t) => byId.get(t.id) ?? { ...t, wsName: id })
}

function urgentOpen(ctx: Ctx) {
  return ctx.view.todos.filter((t) => t.urgent && !t.done)
}

/** What focus is for: the first open to do due today, else the first open one. */
export function focusTarget(ctx: Ctx): string {
  const open = ctx.view.todos.filter((t) => !t.done)
  return (open.find((t) => t.when === 'Today') ?? open[0])?.text ?? 'no open to do'
}

const NEXT_EVENT = EVENTS.find((e) => e.start > NOW.hour) ?? EVENTS[EVENTS.length - 1]

export function wsState(w: View['workspace']): string {
  if (w.live === w.windows.length) return '● live'
  if (w.live === 0) return '○ asleep'
  return `◐ ${w.live}/${w.windows.length} live`
}

export const stateGlyph = (w: View['workspace']) => (w.live === w.windows.length ? '●' : w.live === 0 ? '○' : '◐')

/** Mail that still needs a reply (a saved draft counts as handled). */
export function repliesWaiting(ctx: Ctx): number {
  return MAIL.filter((m) => m.needsReply && !ctx.state.saved[m.id]).length
}

export function overdueReviews(ctx: Ctx): number {
  return ctx.view.reviews.filter((r) => r.due.includes('late') && !r.reviewed).length
}

// ---- map.wp

export const MAP_W = 86
const BW = 38
/** One blank line under the comments (the draft had two), so the map shows more at 900 px tall. */
const TOP = 3

export function mapLayout() {
  const hub = { x: 24, y: TOP + 9, w: 38, h: 7 }
  const pos: Record<WorkspaceId, [number, number]> = {
    research: [1, TOP],
    academic: [47, TOP],
    internships: [1, TOP + 18],
    realtorch: [47, TOP + 18],
    prep: [24, TOP + 25],
  }
  return { hub, pos, height: TOP + 32 }
}

function mapWide(ctx: Ctx): Line[] {
  const { hub, pos, height } = mapLayout()
  const g = new Grid(MAP_W, height)
  const v = ctx.view
  g.put(0, 0, '// map.wp: every workspace, what is open in it, and what is due', 'com')
  g.put(0, 1, '// click a name to open the workspace, a row to mark it done', 'com')
  const { x: hx, y: hy, w: hw, h: hh } = hub
  const cx = hx + hw / 2
  const lx = 1 + BW / 2
  const rx = 47 + BW / 2
  const topY = TOP + 6
  const botY = TOP + 18
  const conn: [WorkspaceId, number, number, number, number][] = [
    ['research', lx, topY, hy + 2, hx],
    ['academic', rx, topY, hy + 2, hx + hw - 1],
    ['internships', lx, botY, hy + 4, hx],
    ['realtorch', rx, botY, hy + 4, hx + hw - 1],
  ]
  for (const [id, x, yb, yh, xe] of conn) {
    const c = wsCls(id)
    g.vline(x, Math.min(yb, yh), Math.max(yb, yh), c)
    g.hline(Math.min(x, xe), Math.max(x, xe), yh, c)
    const above = yb < yh
    if (x < xe) g.put(x, yh, above ? '└' : '┌', c)
    else g.put(x, yh, above ? '┘' : '┐', c)
  }
  g.vline(cx, hy + hh, pos.prep[1] - 1, wsCls('prep'), '┊')

  for (const [id, [x, y]] of Object.entries(pos) as [WorkspaceId, [number, number]][]) {
    const i = wsIndex(id)
    const w = v.workspaces[i]
    const c = wsCls(id)
    g.box(x, y, BW, 7, c)
    g.put(x + 2, y, ` ${lc(w.name)} `, `${c} b`, `ws:${i}`)
    const meta = ` ${w.windows.length} win · ${w.memGb.toFixed(1)}G `
    g.put(x + BW - 2 - len(meta), y, meta, 'dim')
    let yy = y + 1
    for (const t of wsTodos(ctx, id).slice(0, 2)) {
      const a = `todo:${t.id}`
      const when = lc(t.when)
      g.put(x + 2, yy, ' '.repeat(BW - 4), '', a)
      g.put(x + 2, yy, t.urgent ? '!' : '▪', t.urgent ? 'hot' : c, a)
      g.put(x + 4, yy, trunc(lc(t.text), BW - 8 - len(when)), t.done ? 'txt done' : 'txt', a)
      g.put(x + BW - 2 - len(when), yy, when, 'num', a)
      yy++
    }
    const ev = EVENTS.find((e) => e.ws === id)
    if (ev) {
      const tm = t12(ev.start)
      g.put(x + 2, yy, '◇', 'key')
      g.put(x + 4, yy, trunc(lc(ev.title), BW - 7 - len(tm)), 'key')
      g.put(x + BW - 2 - len(tm), yy, tm, 'num')
    }
    g.put(x + 2, y + 5, wsState(w), 'dim')
    g.put(x + BW - 15, y + 5, '▸ open board', 'lens', `ws:${i}`)
    g.put(x + BW / 2, y < hy ? y + 6 : y, y < hy ? '┬' : '┴', c)
  }

  // The Today hub: double lines, glowing.
  g.box(hx, hy, hw, hh, 'br', true)
  g.put(hx + 2, hy, ' today ', 'br b', 'go:today')
  const date = ` ${lc(NOW.dateShort)} `
  g.put(hx + hw - 3 - len(date), hy, date, 'dim')
  const urg = urgentOpen(ctx).length
  const { done, total } = v.doneCount
  let x = hx + 2
  for (const [t, c] of [
    [`${STATS.freeHours.toFixed(1)}h free`, 'str'], ['  ', ''], ['·', 'dim'], [' ', ''],
    [`${urg} urgent`, urg ? 'hot' : 'dim'], [' ', ''], ['·', 'dim'], [' ', ''], [`${done}/${total} done`, 'num'],
  ]) {
    g.put(x, hy + 1, t, c)
    x += len(t)
  }
  g.put(hx + 2, hy + 2, 'next', 'dim')
  g.put(hx + 7, hy + 2, `◇ ${lc(NEXT_EVENT.title)} ${t12(NEXT_EVENT.start)}`, 'key')
  g.put(hx + 2, hy + 3, 'focus', v.focus.running ? 'br' : 'dim')
  g.put(hx + 8, hy + 3, trunc(lc(focusTarget(ctx)), 22), 'txt')
  if (v.focus.running) g.put(hx + hw - 2 - len(v.focus.left), hy + 3, v.focus.left, 'num')
  g.put(hx + 2, hy + 5, '▸ open today', 'lens', 'go:today')
  g.put(hx + 16, hy + 5, v.focus.running ? '▸ stop focus' : '▸ start focus', 'lens', 'focus')
  for (const [id, x0, , yh, xe] of conn) g.put(xe, yh, x0 < xe ? '╟' : '╢', wsCls(id))
  g.put(cx, hy + hh - 1, '╤', wsCls('prep'))
  return g.lines()
}

/** Phones: the same boxes stacked, with horizontal rules only (no vertical lines to break at 40 px rows). */
function mapNarrow(ctx: Ctx): Line[] {
  const W = 40
  const v = ctx.view
  const L: Line[] = [ln(s('// map.wp: workspaces and what is due', 'com')), blank()]
  const rule = (lead: string, name: string, nc: string, na: string, meta: string, c: string, fill: string) =>
    ln(s(lead, c), s(name, nc, na), s(fill.repeat(Math.max(2, W - len(lead) - len(name) - len(meta) - 2)), c), s(meta, 'dim'), s(fill.repeat(2), c))
  const urg = urgentOpen(ctx).length
  L.push(rule('══', ' today ', 'br b', 'go:today', ` ${lc(NOW.dateShort)} `, 'br', '═'))
  L.push(ln(s(`${STATS.freeHours.toFixed(1)}h free`, 'str'), s('  · ', 'dim'), s(`${urg} urgent`, urg ? 'hot' : 'dim'), s(' · ', 'dim'), s(`${v.doneCount.done}/${v.doneCount.total} done`, 'num')))
  L.push(ln(s('next ', 'dim'), s(`◇ ${lc(NEXT_EVENT.title)} ${t12(NEXT_EVENT.start)}`, 'key')))
  L.push(ln(s('focus ', v.focus.running ? 'br' : 'dim'), s(trunc(lc(focusTarget(ctx)), 26), 'txt'), s(v.focus.running ? ` ${v.focus.left}` : '', 'num')))
  L.push(ln(s('▸ open today', 'lens', 'go:today'), s('   '), s(v.focus.running ? '▸ stop focus' : '▸ start focus', 'lens', 'focus')))
  for (const w of v.workspaces) {
    const i = wsIndex(w.id)
    const c = wsCls(w.id)
    L.push(blank())
    L.push(rule('──', ` ${lc(w.name)} `, `${c} b`, `ws:${i}`, ` ${w.windows.length} win · ${w.memGb.toFixed(1)}G `, c, '─'))
    for (const t of wsTodos(ctx, w.id).slice(0, 2)) {
      const a = `todo:${t.id}`
      const when = lc(t.when)
      L.push(ln(s(t.urgent ? '!' : '▪', t.urgent ? 'hot' : c, a), s(' ', '', a), ...padded(trunc(lc(t.text), W - 4 - len(when)), W - 2 - len(when), t.done ? 'txt done' : 'txt', a), s(when, 'num', a)))
    }
    const ev = EVENTS.find((e) => e.ws === w.id)
    if (ev) L.push(ln(s('◇ ', 'key'), s(pad(trunc(lc(ev.title), W - 11), W - 2 - len(t12(ev.start))), 'key'), s(t12(ev.start), 'num')))
    L.push(ln(s(pad(wsState(w), W - 12), 'dim'), s('▸ open board', 'lens', `ws:${i}`)))
  }
  return L
}

// ---- stats.json

function stats(ctx: Ctx): Line[] {
  const v = ctx.view
  const np = v.nowPlaying
  const needs = MAIL.filter((m) => m.needsReply).length
  const sp = spark(TOKENS_14D)
  const L: Line[] = [
    ln(s('// stats.json: from SQLite, no model calls', 'com')),
    ln(s('{', 'punc')),
    ln(s('  '), s('"freeTime"', 'key'), s(': ', 'punc'), s(`"${STATS.freeHours.toFixed(1)}h"`, 'str'), s(',', 'punc')),
    ln(s('  '), s('"done"', 'key'), s(': ', 'punc'), s(`"${v.doneCount.done}/${v.doneCount.total}"`, 'str'), s(',', 'punc')),
    ln(s('  '), s('"inbox"', 'key'), s(': { ', 'punc'), s('"needsReply"', 'key'), s(': ', 'punc'), s(String(needs), 'num', 'go:inbox'), s(', ', 'punc'), s('"fyi"', 'key'), s(': ', 'punc'), s(String(MAIL.length - needs), 'num'), s(' },', 'punc')),
    ln(s('  '), s('"tokens"', 'key'), s(': ', 'punc'), s(String(Math.round(TOKENS_TODAY_K * 1000)), 'num'), s(',', 'punc'), s(`   // cap ${ctx.state.capK * 1000}, pro first`, 'com')),
    ln(s('  // tokens per day, 14 days', 'com')),
    ln(s('  // ', 'com'), s(sp.slice(0, -1), 'dim'), s(sp.slice(-1), 'num'), s(`  today ${STATS.tokensToday}`, 'com')),
    ln(s('  '), s('"memory"', 'key'), s(': {', 'punc')),
  ]
  v.workspaces.forEach((w, i) => {
    L.push(ln(s('    '), s(pad(`"${w.id}"`, 14), wsCls(w.id), `ws:${i}`), s(': ', 'punc'), s(bar(w.memGb / MEM_BUDGET_GB, 10), wsCls(w.id)), s(` ${w.memGb.toFixed(1)}G`, 'num')))
  })
  L.push(
    ln(s('  },', 'punc')),
    ln(s('  '), s('▸ park prep, sleep 2 windows', 'lens', 'parkPrep')),
    ln(s('  '), s('"nowPlaying"', 'key'), s(': {', 'punc')),
    ln(s('    '), s('"track"', 'key'), s(': ', 'punc'), s(`"${np.title}"`, 'str'), s(',', 'punc')),
    ln(s('    '), s('"artist"', 'key'), s(': ', 'punc'), s(`"${np.artist} · ${np.album}"`, 'str'), s(',', 'punc')),
    ln(s('    '), s('"progress"', 'key'), s(': ', 'punc'), s(`"${mm(np.pos)} ${asciiBar(np.progress, 10, '█', '░')} ${mm(np.length)}"`, 'str')),
    ln(s('    '), s('▸ prev', 'lens', 'prev'), s('  '), s(np.playing ? '▸ pause' : '▸ play', 'lens', 'play'), s('  '), s('▸ next', 'lens', 'next'), s('  '), s('▸ open spotify', 'lens', 'spotify')),
    ln(s('  }', 'punc')),
    ln(s('}', 'punc')),
  )
  return L
}

// ---- today.md

function today(ctx: Ctx): Line[] {
  const v = ctx.view
  const n = ctx.narrow
  const urg = urgentOpen(ctx).length
  const L: Line[] = [
    ln(s('# ', 'kw'), s(lc(NOW.dateLong), 'br b')),
    prose(`> ${STATS.freeHours.toFixed(1)}h free · ${urg} urgent · next: ${lc(NEXT_EVENT.title)} at ${t12(NEXT_EVENT.start)}`, 'com'),
    blank(),
    ln(s(v.focus.running ? `▸ stop focus, ${v.focus.left} left` : `▸ start focus: ${lc(focusTarget(ctx))}`, 'lens', 'focus')),
    blank(),
    ln(s('## ', 'kw'), s('to do', 'fn'), s(n ? '' : '   // by priority, click a row to mark it done', 'com')),
  ]
  for (const t of v.todos) {
    const a = `todo:${t.id}`
    const head = [s('- ', '', a), s(t.done ? '[x]' : '[ ]', 'fn', a), s(' ', '', a)]
    const cls = t.done ? 'txt done' : 'txt'
    if (n) L.push(ln(...head, ...padded(trunc(lc(t.text), 22), 23, cls, a), s(pad(lc(t.when), 9), 'dim', a), s(t.urgent ? '!' : ' ', 'hot', a)))
    else L.push(ln(...head, ...padded(trunc(lc(t.text), 31), 32, cls, a), s(pad('@' + t.ws, 14), wsCls(t.ws), a), s(pad(t.length, 5), 'num', a), s(pad(lc(t.when), 9), 'dim', a), s(t.urgent ? '!' : ' ', 'hot', a)))
  }
  L.push({ s: [s('+ ', 'dim')], slot: 'addTodo' })
  L.push(prose('// title #workspace day length !urgent, like "read paper #research fri 30m !"', 'com'))
  L.push(blank(), ln(s('## ', 'kw'), s('schedule', 'fn'), s('   // █ busy  ░ free', 'com')))
  const cells = n ? 10 : 24
  for (let h = 8; h < 22; h++) {
    const segs = [s(t12c(h).padStart(5) + ' ', 'dim'), s('┊ ', 'faint')]
    const ev = EVENTS.find((e) => (e.start <= h + 0.5 && h + 0.5 < e.end) || (h <= e.start && e.start < h + 1))
    const fr = FREE.find((f) => f.start <= h + 0.5 && h + 0.5 < f.end)
    if (ev) {
      segs.push(s('█'.repeat(cells), wsCls(ev.ws)))
      if (h <= ev.start && ev.start < h + 1) segs.push(s(`  ${lc(ev.title)}  ${t12(ev.start)} to ${t12(ev.end)}`, wsCls(ev.ws)))
    } else if (fr) {
      segs.push(s('░'.repeat(cells), 'faint'))
      if (!(fr.start <= h - 0.5 && h - 0.5 < fr.end)) segs.push(s(`  free ${t12(fr.start)} to ${t12(fr.end)}`, 'dim'))
    }
    if (h === Math.floor(NOW.hour)) segs.push(s(`  ◀ now ${NOW.time.toLowerCase()}`, 'hot'))
    L.push({ s: segs, wrap: n })
  }
  const inMin = Math.round((NEXT_EVENT.start - NOW.hour) * 60)
  L.push(
    blank(),
    ln(s('## ', 'kw'), s('next event', 'fn')),
    ln(s('◇ ', 'key'), s(lc(NEXT_EVENT.title), 'key'), s(`  ${t12(NEXT_EVENT.start)}, in ${Math.floor(inMin / 60)} h ${inMin % 60} min`, 'num')),
    blank(),
    ln(s('## ', 'kw'), s('deadlines this week', 'fn')),
  )
  for (const e of deadlines()) {
    L.push(ln(s('◆ ', 'hot'), s(pad(lc(WEEK_DAYS[e.day].slice(0, 3)), 5), 'dim'), s(pad(lc(e.title), n ? 20 : 24), 'txt'), s(t12(e.start), 'num')))
  }
  return L
}

function deadlines() {
  return WEEK.filter((e) => e.kind === 'deadline')
}

// ---- <workspace>.ws and `waypoint ls`

function wsDoc(ctx: Ctx): Line[] {
  const w = ctx.view.workspace
  const c = wsCls(w.id)
  const n = ctx.narrow
  const L: Line[] = [
    ln(s('# ', 'com'), s(`${w.id}.ws`, `${c} b`), s(`  ·  ${lc(w.sub)}`, 'com')),
    ln(s('▸ open all', 'lens', 'openAll'), s('   '), s('▸ park', 'lens', 'park'), s('   '), s('▸ file front window here', 'lens', 'fileHere')),
    blank(),
    ln(s('name', 'key'), s(': ', 'punc'), s(lc(w.name), 'str')),
    ln(s('state', 'key'), s(': ', 'punc'), s(pad(lc(w.state), 9), 'str'), s(`# ${w.live} live · ${w.windows.length - w.live} asleep`, 'com')),
    ln(s('memory', 'key'), s(': ', 'punc'), s(pad(`${w.memGb.toFixed(1)}G`, 8), 'num'), s(bar(w.memShare, n ? 12 : 20), c), s(`  # of ${MEM_BUDGET_GB}G`, 'com')),
    ln(s('windows', 'key'), s(':', 'punc')),
  ]
  for (const win of w.windows) {
    const live = win.mode === 'live'
    const a = `flip:${w.id}:${win.index}`
    const lens = s(live ? '▸ sleep' : '▸ wake', 'lens', a)
    if (n) L.push(ln(s('  - ', 'punc'), s(pad(trunc(lc(win.title), 16), 17), 'str'), s(pad(live ? 'live' : 'asleep', 7), live ? 'num' : 'dim'), lens))
    else L.push(ln(s('  - ', 'punc'), s('app', 'key'), s(': ', 'punc'), s(pad(`"${lc(win.app)}"`, 12), 'str'), s('title', 'key'), s(': ', 'punc'), s(pad(`"${lc(win.title)}"`, 22), 'str'), s('mode', 'key'), s(': ', 'punc'), s(pad(live ? 'live' : 'asleep', 8), live ? 'num' : 'dim'), s(pad(`${win.memGb.toFixed(2)}G`, 8), 'num'), lens))
  }
  L.push(ln(s('todo', 'key'), s(':', 'punc')))
  for (const t of w.todos) {
    const a = `todo:${t.id}`
    L.push(ln(s('  - ', 'punc', a), s(t.done ? '[x]' : '[ ]', 'fn', a), s(' ', '', a), ...padded(trunc(lc(t.text), n ? 22 : 31), n ? 23 : 32, t.done ? 'txt done' : 'txt', a), s(pad(t.length, 5), 'num', a), s(pad(lc(t.when), 8), 'dim', a), s(t.urgent ? '!' : ' ', 'hot', a)))
  }
  L.push({ s: [s('  + ', 'dim')], slot: 'addWsTodo' })
  L.push(ln(s('events', 'key'), s(':', 'punc'), s('   # this week', 'com')))
  const evs = WEEK.filter((e) => e.ws === w.id)
  for (const e of evs) {
    L.push(ln(s('  - ', 'punc'), s(pad(lc(WEEK_DAYS[e.day].slice(0, 3)), 5), 'dim'), s(pad(t12(e.start), 10), 'num'), s(lc(e.title), e.kind === 'deadline' ? 'hot' : 'key')))
  }
  if (!evs.length) L.push(ln(s('  []', 'punc'), s('   # nothing this week', 'com')))
  return L
}

function wsList(ctx: Ctx): Line[] {
  const L: Line[] = [ln(s('$ waypoint ls', 'fn')), ln(s('    name          win to do  memory', 'com'))]
  ctx.view.workspaces.forEach((w, i) => {
    const sel = i === ctx.state.wsIndex
    const open = w.todos.filter((t) => !t.done).length
    L.push(ln(s(sel ? '▶ ' : '  ', 'br'), s(stateGlyph(w) + ' ', wsCls(w.id)), s(pad(lc(w.name), 13), `${wsCls(w.id)} b`, `ws:${i}`), s(String(w.windows.length).padStart(3), 'num'), s(String(open).padStart(6), 'num'), s('  '), s(bar(w.memShare, 8), wsCls(w.id)), s(` ${w.memGb.toFixed(1)}G`, 'num')))
  })
  L.push(blank(), ln(s(`// ${STATS.memoryGb.toFixed(1)}G across 5 workspaces, ${MEM_BUDGET_GB}G budget each`, 'com')), blank(), ln(s('$ waypoint log --last 5', 'fn')))
  for (const e of ctx.state.log.slice(0, 5)) L.push(ln(s(lc(e.time).padStart(8), 'dim'), s('  '), s(pad(lc(e.verb), 12), 'key'), s(lc(e.what), 'txt')))
  return L
}

// ---- inbox.mbox and <id>.eml

function inboxDoc(ctx: Ctx): Line[] {
  const v = ctx.view
  const f = ctx.state.mailFilter
  const n = ctx.narrow
  const filt = (id: 'reply' | 'fyi' | 'all', label: string) => s(f === id ? `[${label}]` : ` ${label} `, f === id ? 'br' : 'dim', `filter:${id}`)
  const L: Line[] = [
    ln(s('$ waypoint mail --primary', 'fn')),
    ln(filt('reply', 'needs-reply'), s(' '), filt('fyi', 'fyi'), s(' '), filt('all', 'all')),
    blank(),
  ]
  for (const m of v.mails) {
    const a = `mail:${m.id}`
    const sel = m.id === v.mail.id
    const waiting = m.needsReply && !ctx.state.saved[m.id]
    L.push(ln(s(sel ? '▶ ' : '  ', 'br', a), s(waiting ? '●' : '·', waiting ? 'hot' : 'faint', a), s(' ', '', a), s(m.id, 'num', a), s(m.age.padStart(4), 'dim', a), s('  ', '', a), s(pad(trunc(lc(m.from), n ? 14 : 20), n ? 15 : 22), 'key', a), s(n ? '' : trunc(lc(m.subject), 30), 'txt', a)))
  }
  const sync = LOG.find((e) => e.verb === 'Synced')
  L.push(blank(), prose(`// ● needs a reply · ${sync ? `${lc(sync.verb)} ${lc(sync.what)} at ${lc(sync.time)}` : ''}`, 'com'))
  return L
}

function threadDoc(ctx: Ctx): Line[] {
  const m = ctx.view.mail
  const L: Line[] = [
    ln(s('From', 'key'), s(': ', 'punc'), s(m.from, 'str')),
    ln(s('Subject', 'key'), s(': ', 'punc'), s(m.subject, 'str')),
    ln(s('Received', 'key'), s(': ', 'punc'), s(`${m.age} ago`, 'num')),
    ln(s('Labels', 'key'), s(': ', 'punc'), s(m.needsReply ? 'needs-reply' : 'fyi', m.needsReply ? 'hot' : 'dim'), s(', ', 'punc'), s(m.ws, wsCls(m.ws))),
    ln(s('---', 'faint')),
    ...m.body.map((b) => prose(b)),
    blank(),
    prose('// reply: saves a draft in gmail, never sends', 'com'),
    { s: [s('> ', 'kw')], slot: 'reply' },
    ln(s('▸ save draft to gmail', 'lens', 'saveDraft')),
  ]
  if (m.saved) L.push(prose('// saved to gmail as a draft, not sent', 'str'))
  return L
}

// ---- week.ics

const CW = 17

function weekDays(offset: number): string[] {
  if (offset === 0) return WEEK_DAYS.map(lc)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2026, 11, 14 + 7 * offset + i)
    return `${lc(d.toLocaleString('en-US', { weekday: 'short' }))} ${d.getDate()}`
  })
}

function calDoc(ctx: Ctx): Line[] {
  const wk = ctx.view.week
  const off = ctx.state.weekOffset
  const days = weekDays(off)
  const L: Line[] = [
    ln(s(`// week.ics: ${lc(wk.range)} · ${lc(wk.label)}`, 'com')),
    ln(s('▸ previous', 'lens', 'week:-1'), s('  '), s('▸ this week', off === 0 ? 'lens on' : 'lens', 'week:0'), s('  '), s('▸ next', 'lens', 'week:1')),
    { s: [s('+ ', 'dim')], slot: 'addEvent' },
    blank(),
  ]
  if (ctx.narrow) {
    days.forEach((d, di) => {
      const evs = wk.events.filter((e) => e.day === di).sort((a, b) => a.start - b.start)
      L.push(ln(s('## ', 'kw'), s(d, di === 0 && off === 0 ? 'br b' : 'fn')))
      for (const e of evs) L.push(ln(s(e.kind === 'deadline' ? '◆ ' : '▌ ', e.kind === 'deadline' ? 'hot' : wsCls(e.ws)), s(pad(t12(e.start), 9), 'num'), s(trunc(lc(e.title), 24), e.kind === 'deadline' ? 'hot' : 'txt')))
      if (!evs.length) L.push(ln(s('·  nothing', 'faint')))
    })
  } else {
    L.push(ln(s('      '), ...days.map((d, i) => s(pad(d, CW), i === 0 && off === 0 ? 'br b' : 'key'))))
    L.push(ln(s('      '), s(('─'.repeat(CW - 1) + ' ').repeat(7), 'faint')))
    for (let h = 8; h < 22; h++) {
      const row: Seg[] = [s(t12c(h).padStart(5) + ' ', 'dim')]
      for (let di = 0; di < 7; di++) {
        const e = wk.events.find((x) => x.day === di && x.start < h + 1 && x.end > h)
        if (e) {
          const first = e.start >= h && e.start < h + 1
          if (e.kind === 'deadline') row.push(s(pad(first ? trunc('◆ ' + lc(e.title), CW - 1) : '◆', CW), 'hot'))
          else row.push(s(pad(first ? trunc('▌' + lc(e.title), CW - 1) : '▌', CW), wsCls(e.ws)))
        } else if (di === 0 && wk.sample && FREE.some((f) => f.start <= h + 0.5 && h + 0.5 < f.end)) {
          const fr = FREE.find((f) => f.start <= h + 0.5 && h + 0.5 < f.end)
          const first = fr && !(fr.start <= h - 0.5 && h - 0.5 < fr.end)
          row.push(s(pad(first ? '░ free' : '░', CW), 'faint'))
        } else row.push(s(pad('·', CW), 'faint'))
      }
      L.push({ s: row })
    }
  }
  L.push(blank(), ln(s('// ▌ event  ◆ deadline  ░ free (today only)', 'com')))
  if (!wk.sample) L.push(ln(s(`// nothing synced for ${lc(wk.label)} yet`, 'com')))
  return L
}

// ---- prep.test.py and coverage.txt

function prepDoc(ctx: Ctx): Line[] {
  const L: Line[] = [
    prose('# prep.test.py: your review queue as tests. run it to see what is due.', 'com'),
    ln(s('import', 'kw'), s(' waypoint.prep ', 'txt'), s('as', 'kw'), s(' prep', 'txt')),
    ln(s('hours', 'txt'), s(' = ', 'punc'), s(String(PREP_HOURS.done), 'num'), s(`   # of ${PREP_HOURS.target} this week  `, 'com'), s(bar(PREP_HOURS.done / PREP_HOURS.target, ctx.narrow ? 10 : 20), 'w-prep')),
    ln(s('next_mock', 'txt'), s(' = ', 'punc'), s(`"${lc(PREP_HOURS.nextMock)}"`, 'str')),
    blank(),
  ]
  for (const r of ctx.view.reviews) {
    const late = r.due.includes('late') || r.due === 'Today'
    L.push(ln(s('@due', 'fn'), s('(', 'punc'), s(`"${lc(r.due)}"`, late ? 'hot' : 'str'), s(', ', 'punc'), s('step', 'key'), s('=', 'punc'), s(String(r.step), 'num'), s(', ', 'punc'), s('pattern', 'key'), s('=', 'punc'), s(`"${lc(r.pattern)}"`, 'str'), s(')', 'punc')))
    L.push(ln(s('def ', 'kw'), s(`test_${lc(r.problem).replace(/\s+/g, '_')}`, 'fn'), s('():', 'punc'), s('   '), r.reviewed ? s('✓ reviewed', 'str') : s('▸ review', 'lens', `review:${r.problem}`)))
    L.push(r.reviewed ? ln(s('    assert ', 'kw'), s('reviewed', 'txt'), s(`  # ${NOW.time.toLowerCase()}`, 'com')) : ln(s('    ...', 'faint')))
    L.push(blank())
  }
  const open = ctx.view.reviews.filter((r) => !r.reviewed)
  const over = open.filter((r) => r.due.includes('late')).length
  const due = open.filter((r) => r.due === 'Today').length
  const done = ctx.view.reviews.length - open.length
  L.push(ln(s(`# ==== ${over} overdue · ${due} due today · ${open.length - over - due} upcoming${done ? ` · ${done} reviewed` : ''} ====`, 'num')))
  return L
}

function coverage(ctx: Ctx): Line[] {
  const L: Line[] = [ln(s('$ waypoint prep coverage --weakest-first', 'fn'))]
  for (const p of [...PATTERNS].sort((a, b) => a.solved / a.total - b.solved / b.total)) {
    const f = p.solved / p.total
    L.push(ln(s(pad(lc(p.name), 15), 'txt'), s(bar(f, ctx.narrow ? 10 : 14), f < 0.34 ? 'hot' : f < 0.67 ? 'num' : 'str'), s(` ${String(p.solved).padStart(2)}/${p.total}`, 'num')))
  }
  L.push(blank(), ln(s('$ waypoint prep log --last 4', 'fn')))
  for (const a of ATTEMPTS) {
    L.push(ln(s(pad(lc(a.day), 5), 'dim'), s(pad(lc(a.problem), 17), 'txt'), s(pad(lc(a.result), 14), a.result === 'Accepted' ? 'str' : 'hot'), s(`${a.tries} ${a.tries === 1 ? 'try' : 'tries'}`, 'num')))
  }
  return L
}

// ---- <note>.md and the notes tree

const FOLDER_WS: Record<string, WorkspaceId> = { Research: 'research', Internships: 'internships', Academic: 'academic', RealTorch: 'realtorch' }
const STOP = new Set(['with', 'the', 'and', 'for', 'redo'])
const words = (x: string) => new Set((lc(x).match(/[a-z0-9]+/g) ?? []).filter((w) => w.length >= 3 && !STOP.has(w)))

/** To dos a note links to: a checklist line that names the to do (two shared words), or the note's workspace. */
export function linkedTodos<T extends SampleTodo>(note: SampleNote, todos: T[]): T[] {
  const checks = note.blocks.filter((b): b is Extract<NoteBlock, { kind: 'check' }> => b.kind === 'check').map((b) => words(b.text))
  return todos.filter((t) => {
    const tw = [...words(t.text)]
    return checks.some((c) => tw.filter((w) => c.has(w)).length >= 2) || FOLDER_WS[note.folder] === t.ws
  })
}

export const noteFile = (id: string) => `${id}.md`

function noteDoc(ctx: Ctx): Line[] {
  const n = ctx.view.note
  const L: Line[] = [ln(s('# ', 'kw'), s(n.title, 'br b')), blank()]
  n.blocks.forEach((b, i) => {
    if (b.kind === 'h') {
      if (i > 0 && L[L.length - 1].s.length) L.push(blank())
      L.push(ln(s('## ', 'kw'), s(b.text, 'fn')))
    } else if (b.kind === 'p') L.push(prose(b.text))
    else L.push({ s: [s('- ', 'punc'), s(b.done ? '[x]' : '[ ]', 'fn'), s(' '), s(b.text, b.done ? 'txt done' : 'txt')], wrap: true })
  })
  L.push(blank(), ln(s(`// edited ${lc(n.edited)}`, 'com')))
  return L
}

function notesTree(ctx: Ctx): Line[] {
  const L: Line[] = [ln(s('$ tree notes', 'fn')), ln(s('notes', 'dim'))]
  const folders = [...new Set(NOTES.map((n) => n.folder))]
  folders.forEach((f, fi) => {
    const lastF = fi === folders.length - 1
    L.push(ln(s(lastF ? '└── ' : '├── ', 'faint'), s(lc(f), 'dim')))
    const notes = NOTES.filter((n) => n.folder === f)
    notes.forEach((n, ni) => {
      const sel = n.id === ctx.view.note.id
      const a = `note:${n.id}`
      L.push(ln(s(lastF ? '    ' : '│   ', 'faint'), s(ni === notes.length - 1 ? '└── ' : '├── ', 'faint'), s(noteFile(n.id), sel ? 'br' : 'txt', a), s(sel ? '  ◂ open' : '', 'br')))
    })
  })
  const n = ctx.view.note
  L.push(blank(), ln(s('// backlinks: pages that link here', 'com')))
  const links = BACKLINKS.filter((b) => b !== n.title)
  for (const b of links) {
    const target = NOTES.find((x) => x.title === b)
    L.push(ln(s('← ', 'dim'), s(lc(b), 'link', target ? `note:${target.id}` : '')))
  }
  L.push(blank(), ln(s('// to dos linked from this page', 'com')))
  const linked = linkedTodos(n, ctx.view.todos)
  for (const t of linked) {
    const a = `todo:${t.id}`
    L.push(ln(s('- ', '', a), s(t.done ? '[x]' : '[ ]', 'fn', a), s(' ', '', a), ...padded(trunc(lc(t.text), 28), 29, t.done ? 'txt done' : 'txt', a), s('@' + t.ws, wsCls(t.ws))))
  }
  if (!linked.length) L.push(ln(s('// none', 'com')))
  return L
}

// ---- models.toml and runs.log

function modelsDoc(ctx: Ctx): Line[] {
  const L: Line[] = [prose('# models.toml: every model call goes through the router. code first, model last.', 'com')]
  for (const acc of ACCOUNTS) {
    const key = lc(acc.name).replace(/\s+/g, '_')
    L.push(
      blank(),
      ln(s('[accounts.', 'punc'), s(key, 'key'), s(']', 'punc')),
      ln(s('via', 'key'), s(' = ', 'punc'), s(`"${acc.via}"`, 'str')),
      ln(s('status', 'key'), s(' = ', 'punc'), s(acc.connected ? '"connected"' : '"not connected"', acc.connected ? 'str' : 'hot'), s(`   # ${lc(acc.note)}`, 'com')),
    )
  }
  L.push(blank(), ln(s('[jobs]', 'punc'), s('   # click a model to change it', 'com')))
  for (const j of ctx.view.jobs) {
    const key = lc(j.job).replace(/\s+/g, '_')
    if (ctx.narrow) L.push(ln(s(pad(key, 14), 'key'), s('= ', 'punc'), s(`"${lc(j.model)}"`, 'str', `cycle:${j.job}`)))
    else L.push(ln(s(pad(key, 14), 'key'), s(' = { ', 'punc'), s('model', 'key'), s(' = ', 'punc'), s(`"${lc(j.model)}"`, 'str', `cycle:${j.job}`), s(', ', 'punc'), s('fallback', 'key'), s(' = ', 'punc'), s(`"${lc(j.fallback)}"`, 'str'), s(' }', 'punc')))
  }
  const cap = ctx.state.capK
  const pct = Math.round((TOKENS_TODAY_K / cap) * 100)
  L.push(
    blank(),
    ln(s('[cap]', 'punc')),
    ln(s('tokens_per_day', 'key'), s(' = ', 'punc'), s(`${cap}_000`, 'num'), s('   '), s('▸ −10K', 'lens', 'capDown'), s('  '), s('▸ +10K', 'lens', 'capUp')),
    ln(s('today', 'key'), s(' = ', 'punc'), s(pad(`${String(Math.round(TOKENS_TODAY_K * 1000)).replace(/(\d)(\d{3})$/, '$1_$2')}`, 12), 'num'), s('# ', 'com'), s(bar(TOKENS_TODAY_K / cap, 20), 'num'), s(`  ${pct}% of the cap`, 'com')),
  )
  return L
}

function runsLog(): Line[] {
  const sp = spark(TOKENS_14D)
  const L: Line[] = [ln(s('$ waypoint runs --today', 'fn')), ln(s('time      job            via       tokens', 'com'))]
  for (const r of RUNS) L.push(ln(s(pad(lc(r.time), 10), 'dim'), s(pad(lc(r.job), 15), 'txt'), s(pad(lc(r.via), 8), 'str'), s(r.tokens.padStart(6), 'num')))
  L.push(blank(), ln(s('// tokens per day, 1 to 14 december', 'com')), ln(s('// ', 'com'), s(sp.slice(0, -1), 'dim'), s(sp.slice(-1), 'num'), s(`  today ${STATS.tokensToday}`, 'com')))
  return L
}

// ---- pages as files

/** The tab bar's order, as in the draft: Notes sits next to Models. */
export const TAB_ORDER: Screen[] = ['map', 'today', 'workspaces', 'inbox', 'calendar', 'prep', 'notes', 'models']

export function fileName(screen: Screen, state: DemoState): string {
  switch (screen) {
    case 'map': return 'map.wp'
    case 'today': return 'today.md'
    case 'workspaces': return `${WORKSPACES[state.wsIndex].id}.ws`
    case 'inbox': return 'inbox.mbox'
    case 'calendar': return 'week.ics'
    case 'prep': return 'prep.test.py'
    case 'notes': return noteFile(state.noteId)
    case 'models': return 'models.toml'
  }
}

export type Page = { g1: Doc; g2?: Doc; ratio: number }

export function page(screen: Screen, ctx: Ctx): Page {
  const f = fileName(screen, ctx.state)
  const crumbs = (x: string) => `waypoint › ${x}`
  switch (screen) {
    case 'map':
      return { g1: { file: f, crumbs: crumbs(f), lines: ctx.narrow ? mapNarrow(ctx) : mapWide(ctx), fit: true }, g2: { file: 'stats.json', crumbs: crumbs('stats.json'), lines: stats(ctx), fit: true }, ratio: 1.95 }
    case 'today':
      return { g1: { file: f, crumbs: crumbs(f), lines: today(ctx) }, ratio: 1 }
    case 'workspaces':
      return { g1: { file: f, crumbs: `waypoint › workspaces › ${f}`, lines: wsDoc(ctx) }, g2: { file: 'ls', crumbs: 'terminal › waypoint ls', lines: wsList(ctx), fit: true }, ratio: 1.55 }
    case 'inbox':
      return { g1: { file: f, crumbs: crumbs(f), lines: inboxDoc(ctx) }, g2: { file: `${ctx.view.mail.id}.eml`, crumbs: `waypoint › inbox › ${ctx.view.mail.id}.eml`, lines: threadDoc(ctx) }, ratio: 1.15 }
    case 'calendar':
      return { g1: { file: f, crumbs: crumbs(f), lines: calDoc(ctx), fit: !ctx.narrow }, ratio: 1 }
    case 'prep':
      return { g1: { file: f, crumbs: crumbs(f), lines: prepDoc(ctx) }, g2: { file: 'coverage.txt', crumbs: crumbs('coverage.txt'), lines: coverage(ctx), fit: true }, ratio: 1.55 }
    case 'notes':
      return { g1: { file: f, crumbs: `waypoint › notes › ${f}`, lines: noteDoc(ctx) }, g2: { file: 'notes/', crumbs: 'waypoint › notes', lines: notesTree(ctx) }, ratio: 1.55 }
    case 'models':
      return { g1: { file: f, crumbs: crumbs(f), lines: modelsDoc(ctx) }, g2: { file: 'runs.log', crumbs: crumbs('runs.log'), lines: runsLog(), fit: true }, ratio: 1.55 }
  }
}

/** Screen reader names and pressed states for the clickable segments. */
export function describe(a: string, ctx: Ctx): { label?: string; pressed?: boolean } {
  const [k, x, y] = a.split(':')
  if (k === 'todo') {
    const t = ctx.view.todos.find((t) => t.id === x)
    return t ? { label: `To do: ${t.text}`, pressed: t.done } : {}
  }
  if (k === 'ws') return { label: `Open ${WORKSPACES[Number(x)]?.name} workspace` }
  if (k === 'focus') return { label: ctx.view.focus.running ? 'Stop focus' : 'Start focus' }
  if (k === 'play') return { label: ctx.view.nowPlaying.playing ? 'Pause' : 'Play' }
  if (k === 'prev') return { label: 'Previous track' }
  if (k === 'next') return { label: 'Next track' }
  if (k === 'flip') {
    const w = ctx.view.workspaces.find((v) => v.id === x)?.windows[Number(y)]
    return w ? { label: `${w.mode === 'live' ? 'Sleep' : 'Wake'} ${w.title}` } : {}
  }
  if (k === 'filter') return { pressed: ctx.state.mailFilter === x }
  if (k === 'mail') return { pressed: ctx.view.mail.id === x }
  if (k === 'note') return { pressed: ctx.view.note.id === x }
  if (k === 'cycle') return { label: `${x}: ${ctx.view.jobs.find((j) => j.job === x)?.model}, click to change` }
  if (k === 'capDown') return { label: 'Lower the daily cap by 10K' }
  if (k === 'capUp') return { label: 'Raise the daily cap by 10K' }
  return {}
}

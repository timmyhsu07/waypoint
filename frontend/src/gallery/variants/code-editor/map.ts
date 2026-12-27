// Code editor direction: map.wp, the colored ASCII box diagram, and stats.json beside it (the Map's panels:
// Stats, Tokens, Now playing, Status, Log, each a block of the JSON that the Control Panel turns on and off).
// A box's "▸ windows" unfolds its window rows (code folding); folded, the map is the Style 1 draft as it was.

import { about } from '../../kit/memory'
import { asciiBar } from '../../demo'
import type { WorkspaceId } from '../../sample'
import { tokenDays, tokensByJob } from './extras'
import { emptyWord } from './lib'
import {
  Grid,
  bar,
  blank,
  focusTarget,
  isUnread,
  lc,
  len,
  ln,
  mm,
  pad,
  padded,
  repliesWaiting,
  s,
  lensRow,
  nextEvent,
  noNext,
  nowOf,
  t12,
  trunc,
  urgentOpen,
  wsCls,
  wsIndex,
  wsState,
  wsTodos,
  winRows,
  winWord,
  type Place,
  type Ctx,
  type Line,
} from './lib'

export const MAP_W = 86
export const BW = 38
const HW = 38
const HH = 7
/** One blank line under the comments (the draft had two), so the map shows more at 900 px tall. */
const TOP = 3
/** An unfolded box lists at most this many window rows, then "+N more". */
const MAX_ROWS = 5

type Counts = Partial<Record<WorkspaceId, number>>
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

/** DEC3: where the n-th added workspace (0 first) goes: the next free spot under the fixed boxes, left to right
 * (columns 1 and 47) and then down. `y0` is the first free line; `heights` are the added boxes' heights so far. */
export function addedPlace(n: number, y0: number, heights: number[] = []): [number, number] {
  let y = y0
  for (let r = 0; r < Math.floor(n / 2); r++) y += Math.max(heights[2 * r] ?? 8, heights[2 * r + 1] ?? 0) + 1
  return [n % 2 ? 47 : 1, y]
}

export function boxHeight(id: WorkspaceId, folds: WorkspaceId[], counts: Counts = {}): number {
  const n = counts[id] ?? 0
  return 8 + (folds.includes(id) ? Math.min(MAX_ROWS, n) + (n > MAX_ROWS ? 1 : 0) : 0)
}

/** Where everything sits; unfolded boxes grow and push the rows below them down; a moved box or the hub adds its offset.
 * The five fixed workspaces have their places; any other one is stacked in two columns under them. */
export function mapLayout(ids: WorkspaceId[], folds: WorkspaceId[] = [], place: Record<string, Place> = {}, counts: Counts = {}) {
  const h = (id: WorkspaceId) => boxHeight(id, folds, counts)
  const hh = (id: WorkspaceId) => (ids.includes(id) ? h(id) : 0)
  const topH = Math.max(hh('research'), hh('academic'))
  const base = { x: 24, y: TOP + topH + 2 }
  const botY = base.y + 9
  const botH = Math.max(hh('internships'), hh('realtorch'))
  const fixed: Record<string, [number, number]> = {
    research: [1, TOP],
    academic: [47, TOP],
    internships: [1, botY],
    realtorch: [47, botY],
    prep: [24, botY + botH],
  }
  const raw: Record<string, [number, number]> = {}
  for (const id of ids) if (fixed[id]) raw[id] = fixed[id]
  let y = Math.max(botY, ...Object.entries(raw).map(([id, [, by]]) => by + h(id))) + 1
  const others = ids.filter((id) => !fixed[id])
  const heights = others.map(h)
  others.forEach((id, k) => { raw[id] = addedPlace(k, y, heights) })
  const pos = Object.fromEntries(
    Object.entries(raw).map(([id, [x, y0]]) => [id, [clamp(x + (place[id]?.x ?? 0), 0, MAP_W - BW), Math.max(TOP, y0 + (place[id]?.y ?? 0))]]),
  ) as Record<WorkspaceId, [number, number]>
  const hub = { x: clamp(base.x + (place.hub?.x ?? 0), 0, MAP_W - HW), y: Math.max(TOP, base.y + (place.hub?.y ?? 0)), w: HW, h: HH }
  const bottoms = Object.keys(pos).map((id) => pos[id][1] + h(id))
  return { hub, pos, h, height: Math.max(...bottoms, hub.y + HH) }
}

/** The windows per box once some were filed elsewhere. */
export const winCounts = (ctx: Ctx): Counts => Object.fromEntries(ctx.state.data.workspaces.map((w) => [w.id, winRows(ctx, w.id).length]))

export function mapWide(ctx: Ctx): Line[] {
  const folds = ctx.ui.folds
  const { hub, pos, h, height } = mapLayout(ctx.state.data.workspaces.map((w) => w.id), folds, ctx.ui.x.place, winCounts(ctx))
  const g = new Grid(MAP_W, height)
  const v = ctx.view
  const data = ctx.state.data
  const now = nowOf(data)
  const next = nextEvent(data)
  const tips = ctx.tips !== false
  if (tips) g.put(0, 0, '// map.wp: every workspace, what is open in it, and what is due', 'com')
  g.put(0, 1, !tips || (ctx.live && !ctx.hub) ? '' : '// drag a name to move a box, a window row onto a box to file it, empty space to pan', 'com')
  const { x: hx, y: hy, w: hw, h: hh } = hub
  const hcx = hx + hw / 2
  const joins: [number, number, string][] = []
  for (const [id, [bx, by]] of Object.entries(pos) as [WorkspaceId, [number, number]][]) {
    const c = wsCls(id)
    const H = h(id)
    const mx = bx + BW / 2
    if (by + H <= hy) {
      const yh = hy + 2
      const xe = mx < hcx ? hx : hx + hw - 1
      g.vline(mx, by + H - 1, yh, c)
      g.hline(Math.min(mx, xe), Math.max(mx, xe), yh, c)
      g.put(mx, yh, mx < xe ? '└' : '┘', c)
      joins.push([xe, yh, mx < xe ? '╟' : '╢'])
      g.put(mx, by + H - 1, '┬', c)
    } else if (by >= hy + hh) {
      if (Math.abs(mx - hcx) <= 1) {
        g.vline(hcx, hy + hh, by - 1, c, '┊')
        joins.push([hcx, hy + hh - 1, '╤'])
      } else {
        const yh = hy + 4
        const xe = mx < hcx ? hx : hx + hw - 1
        g.vline(mx, yh, by, c)
        g.hline(Math.min(mx, xe), Math.max(mx, xe), yh, c)
        g.put(mx, yh, mx < xe ? '┌' : '┐', c)
        joins.push([xe, yh, mx < xe ? '╟' : '╢'])
      }
      g.put(mx, by, '┴', c)
    } else {
      const row = clamp(hy + 3, by + 1, by + H - 2)
      if (bx + BW <= hx) {
        g.hline(bx + BW - 1, hx, row, c)
        g.put(bx + BW - 1, row, '┤', c)
        joins.push([hx, row, '╟'])
      } else if (bx >= hx + hw) {
        g.hline(hx + hw - 1, bx, row, c)
        g.put(bx, row, '├', c)
        joins.push([hx + hw - 1, row, '╢'])
      }
    }
  }

  for (const [id, [x, y]] of Object.entries(pos) as [WorkspaceId, [number, number]][]) {
    const i = wsIndex(data, id)
    const w = v.workspaces[i]
    if (!w) continue
    const c = wsCls(id)
    const H = h(id)
    const open = folds.includes(id)
    const rows = winRows(ctx, id)
    const keep = g.charAt(x + BW / 2, y)
    const keepB = g.charAt(x + BW / 2, y + H - 1)
    g.box(x, y, BW, H, c)
    g.put(x + BW / 2, y, keep === '┴' ? '┴' : '─', c)
    g.put(x + BW / 2, y + H - 1, keepB === '┬' ? '┬' : '─', c)
    g.put(x + 2, y, ` ${lc(w.name)} `, `${c} b`, `box:${id}`)
    const meta = ` ${about(w.windows)}${w.memGb.toFixed(1)}G `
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
    const ev = data.events.find((e) => e.ws === id)
    if (ev) {
      const tm = t12(ev.start)
      g.put(x + 2, y + 3, '◇', 'key')
      g.put(x + 4, y + 3, trunc(lc(ev.title), BW - 7 - len(tm)), 'key')
      g.put(x + BW - 2 - len(tm), y + 3, tm, 'num')
    }
    const closed = rows.filter((r) => r.status === 'CLOSED').length
    const open2 = wsTodos(ctx, id).filter((t) => !t.done).length
    g.put(x + 2, y + 4, `${rows.length} win · ${closed} closed · ${open2} to do`, 'dim')
    if (open) {
      rows.slice(0, MAX_ROWS).forEach((r, k) => {
        const a = ctx.live && !ctx.hub && r.status === 'OPEN' ? '' : `win:${r.ws}:${r.i}`
        const wy = y + 5 + k
        const live = r.status === 'OPEN'
        const word = winWord(ctx, r)
        g.put(x + 2, wy, ' '.repeat(BW - 4), '', a)
        g.put(x + 2, wy, r.status === 'CLOSED' ? '✕' : live ? '●' : '○', live ? c : 'dim', a)
        g.put(x + 4, wy, trunc(lc(r.app), 8), live ? 'key' : 'dim', a)
        g.put(x + 13, wy, trunc(lc(r.title), 12), live ? 'txt' : 'dim', a)
        g.put(x + BW - 2 - len(word), wy, word, r.status === 'CLOSED' ? 'hot' : live ? 'str' : 'dim', a)
      })
      if (rows.length > MAX_ROWS) g.put(x + 4, y + 5 + MAX_ROWS, `+${rows.length - MAX_ROWS} more`, 'lens', `box:${id}`)
    }
    g.put(x + 2, y + H - 2, wsState(w), 'dim')
    g.put(x + 12, y + H - 2, open ? '▾ windows' : '▸ windows', open ? 'lens on' : 'lens', `fold:${id}`)
    g.put(x + BW - 15, y + H - 2, '▸ open board', 'lens', `ws:${i}`)
  }

  // The Today hub: double lines, glowing.
  g.box(hx, hy, hw, hh, 'br', true)
  g.put(hx + 2, hy, ' today ', 'br b', 'hub')
  const date = ` ${lc(now.dateShort)} `
  g.put(hx + hw - 3 - len(date), hy, date, 'dim')
  const urg = urgentOpen(ctx).length
  const { done, total } = v.doneCount
  const left = v.todos.filter((t) => !t.done).length
  const evLeft = data.events.filter((e) => e.end > now.hour).length
  const unread = data.mail.filter((m) => isUnread(m)).length
  let x = hx + 2
  for (const [t, c] of [
    [`${left} to do`, 'num'], [' · ', 'dim'], [`${evLeft} event${evLeft === 1 ? "" : "s"}`, 'key'], [' · ', 'dim'], [`${unread} unread`, unread ? 'hot' : 'dim'],
  ] as [string, string][]) {
    g.put(x, hy + 1, t, c, 'go:today')
    x += len(t)
  }
  g.put(hx + 2, hy + 2, 'next', 'dim')
  g.put(hx + 7, hy + 2, next ? `◇ ${trunc(lc(next.title), 26)} ${t12(next.start)}` : emptyWord(ctx, 'week', noNext(data)), 'key')
  g.put(hx + 2, hy + 3, 'focus', v.focus.running ? 'br' : 'dim')
  g.put(hx + 8, hy + 3, trunc(lc(focusTarget(ctx)), 22), 'txt')
  if (v.focus.running) g.put(hx + hw - 2 - len(v.focus.left), hy + 3, v.focus.left, 'num')
  g.put(hx + 2, hy + 4, `${data.stats.freeHours.toFixed(1)}h free · ${urg} urgent · ${done}/${total} done`, 'dim')
  g.put(hx + 2, hy + 5, '▸ open today', 'lens', 'go:today')
  g.put(hx + 16, hy + 5, v.focus.running ? '▸ stop focus' : '▸ start focus', 'lens', 'focus')
  for (const [jx, jy, ch] of joins) g.put(jx, jy, ch, 'br')
  return g.lines()
}

/** Phones: the same boxes stacked, with horizontal rules only (no vertical lines to break at 40 px rows). */
export function mapNarrow(ctx: Ctx): Line[] {
  const W = 40
  const v = ctx.view
  const data = ctx.state.data
  const now = nowOf(data)
  const next = nextEvent(data)
  const evLeft = data.events.filter((e) => e.end > now.hour).length
  const L: Line[] = [ln(s('// map.wp: workspaces and what is due', 'com tip')), blank()]
  const rule = (lead: string, name: string, nc: string, na: string, meta: string, c: string, fill: string) =>
    ln(s(lead, c), s(name, nc, na), s(fill.repeat(Math.max(2, W - len(lead) - len(name) - len(meta) - 2)), c), s(meta, 'dim'), s(fill.repeat(2), c))
  const urg = urgentOpen(ctx).length
  L.push(rule('══', ' today ', 'br b', 'go:today', ` ${lc(now.dateShort)} `, 'br', '═'))
  L.push(ln(s(`${v.todos.filter((t) => !t.done).length} to do`, 'num', 'go:today'), s(' · ', 'dim'), s(`${evLeft} event${evLeft === 1 ? '' : 's'}`, 'key', 'go:today'), s(' · ', 'dim'), s(`${data.mail.filter((m) => isUnread(m)).length} unread`, 'hot', 'go:today')))
  L.push(ln(s(`${data.stats.freeHours.toFixed(1)}h free`, 'str'), s('  · ', 'dim'), s(`${urg} urgent`, urg ? 'hot' : 'dim'), s(' · ', 'dim'), s(`${v.doneCount.done}/${v.doneCount.total} done`, 'num')))
  L.push(ln(s('next ', 'dim'), s(next ? `◇ ${trunc(lc(next.title), 26)} ${t12(next.start)}` : emptyWord(ctx, 'week', noNext(data)), 'key')))
  L.push(ln(s('focus ', v.focus.running ? 'br' : 'dim'), s(trunc(lc(focusTarget(ctx)), 26), 'txt'), s(v.focus.running ? ` ${v.focus.left}` : '', 'num')))
  L.push(ln(s('▸ open today', 'lens', 'go:today'), s('   '), s(v.focus.running ? '▸ stop focus' : '▸ start focus', 'lens', 'focus')))
  for (const w of v.workspaces) {
    const i = wsIndex(data, w.id)
    const c = wsCls(w.id)
    const open = ctx.ui.folds.includes(w.id)
    L.push(blank())
    L.push(rule('──', ` ${lc(w.name)} `, `${c} b`, `box:${w.id}`, ` ${about(w.windows)}${w.memGb.toFixed(1)}G `, c, '─'))
    for (const t of wsTodos(ctx, w.id).slice(0, 2)) {
      const a = `todo:${t.id}`
      const when = lc(t.when)
      L.push(ln(s(t.urgent ? '!' : '▪', t.urgent ? 'hot' : c, a), s(' ', '', a), ...padded(trunc(lc(t.text), W - 4 - len(when)), W - 2 - len(when), t.done ? 'txt done' : 'txt', a), s(when, 'num', a)))
    }
    const ev = data.events.find((e) => e.ws === w.id)
    if (ev) L.push(ln(s('◇ ', 'key'), s(pad(trunc(lc(ev.title), W - 11), W - 2 - len(t12(ev.start))), 'key'), s(t12(ev.start), 'num')))
    const rows = winRows(ctx, w.id)
    L.push(ln(s(`${rows.length} win · ${rows.filter((r) => r.status === 'CLOSED').length} closed · ${wsTodos(ctx, w.id).filter((t) => !t.done).length} to do`, 'dim')))
    if (open) {
      for (const r of rows.slice(0, MAX_ROWS)) {
        const a = ctx.live && !ctx.hub && r.status === 'OPEN' ? '' : `win:${r.ws}:${r.i}`
        const live = r.status === 'OPEN'
        L.push(ln(s(r.status === 'CLOSED' ? '✕ ' : live ? '● ' : '○ ', live ? c : 'dim', a), s(pad(lc(r.app), 9), live ? 'key' : 'dim', a), s(pad(trunc(lc(r.title), 14), 15), live ? 'txt' : 'dim', a), s(winWord(ctx, r), r.status === 'CLOSED' ? 'hot' : live ? 'str' : 'dim', a)))
      }
      if (rows.length > MAX_ROWS) L.push(ln(s(`+${rows.length - MAX_ROWS} more`, 'lens', `box:${w.id}`)))
    }
    L.push(ln(s(pad(wsState(w), 11), 'dim'), s(open ? '▾ windows' : '▸ windows', open ? 'lens on' : 'lens', `fold:${w.id}`), s('    '), s('▸ open board', 'lens', `ws:${i}`)))
  }
  return L
}

// ---- stats.json: the Map's panels as blocks of one JSON object

const dayLabel = (now: number, back: number) => {
  const d = new Date(now)
  d.setDate(d.getDate() - back)
  return `${lc(d.toLocaleString('en-US', { month: 'short' }))} ${d.getDate()}`
}

export function stats(ctx: Ctx): Line[] {
  const v = ctx.view
  const data = ctx.state.data
  const p = ctx.ui.panels
  const x = ctx.ui.x
  const W = ctx.cols?.side ?? 42
  const tight = W < 42
  const np = v.nowPlaying
  const needs = repliesWaiting(ctx)
  const fyi = data.mail.filter((m) => !m.needsReply).length
  const comma = (on: boolean) => s(on ? ',' : '', 'punc')
  const close = (id: string) => lensRow('  ', [s('▸ ✕ close', 'lens', `panel:${id}:off`)])
  type Block = (more: boolean) => Line[]
  const blocks: Block[] = []
  if (p.stats) {
    blocks.push((more) => [
      close('stats'),
      ln(s('  '), s('"freeTime"', 'key'), s(': ', 'punc'), s(`"${data.stats.freeHours.toFixed(1)}h"`, 'str'), s(',', 'punc')),
      ln(s('  '), s('"done"', 'key'), s(': ', 'punc'), s(`"${v.doneCount.done}/${v.doneCount.total}"`, 'str'), s(',', 'punc')),
      ln(s('  '), ...tight ? [] : [s('"inbox"', 'key'), s(': { ', 'punc')], s('"needsReply"', 'key'), s(': ', 'punc'), s(String(needs), 'num', 'go:inbox'), s(', ', 'punc'), s('"fyi"', 'key'), s(': ', 'punc'), s(String(fyi), 'num'), s(tight ? '' : ' }', 'punc'), comma(more)),
    ])
    blocks.push((more) => {
      const L: Line[] = [ln(s('  '), s('"memory"', 'key'), s(': {', 'punc'))]
      v.workspaces.forEach((w, i) => {
        L.push(ln(s('    '), s(pad(`"${w.id}"`, 14), wsCls(w.id), `ws:${i}`), s(': ', 'punc'), s(bar(w.memGb / Math.max(1, data.memBudgetGb), 10), wsCls(w.id)), s(` ${about(w.windows)}${w.memGb.toFixed(1)}G`, 'num')))
      })
      L.push(ln(s('  }', 'punc'), comma(more)), ...ctx.live ? [] : [ln(s('  '), s('▸ park prep, hide 2 windows', 'lens', 'parkPrep'))])
      return L
    })
  }
  if (p.tokens) {
    blocks.push((more) => {
      const month = ctx.live ? data.tokens30d : undefined
      const shown = month?.slice(-x.tokRange)
      const days = shown ? shown.map((y) => y.k) : tokenDays(x.tokRange, data.tokens14d, ctx.live)
      const pick = x.tokDay !== null && x.tokDay < days.length ? x.tokDay : null
      const back = (i: number) => days.length - 1 - i
      const L: Line[] = [
        lensRow('  ', [...(ctx.live && !month ? [7, 14] : [7, 14, 30]).map((r) => s(`▸ ${r}d`, x.tokRange === r ? 'lens on' : 'lens', `tokrange:${r}`)), s('▸ ✕ close', 'lens', 'panel:tokens:off')]),
        ln(s('  '), s('"tokens"', 'key'), s(': ', 'punc'), s(String(Math.round(data.tokensTodayK * 1000)), 'num', 'go:models'), comma(more), s(`   // cap ${ctx.state.capK * 1000}`, 'com')),
        ln(s(`  // ${tight ? '' : 'tokens '}per day, ${x.tokRange} days. pick a day`, 'com')),
        ln(s('  // ', 'com'), ...days.map((k, i) => s('▁▂▃▄▅▆▇█'[Math.min(7, Math.floor((k / Math.max(1e-9, ...days)) * 7.999))], i === pick ? 'br' : i === days.length - 1 ? 'num' : 'dim', `tokday:${i}`)), s(`  ${pick === null ? `today ${data.stats.tokensToday}` : `${dayLabel(data.now, back(pick))} ${days[pick].toFixed(1)}K`}`, 'com')),
      ]
      const total = pick === null ? data.tokensTodayK : days[pick]
      const jobs = !ctx.live ? tokensByJob(total, data.runs) : shown?.[pick ?? shown.length - 1]?.jobs ?? []
      if (!ctx.live || jobs.length) {
        L.push(ln(s('  // by job', 'com')))
        for (const j of jobs) L.push(ln(s('  //   ', 'com'), s(pad(lc(j.job), 15), 'txt', '', `job:${j.job}`), s(`${j.k.toFixed(1)}K`, 'num')))
      }
      return L
    })
  }
  if (p.playing) {
    blocks.push((more) => {
      if (x.spotify !== 'on') {
        return [
          close('playing'),
          ln(s('  '), s('"nowPlaying"', 'key'), s(': ', 'punc'), s('null', 'num'), comma(more), s(x.spotify === 'off' ? '   // spotify is not running' : '   // nothing playing', 'com')),
          ln(s('  '), s(x.spotify === 'off' ? '▸ open spotify' : '▸ play', 'lens', x.spotify === 'off' ? 'spotify' : 'spotifyOn')),
        ]
      }
      return [
        close('playing'),
        ln(s('  '), s('"nowPlaying"', 'key'), s(': {', 'punc')),
        ln(s('    '), s('"track"', 'key'), s(': ', 'punc'), s(`"${np.title}"`, 'str'), s(',', 'punc')),
        ln(s('    '), s('"artist"', 'key'), s(': ', 'punc'), s(`"${np.artist} · ${np.album}"`, 'str'), s(',', 'punc')),
        ln(s('    '), s('"progress"', 'key'), s(': ', 'punc'), s(`"${mm(np.pos)} ${asciiBar(np.progress, Math.max(4, Math.min(10, W - 32)), '█', '░')} ${mm(np.length)}"`, 'str')),
        ln(s('    '), s('▸ prev', 'lens', 'prev'), s('  '), s(np.playing ? '▸ pause' : '▸ play', 'lens', 'play'), s('  '), s('▸ next', 'lens', 'next'), s('  '), s(tight ? '▸ spotify' : '▸ open spotify', 'lens', 'spotify')),
        ...ctx.live ? [] : [ln(s('    '), s('▸ stop', 'lens', 'spotifyIdle'), s('  '), s('▸ quit spotify', 'lens', 'spotifyOff'))],
        ln(s('  }', 'punc'), comma(more)),
      ]
    })
  }
  if (p.status) {
    const st = (name: string) => data.status.find((y) => y.name === name)
    const down = x.down
    const rows: { k: string; ok: boolean; detail: string; a: string; id?: string }[] = [
      { k: 'gmail', ok: !down && !!st('Google sync')?.ok, detail: down ? 'backend down' : ctx.live ? st('Google sync')?.detail ?? '' : `synced ${st('Google sync')?.detail}`, a: 'go:inbox' },
      { k: 'calendar', ok: !down && !!st('Google sync')?.ok, detail: down ? 'backend down' : ctx.live ? st('Google sync')?.detail ?? '' : `synced ${st('Google sync')?.detail}`, a: 'go:calendar' },
      { k: 'windows', ok: !down && !!st('Hammerspoon')?.ok, detail: down ? 'backend down' : st('Hammerspoon')?.detail ?? '', a: 'go:workspaces' },
      { k: 'chrome', ok: !down && !!st('Chrome extension')?.ok, detail: down ? 'backend down' : st('Chrome extension')?.detail ?? '', a: 'go:workspaces' },
      { k: 'model', ok: !down && !!st(ctx.live ? 'Model' : 'Ollama')?.ok, detail: down ? 'backend down' : ctx.live ? st('Model')?.detail ?? '' : `ollama ${st('Ollama')?.detail}`, a: 'go:models', id: 'status:Ollama' },
    ]
    blocks.push((more) => [
      close('status'),
      ln(s('  '), s('"status"', 'key'), s(': {', 'punc'), s('   // no probes', 'com tip')),
      ...rows.map((r): Line => ({
        ...ln(s('    '), s(pad(`"${r.k}"`, 12), 'key', r.a), s(': ', 'punc'), s(r.ok ? '✓ ' : '✗ ', r.ok ? 'str' : 'hot', r.a), s(trunc(lc(r.detail), Math.min(24, W - 20)), r.ok ? 'txt' : 'hot', r.a)),
        id: r.id,
      })),
      ...!ctx.live || (ctx.hub && ctx.more) ? [ln(s('    '), s('▸ refresh windows, flips spaces', 'lens', 'sweep'))] : [],
      ln(s('  }', 'punc'), comma(more)),
    ])
  }
  if (p.log) {
    blocks.push((more) => {
      const last = data.runs.slice(0, 6)
      return [
        close('log'),
        ln(s('  '), s('"log"', 'key'), s(': [', 'punc'), s('   // the last 6 runs', 'com tip')),
        ...last.map((r, i) => ln(s('    '), s(`"${trunc(`${lc(r.time)} ${lc(r.job)} ${lc(r.via)} ${lc(r.tokens)}`, Math.min(36, W - 7))}"`, 'str'), s(i < last.length - 1 ? ',' : '', 'punc'))),
        ln(s('  ]', 'punc'), comma(more)),
      ]
    })
  }
  const L: Line[] = [ln(s(tight ? '// from SQLite, no model calls' : '// stats.json: from SQLite, no model calls', 'com tip')), ln(s('{', 'punc'))]
  blocks.forEach((b, i) => L.push(...b(i < blocks.length - 1)))
  if (!blocks.length) L.push(ln(s('  // every panel is off: control panel [+]', 'com')))
  L.push(ln(s('}', 'punc')))
  return L
}

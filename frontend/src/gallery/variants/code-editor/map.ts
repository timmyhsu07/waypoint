// Code editor direction: map.wp, the colored ASCII box diagram, and stats.json beside it (the Map's panels:
// Stats, Tokens, Now playing, Status, Log, each a block of the JSON that the Control Panel turns on and off).
// A box's "▸ windows" unfolds its window rows (code folding); folded, the map is the Style 1 draft as it was.

import { asciiBar } from '../../demo'
import { EVENTS, MAIL, MEM_BUDGET_GB, NOW, STATS, STATUS, TOKENS_14D, TOKENS_TODAY_K, WORKSPACES, type WorkspaceId } from '../../sample'
import {
  Grid,
  NEXT_EVENT,
  bar,
  blank,
  focusTarget,
  lc,
  len,
  ln,
  mm,
  pad,
  padded,
  repliesWaiting,
  s,
  spark,
  t12,
  trunc,
  urgentOpen,
  wsCls,
  wsIndex,
  wsState,
  wsTodos,
  type Ctx,
  type Line,
} from './lib'

export const MAP_W = 86
const BW = 38
/** One blank line under the comments (the draft had two), so the map shows more at 900 px tall. */
const TOP = 3

export function boxHeight(id: WorkspaceId, folds: WorkspaceId[]): number {
  return 7 + (folds.includes(id) ? WORKSPACES[wsIndex(id)].windows.length : 0)
}

/** Where everything sits; unfolded boxes grow and push the rows below them down. */
export function mapLayout(folds: WorkspaceId[] = []) {
  const h = (id: WorkspaceId) => boxHeight(id, folds)
  const topH = Math.max(h('research'), h('academic'))
  const hub = { x: 24, y: TOP + topH + 2, w: 38, h: 7 }
  const botY = hub.y + 9
  const botH = Math.max(h('internships'), h('realtorch'))
  const pos: Record<WorkspaceId, [number, number]> = {
    research: [1, TOP],
    academic: [47, TOP],
    internships: [1, botY],
    realtorch: [47, botY],
    prep: [24, botY + botH],
  }
  return { hub, pos, h, height: botY + botH + h('prep') }
}

export function mapWide(ctx: Ctx): Line[] {
  const folds = ctx.ui.folds
  const { hub, pos, h, height } = mapLayout(folds)
  const g = new Grid(MAP_W, height)
  const v = ctx.view
  g.put(0, 0, '// map.wp: every workspace, what is open in it, and what is due', 'com')
  g.put(0, 1, '// click a name to open the workspace, a row to mark it done', 'com')
  const { x: hx, y: hy, w: hw, h: hh } = hub
  const cx = hx + hw / 2
  const lx = 1 + BW / 2
  const rx = 47 + BW / 2
  const conn: [WorkspaceId, number, number, number, number][] = [
    ['research', lx, TOP + h('research') - 1, hy + 2, hx],
    ['academic', rx, TOP + h('academic') - 1, hy + 2, hx + hw - 1],
    ['internships', lx, pos.internships[1], hy + 4, hx],
    ['realtorch', rx, pos.realtorch[1], hy + 4, hx + hw - 1],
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
    const H = h(id)
    const open = folds.includes(id)
    g.box(x, y, BW, H, c)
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
      g.put(x + 2, y + 3, '◇', 'key')
      g.put(x + 4, y + 3, trunc(lc(ev.title), BW - 7 - len(tm)), 'key')
      g.put(x + BW - 2 - len(tm), y + 3, tm, 'num')
    }
    if (open) {
      w.windows.forEach((win, k) => {
        const a = `flip:${id}:${win.index}`
        const live = win.mode === 'live'
        const word = live ? 'live' : 'asleep'
        const wy = y + 4 + k
        g.put(x + 2, wy, ' '.repeat(BW - 4), '', a)
        g.put(x + 2, wy, live ? '●' : '○', live ? c : 'dim', a)
        g.put(x + 4, wy, lc(win.app), live ? 'key' : 'dim', a)
        g.put(x + 14, wy, trunc(lc(win.title), 14), live ? 'txt' : 'dim', a)
        g.put(x + BW - 2 - len(word), wy, word, live ? 'str' : 'dim', a)
      })
    }
    g.put(x + 2, y + H - 2, wsState(w), 'dim')
    g.put(x + 12, y + H - 2, open ? '▾ windows' : '▸ windows', open ? 'lens on' : 'lens', `fold:${id}`)
    g.put(x + BW - 15, y + H - 2, '▸ open board', 'lens', `ws:${i}`)
    g.put(x + BW / 2, y < hy ? y + H - 1 : y, y < hy ? '┬' : '┴', c)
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
export function mapNarrow(ctx: Ctx): Line[] {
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
    const open = ctx.ui.folds.includes(w.id)
    L.push(blank())
    L.push(rule('──', ` ${lc(w.name)} `, `${c} b`, `ws:${i}`, ` ${w.windows.length} win · ${w.memGb.toFixed(1)}G `, c, '─'))
    for (const t of wsTodos(ctx, w.id).slice(0, 2)) {
      const a = `todo:${t.id}`
      const when = lc(t.when)
      L.push(ln(s(t.urgent ? '!' : '▪', t.urgent ? 'hot' : c, a), s(' ', '', a), ...padded(trunc(lc(t.text), W - 4 - len(when)), W - 2 - len(when), t.done ? 'txt done' : 'txt', a), s(when, 'num', a)))
    }
    const ev = EVENTS.find((e) => e.ws === w.id)
    if (ev) L.push(ln(s('◇ ', 'key'), s(pad(trunc(lc(ev.title), W - 11), W - 2 - len(t12(ev.start))), 'key'), s(t12(ev.start), 'num')))
    if (open) {
      for (const win of w.windows) {
        const a = `flip:${w.id}:${win.index}`
        const live = win.mode === 'live'
        L.push(ln(s(live ? '● ' : '○ ', live ? c : 'dim', a), s(pad(lc(win.app), 10), live ? 'key' : 'dim', a), s(pad(trunc(lc(win.title), 18), 20), live ? 'txt' : 'dim', a), s(live ? 'live' : 'asleep', live ? 'str' : 'dim', a)))
      }
    }
    L.push(ln(s(pad(wsState(w), 11), 'dim'), s(open ? '▾ windows' : '▸ windows', open ? 'lens on' : 'lens', `fold:${w.id}`), s('    '), s('▸ open board', 'lens', `ws:${i}`)))
  }
  return L
}

// ---- stats.json: the Map's panels as blocks of one JSON object

const STATUS_KEY: Record<string, string> = {
  Backend: 'backend', Hammerspoon: 'hammerspoon', 'Chrome extension': 'extension', 'Google sync': 'googleSync', 'Notes git': 'notesGit', Ollama: 'ollama',
}

export function stats(ctx: Ctx): Line[] {
  const v = ctx.view
  const p = ctx.ui.panels
  const np = v.nowPlaying
  const needs = repliesWaiting(ctx)
  const fyi = MAIL.filter((m) => !m.needsReply).length
  const sp = spark(TOKENS_14D)
  const comma = (on: boolean) => s(on ? ',' : '', 'punc')
  type Block = (more: boolean) => Line[]
  const blocks: Block[] = []
  if (p.stats) {
    blocks.push((more) => [
      ln(s('  '), s('"freeTime"', 'key'), s(': ', 'punc'), s(`"${STATS.freeHours.toFixed(1)}h"`, 'str'), s(',', 'punc')),
      ln(s('  '), s('"done"', 'key'), s(': ', 'punc'), s(`"${v.doneCount.done}/${v.doneCount.total}"`, 'str'), s(',', 'punc')),
      ln(s('  '), s('"inbox"', 'key'), s(': { ', 'punc'), s('"needsReply"', 'key'), s(': ', 'punc'), s(String(needs), 'num', 'go:inbox'), s(', ', 'punc'), s('"fyi"', 'key'), s(': ', 'punc'), s(String(fyi), 'num'), s(' }', 'punc'), comma(more)),
    ])
  }
  if (p.tokens) {
    blocks.push((more) => [
      ln(s('  '), s('"tokens"', 'key'), s(': ', 'punc'), s(String(Math.round(TOKENS_TODAY_K * 1000)), 'num', 'go:models'), comma(more), s(`   // cap ${ctx.state.capK * 1000}, pro first`, 'com')),
      ln(s('  // tokens per day, 14 days', 'com')),
      ln(s('  // ', 'com'), s(sp.slice(0, -1), 'dim'), s(sp.slice(-1), 'num'), s(`  today ${STATS.tokensToday}`, 'com')),
    ])
  }
  if (p.stats) {
    blocks.push((more) => {
      const L: Line[] = [ln(s('  '), s('"memory"', 'key'), s(': {', 'punc'))]
      v.workspaces.forEach((w, i) => {
        L.push(ln(s('    '), s(pad(`"${w.id}"`, 14), wsCls(w.id), `ws:${i}`), s(': ', 'punc'), s(bar(w.memGb / MEM_BUDGET_GB, 10), wsCls(w.id)), s(` ${w.memGb.toFixed(1)}G`, 'num')))
      })
      L.push(ln(s('  }', 'punc'), comma(more)), ln(s('  '), s('▸ park prep, sleep 2 windows', 'lens', 'parkPrep')))
      return L
    })
  }
  if (p.playing) {
    blocks.push((more) => [
      ln(s('  '), s('"nowPlaying"', 'key'), s(': {', 'punc')),
      ln(s('    '), s('"track"', 'key'), s(': ', 'punc'), s(`"${np.title}"`, 'str'), s(',', 'punc')),
      ln(s('    '), s('"artist"', 'key'), s(': ', 'punc'), s(`"${np.artist} · ${np.album}"`, 'str'), s(',', 'punc')),
      ln(s('    '), s('"progress"', 'key'), s(': ', 'punc'), s(`"${mm(np.pos)} ${asciiBar(np.progress, 10, '█', '░')} ${mm(np.length)}"`, 'str')),
      ln(s('    '), s('▸ prev', 'lens', 'prev'), s('  '), s(np.playing ? '▸ pause' : '▸ play', 'lens', 'play'), s('  '), s('▸ next', 'lens', 'next'), s('  '), s('▸ open spotify', 'lens', 'spotify')),
      ln(s('  }', 'punc'), comma(more)),
    ])
  }
  if (p.status) {
    blocks.push((more) => [
      ln(s('  '), s('"status"', 'key'), s(': {', 'punc'), s('   // what it knows, no probes', 'com')),
      ...STATUS.map((x): Line => ({
        ...ln(
          s('    '), s(pad(`"${STATUS_KEY[x.name] ?? x.name}"`, 14), 'key'), s(': ', 'punc'),
          s(x.ok ? '✓ ' : '✗ ', x.ok ? 'str' : 'hot', x.ok ? '' : 'go:models'), s(trunc(lc(x.detail), 21), x.ok ? 'txt' : 'hot', x.ok ? '' : 'go:models'),
        ),
        id: `status:${x.name}`,
      })),
      ln(s('  }', 'punc'), comma(more)),
    ])
  }
  if (p.log) {
    blocks.push((more) => {
      const last = ctx.state.log.slice(0, 5)
      return [
        ln(s('  '), s('"log"', 'key'), s(': [', 'punc')),
        ...last.map((e, i) => ln(s('    '), s(`"${trunc(`${lc(e.time)} ${lc(e.verb)} ${lc(e.what)}`, 34)}"`, 'str'), s(i < last.length - 1 ? ',' : '', 'punc'))),
        ln(s('  ]', 'punc'), comma(more)),
      ]
    })
  }
  const L: Line[] = [ln(s('// stats.json: from SQLite, no model calls', 'com')), ln(s('{', 'punc'))]
  blocks.forEach((b, i) => L.push(...b(i < blocks.length - 1)))
  if (!blocks.length) L.push(ln(s('  // every panel is off: control panel [+]', 'com')))
  L.push(ln(s('}', 'punc')))
  return L
}

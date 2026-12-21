// Code editor direction: every page other than the map as a real file of its type, with the live state woven
// in: today.md (front matter, to dos, deadlines), research.ws (YAML), inbox.mbox and m1.eml, week.ics,
// prep.test.py (reviews as tests, CodeLens "▸ review" like "Run test"), a note's markdown, models.toml, and
// terminal output beside them (waypoint day, waypoint ls, coverage.txt, the notes tree, runs.log).

import {
  ACCOUNTS,
  BACKLINKS,
  COOLDOWNS,
  EVENTS,
  FREE,
  MEM_BUDGET_GB,
  NOTES,
  NOW,
  PATTERNS,
  PREP_SYNC,
  RUNS,
  STATS,
  STORY_CHECK,
  TOKENS_14D,
  TOKENS_TODAY_K,
  WEEK,
  WEEK_DAYS,
  WS_LINKS,
  type WorkspaceId,
} from '../../sample'
import {
  NEXT_EVENT,
  bar,
  blank,
  changes,
  focusTarget,
  key,
  lc,
  len,
  lensRow,
  ln,
  marked,
  pad,
  padded,
  prose,
  s,
  spark,
  stateGlyph,
  t12,
  t12c,
  trunc,
  untilNext,
  urgentOpen,
  wsCls,
  type Ctx,
  type Line,
  type Seg,
} from './lib'
import { changedLines, linkedTodos, noteFile, noteTree, noteWs, parseMd, weekTodos, wikiParts } from './notes'

const anchor = (l: Line, id: string): Line => ({ ...l, id })

// ---- today.md and `waypoint day`

function timerSeg(ctx: Ctx, t: Ctx['view']['todos'][number]): Seg {
  const f = ctx.view.focus
  if (f.running && f.what === t.text) return s(`⏱ ${f.left}`, 'br', 'focus')
  return t.done ? s('') : s('▸ timer', 'lens', `timer:${t.id}`)
}

export function today(ctx: Ctx): Line[] {
  const v = ctx.view
  const n = ctx.narrow
  const urg = urgentOpen(ctx).length
  const f = v.focus
  const L: Line[] = [
    ln(s('---', 'faint')),
    ln(s('date', 'key'), s(': ', 'punc'), s(NOW.iso, 'num'), s(`   # ${lc(NOW.weekday)}, ${lc(NOW.weekLabel)}`, 'com')),
    ln(s('free', 'key'), s(': ', 'punc'), s(`${STATS.freeHours.toFixed(1)}h`, 'str'), s('   '), s('done', 'key'), s(': ', 'punc'), s(`${v.doneCount.done}/${v.doneCount.total}`, 'num'), s('   '), s('urgent', 'key'), s(': ', 'punc'), s(String(urg), urg ? 'hot' : 'num')),
    ln(s('---', 'faint')),
    ln(s('# ', 'kw'), s(lc(NOW.dateLong), 'br b')),
    prose(`> next: ${lc(NEXT_EVENT.title)} at ${t12(NEXT_EVENT.start)}, in ${untilNext()}`, 'com'),
    lensRow('', [s(f.running ? '▸ stop focus' : '▸ start focus', 'lens', 'focus'), s(f.running ? `${f.left} left` : '25 min', 'dim')]),
    ln(s('> ', 'com'), s('focus: ', f.running ? 'br' : 'com'), s(lc(focusTarget(ctx)), f.running ? 'br' : 'txt'), s(f.running ? `  ⏱ ${f.left}` : '', 'num')),
    blank(),
    ln(s('## ', 'kw'), s('to do', 'fn'), s(n ? '' : '   // by priority. the box marks it done, ▸ timer starts focus on it', 'com')),
  ]
  for (const t of v.todos) {
    const a = `todo:${t.id}`
    const head = [s('- ', '', a), s(t.done ? '[x]' : '[ ]', 'fn', a), s(' ', '', a)]
    const cls = t.done ? 'txt done' : 'txt'
    const row = n
      ? ln(...head, ...padded(trunc(lc(t.text), 19), 20, cls, a), s(pad(lc(t.when), 6), 'dim', a), s(t.urgent ? '! ' : '  ', 'hot', a), timerSeg(ctx, t))
      : ln(...head, ...padded(trunc(lc(t.text), 28), 30, cls, a), s(pad('#' + t.ws, 13), wsCls(t.ws), a), s(pad(t.length, 5), 'num', a), s(pad(lc(t.when), 9), 'dim', a), s(t.urgent ? '!' : ' ', 'hot', a), s('  '), timerSeg(ctx, t))
    L.push(anchor(marked(row, changes.todo(ctx.state, t.id)), a))
  }
  L.push({ s: [s('+ ', 'dim')], slot: 'addTodo' })
  L.push(prose('// title #workspace day length, then ! high or ~ low. press A to type here', 'com'), prose('// "read paper #research fri 90m !"  days: fri, tmrw, 12.15  lengths: 90m, 1.5h', 'com'))
  L.push(blank(), ln(s('## ', 'kw'), s('deadlines this week', 'fn')))
  for (const e of WEEK.filter((x) => x.kind === 'deadline')) {
    L.push(ln(s('- ', 'punc'), s('◆ ', 'hot'), s(pad(lc(WEEK_DAYS[e.day].slice(0, 3)), 5), 'dim'), s(pad(lc(e.title), n ? 20 : 24), 'txt'), s(t12(e.start), 'num'), s(n ? '' : `  @${e.ws}`, wsCls(e.ws))))
  }
  return L
}

/** The day, 8 AM to 10 PM: busy and free hours, labels on the first hour of each block, now at 5:20 PM. */
export function day(ctx: Ctx): Line[] {
  const n = ctx.narrow
  const cells = n ? 6 : 12
  const L: Line[] = [ln(s('$ waypoint day --today', 'fn')), ln(s(`  ${lc(NOW.dateShort)} · 8 am to 10 pm`, 'com'))]
  for (let h = 8; h < 22; h++) {
    const nowRow = h === Math.floor(NOW.hour)
    const segs: Seg[] = [s(t12c(h).padStart(5) + ' ', nowRow ? 'hot' : 'dim'), s('┊ ', 'faint')]
    const ev = EVENTS.find((e) => (e.start <= h + 0.5 && h + 0.5 < e.end) || (h <= e.start && e.start < h + 1))
    const fr = FREE.find((f) => f.start <= h + 0.5 && h + 0.5 < f.end)
    if (ev) {
      segs.push(s('█'.repeat(cells), wsCls(ev.ws)))
      const first = h <= ev.start && ev.start < h + 1
      const one = ev.end <= h + 1
      if (first) segs.push(s(`  ${lc(ev.title)}${one ? ` ${t12(ev.start)}` : ''}`, wsCls(ev.ws), '', `event:${ev.title}`))
      else if (h - 1 <= ev.start && ev.start < h) segs.push(s(`  ${t12(ev.start)} to ${t12(ev.end)}`, 'dim'))
    } else if (fr) {
      segs.push(s('░'.repeat(cells), 'faint'))
      if (!(fr.start <= h - 0.5 && h - 0.5 < fr.end)) segs.push(s(`  free ${t12(fr.start)} to ${t12(fr.end)}`, 'dim'))
    } else segs.push(s('·'.repeat(cells), 'faint'))
    if (nowRow) segs.push(s(`  ◀ now ${lc(NOW.time)}`, 'hot'))
    L.push({ s: segs, wrap: n })
  }
  const blocks = FREE.length
  L.push(blank(), ln(s(`// █ busy  ░ free  · ${STATS.freeHours.toFixed(1)}h free in ${blocks} blocks`, 'com')))
  L.push(blank(), ln(s('$ waypoint next', 'fn')), ln(s('◇ ', 'key'), s(lc(NEXT_EVENT.title), 'key', 'go:calendar'), s(`  ${t12(NEXT_EVENT.start)}, in ${untilNext()}`, 'num')))
  return L
}

// ---- <workspace>.ws and `waypoint ls`

const MODES = [['close', 'close'], ['sleep', 'sleep'], ['live', 'live']] as const

export function wsDoc(ctx: Ctx): Line[] {
  const v = ctx.view
  const w = v.workspace
  const st = ctx.state
  const c = wsCls(w.id)
  const n = ctx.narrow
  const L: Line[] = [
    ln(s('# ', 'com'), s(`${w.id}.ws`, `${c} b`), s(`  ·  ${lc(w.sub)}`, 'com')),
    lensRow('', [
      s('▸ open all', 'lens', 'openAll'), s('▸ close…', ctx.ui.closing ? 'lens on' : 'lens', 'closeWs'), s('▸ save tabs', 'lens', 'saveTabs'),
      s('▸ add last window', 'lens', 'addLast'), !n && s('▸ file front window here', 'lens', 'fileHere'), !n && s('▸ park', 'lens', 'park'),
    ]),
  ]
  if (n) L.push(lensRow('', [s('▸ file front window here', 'lens', 'fileHere'), s('▸ park', 'lens', 'park')]))
  if (ctx.ui.closing) L.push({ s: [s('close_note', 'key'), s(': ', 'punc')], slot: 'closeNote' })
  L.push(
    ln(s('name', 'key'), s(': ', 'punc'), s(lc(w.name), 'str')),
    ln(s('state', 'key'), s(': ', 'punc'), s(pad(`${stateGlyph(w)} ${lc(w.state)}`, 10), 'str'), s(`# ${w.live} live · ${w.windows.length - w.live} asleep`, 'com')),
    ln(s('memory', 'key'), s(': ', 'punc'), s(pad(`${w.memGb.toFixed(1)}G`, 6), 'num'), s(bar(w.memShare, n ? 10 : 20), c), s(`  # of the ${MEM_BUDGET_GB}G budget`, 'com')),
  )
  const note = st.wsLeftOff[w.id]
  if (note) L.push(marked(ln(s('last_close', 'key'), s(': ', 'punc'), s(`"${note}"`, 'str'), s(`   # ${lc(NOW.time)}`, 'com')), 'add'))

  L.push(blank(), ln(s('windows', 'key'), s(':', 'punc'), s(n ? '' : '   # ▸ sleep or ▸ wake one; close… sleeps them all', 'com')))
  for (const win of w.windows) {
    const live = win.mode === 'live'
    const a = `flip:${w.id}:${win.index}`
    const flip = s(live ? '▸ sleep' : '▸ wake', 'lens', a)
    const mode = s(pad(live ? 'live' : 'asleep', 8), live ? 'num' : 'dim')
    const row = n
      ? ln(s('  - ', 'punc'), s(pad(trunc(lc(win.title), 16), 17), 'str'), mode, flip)
      : ln(s('  - ', 'punc'), s('app', 'key'), s(': ', 'punc'), s(pad(`"${lc(win.app)}"`, 12), 'str'), s('title', 'key'), s(': ', 'punc'), s(pad(`"${lc(win.title)}"`, 22), 'str'), s('mode', 'key'), s(': ', 'punc'), mode, s(pad(`${win.memGb.toFixed(2)}G`, 8), 'num'), flip)
    L.push(marked(row, changes.window(st, w.id, win.index)))
  }

  L.push(blank(), ln(s('tabs', 'key'), s(':', 'punc'), s(n ? '' : '   # saved chrome tabs, and what close… does with each', 'com')))
  for (const t of v.tabs) {
    const opts: Seg[] = MODES.flatMap(([m, label], i) => {
      const on = t.mode === m
      return [s(i ? ' ' : ''), s(on ? `[${label}]` : ` ${label} `, on ? 'br' : 'dim', `tab:${w.id}:${t.index}:${m}`)]
    })
    const mk = changes.tab(st, w.id, t.index)
    if (n) {
      L.push(marked(ln(s('  - ', 'punc'), s(`"${trunc(lc(t.title), 30)}"`, 'str')), mk))
      L.push(marked(ln(s('    on_close', 'key'), s(': ', 'punc'), ...opts), mk))
    } else {
      L.push(marked(ln(s('  - ', 'punc'), s(pad(`"${trunc(lc(t.title), 24)}"`, 27), 'str'), s(pad(t.site, 21), 'dim'), s('on_close', 'key'), s(': ', 'punc'), ...opts), mk))
    }
  }

  L.push(blank(), ln(s('links', 'key'), s(':', 'punc')))
  for (const l of WS_LINKS[w.id]) L.push(ln(s('  - ', 'punc'), s(pad(`"${lc(l.label)}"`, 24), 'str'), s(`# ${l.site}`, 'com')))

  if (w.id === 'internships') L.push(...internships(ctx))

  L.push(blank(), ln(s('todo', 'key'), s(':', 'punc')))
  for (const t of w.todos) {
    const a = `todo:${t.id}`
    L.push(anchor(marked(ln(s('  - ', 'punc', a), s(t.done ? '[x]' : '[ ]', 'fn', a), s(' ', '', a), ...padded(trunc(lc(t.text), n ? 18 : 31), n ? 19 : 32, t.done ? 'txt done' : 'txt', a), s(pad(t.length, 5), 'num', a), s(pad(lc(t.when), n ? 5 : 9), 'dim', a), s(t.urgent ? '!' : ' ', 'hot', a), s('  '), timerSeg(ctx, t)), changes.todo(st, t.id)), a))
  }
  L.push({ s: [s('  + ', 'dim')], slot: 'addWsTodo' })
  L.push(blank(), ln(s('events', 'key'), s(':', 'punc'), s('   # this week', 'com')))
  const evs = WEEK.filter((e) => e.ws === w.id)
  for (const e of evs) {
    L.push(ln(s('  - ', 'punc'), s(pad(lc(WEEK_DAYS[e.day].slice(0, 3)), 5), 'dim'), s(pad(t12(e.start), 10), 'num'), s(lc(e.title), e.kind === 'deadline' ? 'hot' : 'key')))
  }
  if (!evs.length) L.push(ln(s('  []', 'punc'), s('   # nothing this week', 'com')))
  return L
}

/** Internships only: the zero2sudo story check and the internships it suggested. */
function internships(ctx: Ctx): Line[] {
  const n = ctx.narrow
  const checked = ctx.state.log.find((e) => e.verb === 'Checked')
  const L: Line[] = [
    blank(),
    ln(s('story', 'key'), s(':', 'punc'), s(n ? '' : "   # zero2sudo's instagram story, read only on a click", 'com')),
    lensRow('  ', [s('▸ check zero2sudo', 'lens', 'story'), s(n ? 'opens a background tab' : 'opens it in a background chrome tab, asks chatgpt once', 'dim')]),
    marked(ln(s('  last_check', 'key'), s(': ', 'punc'), s(checked ? `"today, ${lc(checked.time)}"` : `"${lc(STORY_CHECK.last)}"`, 'str'), s(checked ? '   # nothing new' : '', 'com')), checked ? 'mod' : undefined),
    ln(s('  frames', 'key'), s(': ', 'punc'), s(pad(String(STORY_CHECK.frames), 5), 'num'), s('found', 'key'), s(': ', 'punc'), s(String(STORY_CHECK.found), 'num')),
    blank(),
    anchor(ln(s('suggested', 'key'), s(':', 'punc'), s(n ? '' : '   # add writes a row to the summer 2027 sheet', 'com')), 'suggested'),
  ]
  for (const x of ctx.view.suggestions) {
    const state = x.state
    L.push(state
      ? lensRow('  ', [s(state === 'added' ? '✓ added to the sheet' : 'skipped', state === 'added' ? 'str' : 'dim')])
      : lensRow('  ', [s('▸ add to sheet', 'lens', `sugAdd:${x.index}`), s('▸ skip', 'lens', `sugSkip:${x.index}`)]))
    const skip = state === 'skipped'
    const row = n
      ? ln(s('  - ', 'punc'), ...padded(lc(x.company), 22, skip ? 'txt done' : 'str'), s(lc(x.deadline), skip ? 'dim' : 'num'))
      : ln(s('  - ', 'punc'), ...padded(lc(x.company), 22, skip ? 'txt done' : 'str'), ...padded(trunc(lc(x.role), 28), 30, skip ? 'txt done' : 'txt'), s(pad(lc(x.place), 10), 'dim'), s(lc(x.deadline), skip ? 'dim' : 'num'))
    L.push(marked(row, state ? 'mod' : undefined))
  }
  return L
}

export function wsList(ctx: Ctx): Line[] {
  const L: Line[] = [ln(s('$ waypoint ls', 'fn')), ln(s('    name         state   win  to do  memory', 'com'))]
  ctx.view.workspaces.forEach((w, i) => {
    const sel = i === ctx.state.wsIndex
    const open = w.todos.filter((t) => !t.done).length
    L.push(ln(s(sel ? '▶ ' : '  ', 'br'), s(stateGlyph(w) + ' ', wsCls(w.id)), s(pad(lc(w.name), 13), `${wsCls(w.id)} b`, `ws:${i}`), s(pad(lc(w.state), 7), 'dim'), s(String(w.windows.length).padStart(3), 'num'), s(String(open).padStart(6), 'num'), s('  '), s(bar(w.memShare, 8), wsCls(w.id)), s(` ${w.memGb.toFixed(1)}G`, 'num')))
  })
  const mem = ctx.view.workspaces.reduce((a, w) => a + w.memGb, 0)
  L.push(blank(), ln(s(`// ${mem.toFixed(1)}G across 5 workspaces, ${MEM_BUDGET_GB}G budget each`, 'com')), blank(), ln(s('$ waypoint log --last 5', 'fn')))
  for (const e of ctx.state.log.slice(0, 5)) L.push({ s: [s(lc(e.time).padStart(8), 'dim'), s('  '), s(pad(lc(e.verb), 9), 'key'), s(trunc(lc(e.what), 30), 'txt')] })
  return L
}

// ---- inbox.mbox and <id>.eml

export function lastSync(ctx: Ctx): string {
  const e = ctx.state.log.find((x) => x.verb === 'Synced' && x.what.startsWith('Gmail'))
  return e ? `synced ${lc(e.time)}: ${lc(e.what)}` : 'not synced yet'
}

export function inboxDoc(ctx: Ctx): Line[] {
  const v = ctx.view
  const f = ctx.state.mailFilter
  const n = ctx.narrow
  const tab = (id: 'all' | 'priority', label: string) => s(f === id ? `[${label}]` : ` ${label} `, f === id ? 'br' : 'dim', `filter:${id}`)
  const L: Line[] = [
    lensRow('', [s('▸ sync now', 'lens', 'syncMail'), s(lastSync(ctx), 'dim')]),
    ln(s('$ waypoint mail --primary', 'fn')),
    ln(tab('all', `all ${v.mailCounts.all}`), s(' '), tab('priority', `${n ? 'reply / priority' : 'needs reply / priority'} ${v.mailCounts.priority}`)),
    blank(),
  ]
  for (const m of v.mails) {
    const a = `mail:${m.id}`
    const sel = m.id === v.mail.id
    const waiting = m.needsReply && !ctx.state.saved[m.id]
    const flag = s(m.priority ? ' ⚑ ' : ' ⚐ ', m.priority ? 'num tap' : 'dim tap', `prio:${m.id}`)
    const row = n
      ? ln(s(sel ? '▶' : ' ', 'br', a), s(waiting ? '●' : '·', waiting ? 'hot' : 'faint', a), flag, s(pad(trunc(lc(m.from), 16), 17), 'key', a), s(pad(trunc(lc(m.subject), 14), 15), 'txt', a), s(m.age.padStart(3), 'dim', a))
      : ln(s(sel ? '▶ ' : '  ', 'br', a), s(waiting ? '●' : '·', waiting ? 'hot' : 'faint', a), flag, s(m.id, 'num', a), s(m.age.padStart(4), 'dim', a), s('  ', '', a), s(pad(trunc(lc(m.from), 20), 22), 'key', a), s(trunc(lc(m.subject), 30), 'txt', a))
    L.push(anchor(marked(row, changes.priority(ctx.state, m.id) ?? (ctx.state.saved[m.id] ? 'mod' : undefined)), a))
  }
  if (!v.mails.length) L.push(ln(s('// nothing here', 'com')))
  L.push(blank(), prose('// ● needs a reply   ⚑ priority: a waypoint flag, never a gmail label', 'com'))
  return L
}

export function threadDoc(ctx: Ctx): Line[] {
  const m = ctx.view.mail
  const n = ctx.narrow
  const L: Line[] = [
    lensRow('', [s(m.original ? '▸ cleaned view' : '▸ original', m.original ? 'lens on' : 'lens', 'original'), s('▸ open in gmail', 'lens', 'gmail'), s(m.priority ? '▸ unflag' : '▸ flag priority', 'lens', `prio:${m.id}`)]),
  ]
  if (m.original) {
    L.push(
      ln(s('// the email as sent, sandboxed', 'com')),
      ln(s('From', 'key'), s(': ', 'punc'), s(m.from, 'str')),
      ln(s('To', 'key'), s(': ', 'punc'), s(m.sent?.to ?? '', 'str')),
      ln(s('Date', 'key'), s(': ', 'punc'), s(m.sent?.date ?? '', 'num')),
      ln(s('Subject', 'key'), s(': ', 'punc'), s(m.subject, 'str')),
      blank(),
      ...m.body.map((b) => prose(b)),
    )
  } else {
    L.push(
      ln(s('From', 'key'), s(': ', 'punc'), s(m.from, 'str')),
      ln(s('Subject', 'key'), s(': ', 'punc'), s(m.subject, 'str')),
      ln(s('Received', 'key'), s(': ', 'punc'), s(`${m.age} ago`, 'num')),
      ln(s('Labels', 'key'), s(': ', 'punc'), s(m.needsReply ? 'needs-reply' : 'fyi', m.needsReply ? 'hot' : 'dim'), s(', ', 'punc'), s(m.ws, wsCls(m.ws))),
      marked(ln(s('X-Waypoint-Priority', 'key'), s(': ', 'punc'), s(m.priority ? 'yes' : 'no', m.priority ? 'num' : 'dim', `prio:${m.id}`), s(n ? '' : '   # waypoint only, never a gmail label', 'com')), changes.priority(ctx.state, m.id)),
      ln(s('---', 'faint')),
      ...m.body.map((b) => prose(b)),
    )
  }
  L.push(
    blank(),
    prose('// reply: saves a draft in gmail, never sends', 'com'),
    marked({ s: [s('> ', 'kw')], slot: 'reply' }, changes.draft(ctx.state, m.id)),
    ln(s('▸ save draft to gmail', 'lens', 'saveDraft')),
  )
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

export function calDoc(ctx: Ctx): Line[] {
  const wk = ctx.view.week
  const off = ctx.state.weekOffset
  const days = weekDays(off)
  const added = new Set(ctx.state.addedEvents)
  const isAdded = (e: (typeof wk.events)[number]) => added.has(e)
  const L: Line[] = [
    ln(s(`// week.ics: ${lc(wk.range)} · ${lc(wk.label)}`, 'com')),
    lensRow('', [s('▸ previous', 'lens', 'week:-1'), s('▸ this week', off === 0 ? 'lens on' : 'lens', 'week:0'), s('▸ next', 'lens', 'week:1')]),
    { s: [s('+ ', 'dim')], slot: 'addEvent' },
    blank(),
  ]
  const nowH = Math.floor(NOW.hour)
  if (ctx.narrow) {
    days.forEach((d, di) => {
      const evs = wk.events.filter((e) => e.day === di).sort((a, b) => a.start - b.start)
      const today = di === 0 && off === 0
      L.push(ln(s('## ', 'kw'), s(d, today ? 'br b' : 'fn'), s(today ? '  today' : '', 'br')))
      let nowShown = !today
      for (const e of evs) {
        if (!nowShown && e.start > NOW.hour) {
          L.push(ln(s(`━━ now ${lc(NOW.time)} ━━`, 'hot')))
          nowShown = true
        }
        L.push(marked(ln(s(e.kind === 'deadline' ? '◆ ' : '▌ ', e.kind === 'deadline' ? 'hot' : wsCls(e.ws)), s(pad(t12(e.start), 9), 'num'), s(trunc(lc(e.title), 24), e.kind === 'deadline' ? 'hot' : 'txt')), isAdded(e) ? 'add' : undefined))
      }
      if (!nowShown) L.push(ln(s(`━━ now ${lc(NOW.time)} ━━`, 'hot')))
      if (!evs.length) L.push(ln(s('·  nothing', 'faint')))
    })
  } else {
    const head: Seg[] = [s('      ')]
    days.forEach((d, i) => {
      const today = i === 0 && off === 0
      head.push(s(pad(today ? `${d} · today` : d, CW), today ? 'br b tcol' : 'key'))
    })
    L.push(ln(...head))
    L.push(ln(s('      '), ...days.map((_, i) => s('─'.repeat(CW - 1) + ' ', i === 0 && off === 0 ? 'br tcol' : 'faint'))))
    for (let h = 8; h < 22; h++) {
      const nowRow = off === 0 && h === nowH
      const row: Seg[] = [s(t12c(h).padStart(5) + ' ', nowRow ? 'hot' : 'dim')]
      let mk: 'add' | undefined
      for (let di = 0; di < 7; di++) {
        const today = di === 0 && off === 0
        const tc = today ? ' tcol' : ''
        const e = wk.events.find((x) => x.day === di && x.start < h + 1 && x.end > h)
        if (today && nowRow) {
          row.push(s(pad(`━━ now ${lc(NOW.time)}`, CW), `hot${tc}`))
          continue
        }
        if (e) {
          const first = e.start >= h && e.start < h + 1
          if (first && isAdded(e)) mk = 'add'
          if (e.kind === 'deadline') row.push(s(pad(first ? trunc('◆ ' + lc(e.title), CW - 1) : '◆', CW), `hot${tc}`))
          else row.push(s(pad(first ? trunc('▌' + lc(e.title), CW - 1) : '▌', CW), `${wsCls(e.ws)}${tc}`))
        } else if (today && wk.sample && FREE.some((f) => f.start <= h + 0.5 && h + 0.5 < f.end)) {
          const fr = FREE.find((f) => f.start <= h + 0.5 && h + 0.5 < f.end)
          const first = fr && !(fr.start <= h - 0.5 && h - 0.5 < fr.end)
          row.push(s('░', `faint${tc}`), s(pad(first ? ' free' : '', CW - 1), `dim${tc}`))
        } else row.push(s(pad('·', CW), `faint${tc}`))
      }
      L.push(marked({ s: row }, mk))
    }
  }
  L.push(blank(), ln(s('// ▌ event  ◆ deadline  ░ free (today only)  ━━ now', 'com')))
  if (!wk.sample) L.push(ln(s(`// nothing synced for ${lc(wk.label)} yet`, 'com')))
  return L
}

// ---- prep.test.py and coverage.txt

export const INTERVALS = [1, 3, 7, 14, 30, 60]
export const intervalFor = (step: number) => INTERVALS[Math.min(INTERVALS.length - 1, Math.max(0, step - 1))]

/** Hours this week on a 15-cell scale, one cell an hour; ░ marks the 12 to 15 h goal. */
export function hoursBar(hours: number, low: number, high: number): string {
  const full = Math.floor(hours)
  const half = hours - full >= 0.5 ? 1 : 0
  return Array.from({ length: high }, (_, i) => (i < full ? '█' : i === full && half ? '▌' : i >= low ? '░' : '·')).join('')
}

export function prepDoc(ctx: Ctx): Line[] {
  const p = ctx.view.prep
  const n = ctx.narrow
  const sync = ctx.state.log.find((e) => e.verb === 'Synced' && e.what.startsWith('Obsidian'))
  const L: Line[] = [
    prose('# prep.test.py: the review queue as tests. run it to see what is due.', 'com'),
    prose('# a review comes back after 1, 3, 7, 14 and 30 days, then every 60', 'com'),
    ln(s('import', 'kw'), s(' waypoint.prep ', 'txt'), s('as', 'kw'), s(' prep', 'txt')),
    blank(),
    ln(s('HOURS', 'txt'), s(' = ', 'punc'), s(pad(String(p.hours), 5), 'num'), s(`  # this week, goal ${p.target} to ${p.targetHigh} h`, 'com')),
    ln(s('# ', 'com'), s(hoursBar(p.hours, p.target, p.targetHigh), p.hours >= p.target ? 'str' : 'w-prep'), s(`  ${p.hours} of ${p.target} to ${p.targetHigh} h`, 'com')),
    lensRow('', [s(p.running ? '▸ stop and log' : '▸ start practice timer', p.running ? 'lens on' : 'lens', 'prepTimer'), s(p.running ? 'counting up' : 'counts up, logs the minutes on stop', 'dim')]),
    ln(s('TIMER', 'txt'), s(' = ', 'punc'), s(`"${p.run}"`, p.running ? 'br' : 'str'), s(p.running ? '   # running' : '', 'br')),
  ]
  if (p.loggedMin) L.push(marked(ln(s('LOGGED', 'txt'), s(' = ', 'punc'), s(String(p.loggedMin), 'num'), s('   # minutes logged this session', 'com')), 'mod'))
  L.push(
    blank(),
    lensRow('', [s('▸ sync with obsidian', 'lens', 'prepSync'), s(sync ? `synced ${lc(sync.time)}` : `would mark done: ${PREP_SYNC.wouldMarkDone.map(lc).join(', ')}`, 'dim')]),
    marked({ s: [s('prep', 'txt'), s('.', 'punc'), s('sync', 'fn'), s('(', 'punc'), s('vault', 'key'), s('=', 'punc'), s(`"${PREP_SYNC.vault}"`, 'str'), s(', ', 'punc'), s('folder', 'key'), s('=', 'punc'), s(`"${PREP_SYNC.folder}"`, 'str'), s(')', 'punc')], wrap: n }, sync ? 'mod' : undefined),
    { s: [s('prep', 'txt'), s('.', 'punc'), s('add', 'fn'), s('(', 'punc')], slot: 'addProblem' },
    prose('# a leetcode or neetcode link, or a slug like two-sum. press A to type here', 'com'),
    blank(),
  )
  for (const r of ctx.view.reviews) {
    const late = r.due.includes('late') || r.due === 'Today'
    const added = ctx.state.addedProblems.some((x) => x.review.problem === r.problem)
    const a = `review:${r.problem}`
    const iv = intervalFor(r.step)
    L.push(r.reviewed
      ? lensRow('', [s(`✓ reviewed ${lc(NOW.time)}`, 'str'), s(`back in ${intervalFor(r.step + 1)} days`, 'dim')])
      : lensRow('', [s('▸ review', 'lens', a), s(`step ${r.step}, next in ${iv} ${iv === 1 ? 'day' : 'days'}`, 'dim', '', `step:${r.step}`)]))
    L.push(anchor(marked(ln(s('@due', 'fn'), s('(', 'punc'), s(`"${lc(r.due)}"`, late ? 'hot' : 'str'), s(', ', 'punc'), s('step', 'key'), s('=', 'punc'), s(String(r.step), 'num', '', `step:${r.step}`), s(', ', 'punc'), s('pattern', 'key'), s('=', 'punc'), s(`"${lc(r.pattern)}"`, 'str'), s(')', 'punc')), added ? 'add' : undefined), a))
    L.push(marked(ln(s('def ', 'kw'), s(`test_${key(r.problem)}`, 'fn'), s('():', 'punc')), added ? 'add' : undefined))
    L.push(r.reviewed ? marked(ln(s('    assert ', 'kw'), s('reviewed', 'txt'), s(`  # ${lc(NOW.time)}`, 'com')), 'mod') : marked(ln(s('    ...', 'faint')), added ? 'add' : undefined))
    L.push(blank())
  }
  const open = ctx.view.reviews.filter((r) => !r.reviewed)
  const over = open.filter((r) => r.due.includes('late')).length
  const due = open.filter((r) => r.due === 'Today').length
  const done = ctx.view.reviews.length - open.length
  L.push({ s: [s(`# ==== ${over} overdue · ${due} due today · ${open.length - over - due} upcoming${done ? ` · ${done} reviewed` : ''} ====`, 'num')], wrap: n })
  return L
}

export function coverage(ctx: Ctx): Line[] {
  const n = ctx.narrow
  const L: Line[] = [ln(s('$ waypoint prep log --last 6', 'fn'))]
  const added = new Set(ctx.state.addedProblems.map((x) => x.attempt))
  for (const a of ctx.view.attempts.slice(0, 6)) {
    L.push(marked(ln(s(pad(lc(a.day), 5), 'dim'), s(pad(trunc(lc(a.problem), 17), 18), 'txt'), s(pad(lc(a.result), 14), a.result === 'Accepted' ? 'str' : 'hot'), s(`${a.tries} ${a.tries === 1 ? 'try' : 'tries'}`, 'num')), added.has(a) ? 'add' : undefined))
  }
  L.push(blank(), ln(s('$ waypoint prep coverage --weakest-first', 'fn')))
  for (const p of [...PATTERNS].sort((a, b) => a.solved / a.total - b.solved / b.total)) {
    const f = p.solved / p.total
    L.push(ln(s(pad(lc(p.name), 15), 'txt'), s(bar(f, n ? 10 : 14), f < 0.34 ? 'hot' : f < 0.67 ? 'num' : 'str'), s(` ${String(p.solved).padStart(2)}/${p.total}`, 'num')))
  }
  return L
}

// ---- notes: the open page (markdown source with highlighting, or a preview), and the side panel

/** One markdown line, highlighted, with [[links]] as links. */
export function mdSegs(raw: string, act: boolean): Seg[] {
  const md = parseMd(raw)[0]
  const linkSegs = (text: string, c: string): Seg[] =>
    wikiParts(text).map((p) => (p.link ? s(p.t, p.id ? 'link' : 'key', act && p.id ? `note:${p.id}` : '', p.id ? `note:${p.id}` : '') : s(p.t, c)))
  switch (md.kind) {
    case 'h1': return [s('# ', 'kw'), s(md.text, 'br b')]
    case 'h2': return [s('## ', 'kw'), s(md.text, 'fn')]
    case 'check': {
      const lead = /^(\s*[-*] )/.exec(raw)?.[1] ?? '- '
      return [s(lead, 'punc'), s(md.done ? '[x]' : '[ ]', 'fn'), s(' '), ...linkSegs(md.text, md.done ? 'txt done' : 'txt')]
    }
    case 'item': return [s(/^(\s*[-*] )/.exec(raw)?.[1] ?? '- ', 'punc'), ...linkSegs(md.text, 'txt')]
    case 'blank': return [s(raw)]
    case 'p': return linkSegs(raw, 'txt')
  }
}

function noteLens(ctx: Ctx): Line {
  const u = ctx.ui
  const links = BACKLINKS.filter((b) => b !== ctx.view.note.title).length
  return lensRow('', [
    s('▸ edit', u.noteMode === 'edit' ? 'lens on' : 'lens', 'mode:edit'),
    s('▸ preview', u.noteMode === 'preview' ? 'lens on' : 'lens', 'mode:preview'),
    s(`${links} backlinks`, 'dim'),
    s(u.noteDirty ? '● unsaved' : u.noteSavedAt ? `saved ${lc(u.noteSavedAt)}` : `edited ${lc(ctx.view.note.edited)}`, u.noteDirty ? 'num' : 'dim'),
  ])
}

/** Edit: the source lines (index.tsx lays the textarea over them). Preview: the page drawn without markup. */
export function noteDoc(ctx: Ctx): Line[] {
  const text = ctx.ui.noteText
  if (ctx.ui.noteMode === 'edit') {
    const marks = changedLines(ctx.ui.noteSeed, text)
    return [noteLens(ctx), ...text.split('\n').map((raw, i) => marked({ s: mdSegs(raw, false), wrap: true }, marks[i]))]
  }
  const L: Line[] = [noteLens(ctx)]
  const linkSegs = (t: string, c: string): Seg[] =>
    wikiParts(t).map((p) => (p.link ? s(p.link, p.id ? 'link' : 'key', p.id ? `note:${p.id}` : '', p.id ? `note:${p.id}` : '') : s(p.t, c)))
  parseMd(text).forEach((md, i) => {
    if (md.kind === 'h1') L.push(ln(s(md.text, 'br b')), ln(s('═'.repeat(Math.min(40, len(md.text) + 4)), 'faint')))
    else if (md.kind === 'h2') L.push(ln(s(md.text, 'fn b')), ln(s('─'.repeat(Math.min(40, len(md.text) + 2)), 'faint')))
    else if (md.kind === 'check') L.push({ s: [s(md.done ? '☑ ' : '☐ ', md.done ? 'str' : 'fn', `chk:${i}`), ...linkSegs(md.text, md.done ? 'txt done' : 'txt').map((g) => (g.a ? g : { ...g, a: `chk:${i}` }))], wrap: true })
    else if (md.kind === 'item') L.push({ s: [s('• ', 'punc'), ...linkSegs(md.text, 'txt')], wrap: true })
    else if (md.kind === 'p') L.push({ s: linkSegs(md.text, 'txt'), wrap: true })
    else if (L[L.length - 1].s.length && !L[L.length - 1].lens) L.push(blank())
  })
  return L
}

export function notesSide(ctx: Ctx): Line[] {
  const v = ctx.view
  const n = v.note
  const L: Line[] = [ln(s('$ tree notes', 'fn')), ln(s('notes/', 'dim'))]
  for (const r of noteTree(ctx.ui.tree)) {
    const lead = r.last.slice(0, -1).map((l) => (l ? '    ' : '│   ')).join('') + (r.last[r.last.length - 1] ? '└── ' : '├── ')
    if (r.folder) {
      const shut = !!ctx.ui.tree[r.path]
      L.push(ln(s(lead, 'faint'), s(`${shut ? '▸' : '▾'} ${r.name}/`, 'dim', `tree:${r.path}`)))
    } else {
      const sel = r.id === n.id
      L.push(ln(s(lead, 'faint'), s(r.name, sel ? 'br' : 'txt', `note:${r.id}`, `note:${r.id}`), s(sel ? '  ◂ open' : '', 'br')))
    }
  }
  if (n.id === NOTES[0].id) {
    const wk = weekTodos(v.todos)
    L.push(blank(), ln(s(`// this week: ${wk.filter((t) => !t.done).length} to dos due mon to sun`, 'com')))
    for (const t of wk) {
      const a = `todo:${t.id}`
      L.push(marked(ln(s('- ', '', a), s(t.done ? '[x]' : '[ ]', 'fn', a), s(' ', '', a), ...padded(trunc(lc(t.text), 24), 25, t.done ? 'txt done' : 'txt', a), s(pad(lc(t.when), 6), 'dim', a), s(t.urgent ? '!' : ' ', 'hot', a)), changes.todo(ctx.state, t.id)))
    }
    L.push({ s: [s('+ ', 'dim')], slot: 'weekTodo' }, prose('// no day typed means due sunday. press A', 'com'))
  }
  const links = BACKLINKS.filter((b) => b !== n.title)
  L.push(blank(), ln(s(`// ${links.length} backlinks: pages that link here`, 'com')))
  for (const b of links) {
    const target = NOTES.find((x) => x.title === b)
    L.push(ln(s('← ', 'dim'), s(`[[${lc(b)}]]`, 'link', target ? `note:${target.id}` : '', target ? `note:${target.id}` : '')))
  }
  const ws = noteWs(n)
  if (ws) {
    L.push(blank(), ln(s(`// links: ${ws}`, 'com')))
    for (const l of WS_LINKS[ws as WorkspaceId]) L.push(ln(s('↗ ', 'dim'), s(pad(lc(l.label), 22), 'str'), s(l.site, 'dim')))
  }
  L.push(blank(), ln(s('// to dos linked from this page', 'com')))
  const linked = linkedTodos(n, v.todos)
  for (const t of linked) {
    const a = `todo:${t.id}`
    L.push(ln(s('- ', '', a), s(t.done ? '[x]' : '[ ]', 'fn', a), s(' ', '', a), ...padded(trunc(lc(t.text), 26), 27, t.done ? 'txt done' : 'txt', a), s('@' + t.ws, wsCls(t.ws))))
  }
  if (!linked.length) L.push(ln(s('// none', 'com')))
  return L
}

export { noteFile }

// ---- models.toml and runs.log

export function lastTest(ctx: Ctx, name: string): string | null {
  const e = ctx.state.log.find((x) => x.verb === 'Tested' && x.what.startsWith(`${name}:`))
  return e ? `tested ${lc(e.time)}: ${lc(e.what.slice(name.length + 2))}` : null
}

export function modelsDoc(ctx: Ctx): Line[] {
  const st = ctx.state
  const n = ctx.narrow
  const L: Line[] = [prose('# models.toml: every model call goes through the router. code first, model last.', 'com'), blank()]
  L.push(ln(s('[accounts]', 'punc'), s(n ? '' : '   # ▸ test runs one short call; keys stay in the keychain', 'com')))
  for (const acc of ACCOUNTS) {
    const k = key(acc.name)
    const tested = lastTest(ctx, acc.name)
    L.push(lensRow('', [s('▸ test', 'lens', `test:${acc.name}`), s(tested ?? lc(acc.note), acc.connected ? 'dim' : 'hot')]))
    const status = s(acc.connected ? '"connected"' : '"not connected"', acc.connected ? 'str' : 'hot')
    L.push(marked(n
      ? ln(s(pad(k, 14), 'key'), s('= ', 'punc'), status)
      : ln(s(pad(k, 14), 'key'), s('= { ', 'punc'), s('via', 'key'), s(' = ', 'punc'), s(`"${lc(acc.via)}"`, 'str'), s(',', 'punc'), s(' '.repeat(Math.max(1, 17 - len(acc.via))), 'punc'), s('status', 'key'), s(' = ', 'punc'), status, s(' }', 'punc')), tested ? 'mod' : undefined))
  }
  L.push(blank(), ln(s('[jobs]', 'punc'), s(n ? '' : '   # models in the order tried; click the first to change it', 'com')))
  for (const j of ctx.view.jobs) {
    const rest = j.models.filter((m) => m !== j.model)
    const list: Seg[] = [s('[', 'punc'), s(`"${lc(j.model)}"`, 'str', `cycle:${j.job}`)]
    for (const m of rest) list.push(s(', ', 'punc'), s(`"${lc(m)}"`, 'dim'))
    list.push(s(']', 'punc'))
    const w = list.reduce((a, g) => a + len(g.t), 0)
    L.push(marked(ln(s(pad(key(j.job), 14), 'key', '', `job:${j.job}`), s('= ', 'punc'), ...list, s(n ? '' : `${' '.repeat(Math.max(2, 28 - w))}# then ${lc(j.fallback)}`, 'com')), changes.job(st, j.job)))
  }
  const cap = st.capK
  const pct = Math.round((TOKENS_TODAY_K / cap) * 100)
  const used = String(Math.round(TOKENS_TODAY_K * 1000)).replace(/(\d)(\d{3})$/, '$1_$2')
  L.push(
    blank(),
    ln(s('[cap]', 'punc'), s(n ? '' : '   # tokens a day across every model; the router stops at the cap', 'com')),
    marked(ln(s('tokens_per_day', 'key'), s(' = ', 'punc'), s(pad(`${cap}_000`, 9), 'num'), s('▸ −10K', 'lens', 'capDown'), s('  '), s('▸ +10K', 'lens', 'capUp')), changes.cap(st)),
    ln(s('today', 'key'), s(' '.repeat(10) + '= ', 'punc'), s(pad(used, 9), 'num'), s('# ', 'com'), s(bar(TOKENS_TODAY_K / cap, n ? 10 : 20), 'num'), s(`  ${pct}%`, 'com')),
    blank(),
    ln(s('[cooldowns]', 'punc'), s(n ? '' : '   # a provider that refused is skipped until then', 'com')),
  )
  for (const c of COOLDOWNS) {
    L.push(anchor(n
      ? ln(s(pad(key(c.via), 8), 'key'), s('= ', 'punc'), s(`"until ${lc(c.until)}"`, 'num'))
      : ln(s(pad(key(c.via), 8), 'key'), s('= { ', 'punc'), s('until', 'key'), s(' = ', 'punc'), s(`"${lc(c.until)}"`, 'num'), s(', ', 'punc'), s('why', 'key'), s(' = ', 'punc'), s(`"${lc(c.why)}"`, 'str'), s(' }', 'punc')), `cool:${c.via}`))
  }
  return L
}

export function runsLog(): Line[] {
  const sp = spark(TOKENS_14D)
  const L: Line[] = [ln(s('$ waypoint runs --today', 'fn')), ln(s('time      job            via       tokens', 'com'))]
  for (const r of RUNS) L.push(ln(s(pad(lc(r.time), 10), 'dim'), s(pad(lc(r.job), 15), 'txt', '', `job:${r.job}`), s(pad(lc(r.via), 8), 'str'), s(r.tokens.padStart(6), 'num')))
  L.push(blank(), ln(s('// tokens per day, 1 to 14 december', 'com')), ln(s('// ', 'com'), s(sp.slice(0, -1), 'dim'), s(sp.slice(-1), 'num'), s(`  today ${STATS.tokensToday}`, 'com')))
  return L
}


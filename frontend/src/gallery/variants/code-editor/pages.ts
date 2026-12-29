// Code editor direction: every page other than the map as a real file of its type, with the live state woven
// in: today.md (front matter, to dos, deadlines), research.ws (YAML), inbox.mbox and m1.eml, week.ics,
// prep.test.py (reviews as tests, CodeLens "▸ review" like "Run test"), a note's markdown, models.toml, and
// terminal output beside them (waypoint day, waypoint ls, coverage.txt, the notes tree, runs.log).

import { duesOf, duesSoon, wholeWord } from '../../kit/dues'
import { isLate } from '../../kit/todo'
import { DAY_END, DAY_START, type DemoData, type SampleAllDay, type SampleEvent, type SampleNote, type WorkspaceId } from '../../sample'
import {
  ACCOUNT_USE,
  API_SPEND_TODAY,
  ATTACH,
  ATTEMPT_META,
  MAIL_LINK,
  ago,
  calendarOf,
  datesOf,
  levelOf,
  patternMeta,
  placeOf,
  problemNote,
  runResult,
} from './extras'
import { lens,
  bar,
  blank,
  changes,
  focusTarget,
  isUnread,
  key,
  lc,
  len,
  lensRow,
  ln,
  marked,
  nextEvent,
  noNext,
  nowOf,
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
  winRows,
  winWord,
  type Ctx,
  type Line,
  type Link,
  
  type Seg,
} from './lib'
import { dayEvents, eventKey, wholeDays, refOf, type NotesTabId } from '../../demo'
import { share, weakestFirst } from '../../kit/rules'
import { about } from '../../kit/memory'
import { emptySegs, emptyWord, loadState, slugOf } from './lib'
import { changedLines, linkedTodos, noteFile, noteTree, noteWs, parseMd, weekTodos, wikiParts } from './notes'

const anchor = (l: Line, id: string): Line => ({ ...l, id })

/** An event's calendar and place, lowercased; live only what Google has, so either can be empty. */
function whereOf(ctx: Ctx, e: SampleEvent): { cal: string; place: string } {
  return ctx.live ? { cal: lc(e.calendar ?? ''), place: lc(e.place ?? '') } : { cal: lc(calendarOf(e.ws)), place: lc(placeOf(e.title)) }
}
/** Live, a problem action shows only when the server can do it: it needs the slug, and a note has to exist. */
const canOpen = (ctx: Ctx, r: { slug?: string }) => !ctx.live || (!!ctx.more && !!r.slug)
const canNote = (ctx: Ctx, r: { slug?: string; hasNote?: boolean }) => !ctx.live || (!!ctx.more && !!r.hasNote && !!r.slug)
const doneAct = (ctx: Ctx, problem: string) => `${ctx.live ? 'markdone' : 'review'}:${problem}`


// ---- today.md and `waypoint day`

function timerSeg(ctx: Ctx, t: Ctx['view']['todos'][number]): Seg {
  const f = ctx.view.focus
  if (f.running && f.what === t.text) return s(`⏱ ${f.left}`, 'br', 'focus')
  return t.done ? s('') : s('▸ timer', 'lens', `timer:${t.id}`)
}

const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`)
/** Day progress between 8 AM and 10 PM, 0 to 1: before and after those hours it stays at the ends. */
const dayFrac = (data: DemoData) => Math.max(0, Math.min(1, (nowOf(data).hour - DAY_START) / (DAY_END - DAY_START)))

/** A line that opens a part of Today: a heading in the file, a command in the terminal beside it. */
export function headingOf(l: Line): string | null {
  const [a, b] = l.s
  if (a?.t === '## ' && b) return b.t
  if (a?.t === '# ' && b) return 'the day'
  return a?.t.startsWith('$ waypoint ') ? a.t.slice(2) : null
}
/** Puts an arrow before each heading, and leaves out what is under a closed one. */
export function folding(lines: Line[], closed: string[]): Line[] {
  const out: Line[] = []
  for (let i = 0; i < lines.length; ) {
    const name = headingOf(lines[i])
    if (name === null) {
      out.push(lines[i++])
      continue
    }
    let end = i + 1
    while (end < lines.length && headingOf(lines[end]) === null) end++
    const act = `sec:${name}`
    const shut = closed.includes(name)
    // The arrow, the marks and the name are one button; a comment after them stays plain text.
    const head = lines[i].s.map((g) => ((g.c ?? '').split(' ').includes('com') ? g : { ...g, a: act }))
    const under = lines.slice(i + 1, end)
    const n = under.filter((l) => !l.lens && (l.slot || l.s.some((g) => g.t.trim() && !(g.c ?? '').split(' ').includes('tip')))).length
    out.push({ ...lines[i], id: act, s: [s(shut ? '▸ ' : '▾ ', 'dim', act), ...(shut ? head.filter((g) => g.a) : head), ...(shut ? [s(`  ⋯ ${n} ${n === 1 ? 'line' : 'lines'}`, 'dim', act)] : [])] })
    if (!shut) out.push(...under)
    i = end
  }
  return out
}

export function today(ctx: Ctx): Line[] {
  const v = ctx.view
  const n = ctx.narrow
  const urg = urgentOpen(ctx).length
  const f = v.focus
  const x = ctx.ui.x
  const data = ctx.state.data
  const now = nowOf(data)
  const next = nextEvent(data)
  const frac = dayFrac(data)
  const L: Line[] = [
    ln(s('---', 'faint')),
    ln(s('date', 'key'), s(': ', 'punc'), s(now.iso, 'num'), s(`   # ${lc(now.weekday)}, ${lc(now.weekLabel)}`, 'com')),
    ln(s('free', 'key'), s(': ', 'punc'), s(`${data.stats.freeHours.toFixed(1)}h`, 'str'), s('   '), s('done', 'key'), s(': ', 'punc'), s(`${v.doneCount.done}/${v.doneCount.total}`, 'num'), s('   '), s('urgent', 'key'), s(': ', 'punc'), s(String(urg), urg ? 'hot' : 'num')),
    ln(s('day', 'key'), s(': ', 'punc'), s(bar(frac, n ? 10 : 20), 'num'), s(`  ${Math.round(frac * 100)}%`, 'com'), s(n ? '' : '   # 8 am to 10 pm', 'com')),
    ln(s('left', 'key'), s(': ', 'punc'), s(`"${lc(v.freeTime.text)}${v.todos.some((t) => !t.done && t.when === 'Today' && !t.length) ? ' ~' : ''}"`, 'str')),
    ln(s('---', 'faint')),
    ln(s('# ', 'kw'), s(lc(now.dateLong), 'br b')),
    prose(next ? `> next: ${lc(next.title)} at ${t12(next.start)}, in ${untilNext(data)}` : `> next: ${emptyWord(ctx, 'week', noNext(data))}`, 'com'),
    lensRow('', [s(f.running ? '▸ stop focus' : '▸ start focus', 'lens', 'focus'), s(f.running ? `${f.left} left` : '25 min', 'dim')]),
    ln(s('> ', 'com'), s('focus: ', f.running ? 'br' : 'com'), s(lc(focusTarget(ctx)), f.running ? 'br' : 'txt'), s(f.running ? `  ⏱ ${f.left}` : '', 'num')),
    blank(),
    ln(s('## ', 'kw'), s('practice', 'fn')),
    lensRow('', [s(v.prep.running ? '▸ stop' : '▸ start', v.prep.running ? 'lens on' : 'lens', 'prepTimer'), s(v.prep.running ? v.prep.run : '0:00', v.prep.running ? 'br' : 'dim'), s(`${v.prep.hours} of ${v.prep.target} h this week`, 'dim')]),
    ln(s('- ', 'punc'), s(bar(Math.min(1, v.prep.hours / v.prep.target), n ? 10 : 20), v.prep.hours >= v.prep.target ? 'str' : 'w-prep'), s(`  ${v.prep.hours} / ${v.prep.target} h`, 'num')),
    blank(),
    ln(s('## ', 'kw'), s('to do', 'fn'), s(n ? '' : '   // by priority. the box marks it done, ▸ timer starts focus on it', 'com tip')),
  ]
  for (const t of v.todos.filter((y) => !y.done)) L.push(todoRow(ctx, t, true))
  L.push({ s: [s('+ ', 'dim')], slot: 'addTodo' })
  L.push(prose('// title #workspace day length, then ! high or ~ low. press A to type here', 'com tip'), prose('// "read paper #research fri 90m !"  days: fri, tmrw, 12.15  lengths: 90m, 1.5h', 'com tip'))
  L.push(blank(), ln(s('## ', 'kw'), s('deadlines', 'fn'), s(n ? '' : '   // to dos with a due day, and dates in notes; late in red', 'com tip')))
  const due = v.todos.filter((t) => !t.done && t.when !== 'No date')
  for (const t of due) {
    const late = isLate(t)
    L.push(ln(s('- ', 'punc'), s(late ? '◆ ' : '◇ ', late ? 'hot' : 'num'), s(pad(lc(t.when), 9), late ? 'hot' : 'dim'), s(trunc(lc(t.text), n ? 22 : 34), late ? 'hot' : 'txt', `todo:${t.id}`)))
  }
  const noted = duesSoon(data.dues, now.iso)
  for (const x of noted) L.push({ ...ln(s('- ', 'punc'), s(x.days < 0 ? '◆ ' : '◇ ', x.days < 0 ? 'hot' : 'num'), s(pad(lc(x.when), 13), 'dim', `due:${x.path}`), s(trunc(lc(x.what === x.from ? x.what : `${x.what}, ${x.from}`), n ? 18 : 30), 'txt', `due:${x.path}`), s('  ')), due: x.days })
  if (!due.length && !noted.length) L.push(ln(...emptySegs(ctx, 'todos', s('  []', 'punc'), s('   # nothing due', 'com'))))
  const nextRev = v.reviews.find((r) => !r.reviewed)
  L.push(blank(), ln(s('## ', 'kw'), s('review', 'fn'), s(n ? '' : '   // the first leetcode review due', 'com tip')))
  if (nextRev) {
    L.push(ln(s('- ', 'punc'), s(pad(trunc(lc(nextRev.problem), 20), 21), 'txt'), s(pad(lc(nextRev.due), 9), nextRev.due.includes('late') ? 'hot' : 'num'), ...canOpen(ctx, nextRev) ? [s('▸ open ↗', 'lens', `lcopen:${nextRev.problem}`)] : [], s('  '), s('▸ prep', 'lens', 'go:prep')))
  } else L.push(ln(...emptySegs(ctx, 'prep', s('  []', 'punc'), s('   # every review is done', 'com'))))
  L.push(blank(), ln(s('## ', 'kw'), s('done today', 'fn')))
  const done = v.todos.filter((t) => t.done)
  for (const t of done) L.push(todoRow(ctx, t, false))
  if (!done.length) L.push(ln(...emptySegs(ctx, 'todos', s('  []', 'punc'), s('   # nothing finished yet', 'com'))))
  L.push(blank(), ln(s('## ', 'kw'), s('week load', 'fn'), s(n ? '' : '   // events plus to dos, a day at a time; over 16 h is red', 'com tip')))
  for (const d of v.weekLoad) {
    const hot = d.hours > 16
    const cells = Math.min(11, Math.round((d.hours / 16) * 12))
    L.push(ln(s(pad(lc(d.label), 5), 'dim'), s('█'.repeat(cells) + '░'.repeat(12 - cells), hot ? 'hot' : 'num'), s(`  ${d.hours}h`, hot ? 'hot' : 'dim')))
  }
  L.push(blank(), ln(s('## ', 'kw'), s('workspaces', 'fn')))
  for (const w of v.workspaceList) {
    const idx = data.workspaces.findIndex((y) => y.id === w.id)
    const open = (idx >= 0 ? v.workspaces[idx]?.todos ?? [] : []).filter((t) => !t.done).length
    const a = idx >= 0 ? `ws:${idx}` : `wx:${w.id}`
    const glyph = w.word === 'LIVE' ? '■' : w.word === 'ASLEEP' ? '□' : w.word === 'MIXED' ? '◧' : '·'
    L.push(ln(s(`${glyph} `, idx >= 0 ? wsCls(w.id as WorkspaceId) : 'dim', a), s(pad(lc(w.name), 14), 'txt', a), s(pad(w.word.toLowerCase(), 8), 'dim', a), s(`${open} to do`, 'num', a)))
  }
  void x
  return L
}

/** The start of a row for a whole day: an all-day event, or a date written in Notes. */
const wholeSegs = (e: SampleAllDay): Seg[] => [s(e.due ? '◆ ' : '▌ ', e.due ? 'hot' : 'dim'), s(pad(wholeWord(e), 9), 'num')]

/** What can't be undone: the first click asks, the second does it. */
const askSeg = (ctx: Ctx, key: string, word: string, act: string): Seg => {
  const sure = ctx.ui.x.delAsk === key
  return s(`▸ ${word}${sure ? '?' : ''}`, sure ? 'lens on' : 'lens', act)
}

function todoRow(ctx: Ctx, t: Ctx['view']['todos'][number], withTimer: boolean): Line {
  const n = ctx.narrow
  const a = `todo:${t.id}`
  const head = [s('- ', '', a), s(t.done ? '[x]' : '[ ]', 'fn', a), s(' ', '', a)]
  if (ctx.ui.x.editTodo === t.id) return { s: [s('- [ ] ', 'punc')], slot: 'editTodo', id: a }
  const cls = t.done ? 'txt done' : 'txt'
  const sure = ctx.ui.x.delAsk === t.id
  const tools = ctx.live && !ctx.hub ? [] : [
    s(' ✎ ', 'lens', `edit:${t.id}`), s(sure ? ' delete? ' : ' ✕ ', sure ? 'lens on' : 'lens', `del:${t.id}`),
    ...ctx.hub && !sure && !t.done && t.when !== 'Today' ? [s('today', 'lens', `tday:${t.id}`)] : [],
  ]
  const row = n
    ? ln(...head, ...padded(trunc(lc(t.text), 19), 20, cls, a), s(pad(lc(t.when), 6), 'dim', a), s(t.urgent ? '! ' : '  ', 'hot', a), withTimer ? timerSeg(ctx, t) : s(''), ...tools)
    : ln(...head, ...(ctx.hub ? padded(trunc(lc(t.text), 24), 25, cls, a) : padded(trunc(lc(t.text), 28), 30, cls, a)), s(pad('#' + t.ws, 13), wsCls(t.ws), a), s(pad(t.length, 5), 'num', a), s(pad(lc(t.when), 9), 'dim', a), s(t.urgent ? '!' : ' ', 'hot', a), s(' '), withTimer ? timerSeg(ctx, t) : s(''), ...tools)
  return { ...anchor(marked(row, changes.todo(ctx.state, t.id)), a) }
}

/** The day, 8 AM to 10 PM: busy and free hours, labels on the first hour of each block, now at 5:20 PM. */
export function day(ctx: Ctx): Line[] {
  const n = ctx.narrow
  const W = ctx.cols?.side ?? 99
  const tight = !n && W < 62
  const cells = n ? 6 : tight ? 8 : 12
  const room = n ? 99 : W - 10 - cells
  const st = ctx.state
  const data = st.data
  const now = nowOf(data)
  const next = nextEvent(data)
  const L: Line[] = [ln(s('$ waypoint day --today', 'fn')), ln(s(`  ${lc(now.dateShort)} · 8 am to 10 pm`, 'com'))]
  const allDay = [
    ...data.events.filter((e) => e.kind === 'deadline').map((e) => s(`◆ ${lc(e.title)} `, 'hot')),
    ...wholeDays(data).filter((e) => e.day === ctx.view.now.day).map((e) => s(`${e.due ? '◆ ' : '▌ '}${lc(e.title)} `, e.due ? 'hot' : 'txt', e.due ? `due:${e.due}` : '')),
  ]
  L.push(ln(s(' all day ', 'dim'), s('┊ ', 'faint'), ...(allDay.length ? allDay : [s(emptyWord(ctx, 'week', 'none today'), 'faint')])))
  for (let h = 8; h < 22; h++) {
    const nowRow = h === Math.floor(now.hour)
    const segs: Seg[] = [s(t12c(h).padStart(5) + ' ', nowRow ? 'hot' : 'dim'), s('┊ ', 'faint')]
    const ev = data.events.find((e) => (e.start <= h + 0.5 && h + 0.5 < e.end) || (h <= e.start && e.start < h + 1))
    const fr = data.free.find((f) => f.start <= h + 0.5 && h + 0.5 < f.end)
    if (ev) {
      const past = ev.end <= now.hour
      const done = !!st.eventDone[eventKey(ev)]
      const a = `ev:${eventKey(ev)}`
      const picked = st.pickedEvent === eventKey(ev)
      segs.push(s((past || done ? '▒' : '█').repeat(cells), past || done ? 'faint' : wsCls(ev.ws), a))
      const first = h <= ev.start && ev.start < h + 1
      const one = ev.end <= h + 1
      const tail = `${one ? ` ${t12(ev.start)}` : ''}${done ? ' ✓' : ''}`
      if (first) segs.push(s(`  ${picked ? '▸ ' : ''}${trunc(lc(ev.title), Math.max(8, room - len(tail) - (picked ? 2 : 0) - (nowRow ? 16 : 0)))}${tail}`, past || done ? 'dim' : wsCls(ev.ws), a, `event:${ev.title}`))
      else if (h - 1 <= ev.start && ev.start < h && !(tight && nowRow)) segs.push(s(`  ${t12(ev.start)} to ${t12(ev.end)}`, 'dim', a))
    } else if (fr) {
      segs.push(s('░'.repeat(cells), 'faint'))
      if (!(fr.start <= h - 0.5 && h - 0.5 < fr.end) && !(tight && nowRow)) segs.push(s(`  free ${t12(fr.start)} to ${t12(fr.end)}`, 'dim'))
    } else segs.push(s('·'.repeat(cells), 'faint'))
    if (nowRow) segs.push(s(`  ◀ now ${lc(now.time)}`, 'hot'))
    L.push({ s: segs, wrap: n })
  }
  const blocks = data.free.length
  L.push(blank(), ln(s(`// █ busy  ▒ past or done  ░ free  · ${data.stats.freeHours.toFixed(1)}h free in ${blocks} blocks. click an event`, 'com tip')))
  L.push(blank(), ln(s('$ waypoint next', 'fn')))
  if (next) {
    L.push(ln(s('◇ ', 'key'), s(lc(next.title), 'key', 'go:calendar'), s(`  ${t12(next.start)}, in ${untilNext(data)}`, 'num')))
    const at = whereOf(ctx, next)
    if (at.cal || at.place) L.push(ln(s('  ', ''), s(at.cal ? `calendar ${at.cal}` : '', wsCls(next.ws)), s(at.place ? `  place ${at.place}` : '', 'dim')))
  } else L.push(ln(...emptySegs(ctx, 'week', s(`  ${noNext(data)}`, 'dim'))))
  const pk = ctx.view.pickedEvent
  if (pk) {
    L.push(blank(), ln(s('$ waypoint event', 'fn')), ln(s('◆ ', 'key'), s(lc(pk.title), 'br b')))
    const at = [whereOf(ctx, pk).cal, whereOf(ctx, pk).place].filter(Boolean).join('  ')
    L.push(ln(s('  ', ''), s(`${t12(pk.start)} to ${t12(pk.end)}`, 'num'), ...(at ? [s(`  ${at}`, 'dim')] : [])))
    L.push(lensRow('  ', [s(pk.done ? '[done]' : '[not done]', pk.done ? 'lens on' : 'lens', `evdone:${pk.key}`), s('remove', 'lens', `evrm:${refOf(pk)}`), s('waypoint only', 'dim')]))
  }
  L.push(...removalLines(ctx))
  return L
}


// ---- <workspace>.ws and `waypoint ls`

const MODES = [['close', 'close tab'], ['sleep', 'sleep'], ['live', 'keep open']] as const

export function wsDoc(ctx: Ctx): Line[] {
  const v = ctx.view
  const w = v.workspace
  const st = ctx.state
  const c = wsCls(w.id)
  const n = ctx.narrow
  const data = st.data
  const now = nowOf(data)
  const L: Line[] = [
    ln(s('# ', 'com'), s(`${w.id}.ws`, `${c} b`), s(`  ·  ${lc(w.sub)}`, 'com')),
    lensRow('', [
      s('▸ open all', 'lens', 'openAll'), s('▸ close…', ctx.ui.closing ? 'lens on' : 'lens', 'closeWs'), s('▸ save tabs', 'lens', 'saveTabs'),
      s('▸ add last window', 'lens', 'addLast'), !n && s('▸ file front window here', 'lens', 'fileHere'), !n && s('▸ hide all', 'lens', 'park'),
    ]),
  ]
  if (n) L.push(lensRow('', [s('▸ file front window here', 'lens', 'fileHere'), s('▸ hide all', 'lens', 'park')]))
  if (!ctx.live) L.push(lensRow('', [s('▸ rename', 'dim'), s('▸ delete…', 'dim'), s('fixed workspace: it cannot be renamed or deleted', 'com')]))
  if (ctx.hub) {
    if (v.workspaceList.find((y) => y.id === w.id)?.fixed) L.push(lensRow('', [s('fixed workspace', 'com')]))
    else {
      L.push(lensRow('', [s('▸ rename', ctx.ui.x.renaming ? 'lens on' : 'lens', 'wsrename'), s('▸ delete…', ctx.ui.x.deleting ? 'lens on' : 'lens', 'wsdelete')]))
      if (ctx.ui.x.renaming) L.push({ s: [s('rename', 'key'), s(': ', 'punc')], slot: 'renameWs' })
      if (ctx.ui.x.deleting) L.push(lensRow('', [s(`delete ${lc(w.name)}? its saved tabs are forgotten`, 'hot'), s('▸ yes, delete', 'lens', 'wsdelete:yes'), s('▸ cancel', 'lens', 'wsdelete:no')]))
    }
  }
  const guess = about(w.windows)
  if (ctx.ui.closing) L.push({ s: [s('close_note', 'key'), s(': ', 'punc')], slot: 'closeNote' })
  L.push(
    ln(s('name', 'key'), s(': ', 'punc'), s(lc(w.name), 'str')),
    ln(s('state', 'key'), s(': ', 'punc'), s(pad(`${stateGlyph(w)} ${lc(w.state)}`, 10), 'str'), s(`# ${w.live} live · ${w.windows.length - w.live} hidden`, 'com')),
    ln(s('memory', 'key'), s(': ', 'punc'), s(pad(`${guess}${w.memGb.toFixed(1)}G`, guess ? 7 : 6), 'num'), s(bar(w.memShare, n ? 10 : 20), c), s(`  # of the ${data.memBudgetGb}G budget${guess && ', ≈ estimated'}`, 'com')),
  )
  const note = st.wsLeftOff[w.id]
  const dates = datesOf(w.id)
  const fresh = note !== data.wsLeftOff[w.id]
  if (note) L.push(marked(ln(s('left_off', 'key'), s(': ', 'punc'), s(`"${note}"`, 'str'), s(ctx.hub ? (ctx.hub.closed[w.id] ? `   # written ${lc(ctx.hub.closed[w.id])}` : '') : ctx.live ? '' : `   # written ${fresh ? `today, ${lc(now.time)}` : dates.closed}`, 'com')), fresh ? 'add' : undefined))
  if (!ctx.live) L.push(
    ln(s('last_opened', 'key'), s(': ', 'punc'), s(`"${fresh ? 'today, ' + lc(now.time) : dates.opened}"`, 'str')),
    ln(s('last_closed', 'key'), s(': ', 'punc'), s(`"${fresh ? 'today, ' + lc(now.time) : dates.closed}"`, 'str')),
    ln(s('chrome_window', 'key'), s(': ', 'punc'), s(dates.chrome && !fresh ? 'open' : 'closed', dates.chrome && !fresh ? 'str' : 'dim')),
  )

  if (ctx.hub) {
    for (const k of ['opened', 'closed'] as const) {
      const at = ctx.hub[k][w.id]
      L.push(ln(s(`last_${k}`, 'key'), s(': ', 'punc'), s(at ? `"${lc(at)}"` : 'null', at ? 'str' : 'dim')))
    }
    const chrome = !!data.wsTimes?.[w.id]?.chrome
    L.push(ln(s('chrome_window', 'key'), s(': ', 'punc'), s(chrome ? 'open' : 'closed', chrome ? 'str' : 'dim')))
  }

  L.push(blank(), ln(s('windows', 'key'), s(':', 'punc'), s(n ? '' : '   # ▸ hide or ▸ show one; close… puts them all away', 'com tip')))
  if (ctx.hub) L.push(...liveWindows(ctx, w.id))
  for (const win of ctx.hub ? [] : w.windows) {
    const live = win.mode === 'live'
    const a = `flip:${w.id}:${win.index}`
    const wk = `${w.id}:${win.index}`
    const gone = !!ctx.ui.x.closedWin[wk]
    const flip = gone ? s('▸ reopen', 'lens', `reopen:${wk}`) : s(live ? '▸ hide' : '▸ show', 'lens', a)
    const mode = s(pad(gone ? 'closed' : live ? 'live' : 'hidden', 8), gone ? 'hot' : live ? 'num' : 'dim')
    const row = n
      ? ln(s('  - ', 'punc'), s(pad(trunc(lc(win.title), 16), 17), 'str'), mode, flip)
      : ln(s('  - ', 'punc'), s('app', 'key'), s(': ', 'punc'), s(pad(`"${lc(win.app)}"`, 12), 'str'), s('title', 'key'), s(': ', 'punc'), s(pad(`"${lc(win.title)}"`, 22), 'str'), s('mode', 'key'), s(': ', 'punc'), mode, s(pad(`${win.memGb.toFixed(2)}G`, 8), 'num'), flip)
    L.push(marked(row, changes.window(st, w.id, win.index)))
  }

  L.push(blank(), ln(s('tabs', 'key'), s(':', 'punc'), s(n ? '' : '   # saved chrome tabs, and what happens to each when I close this workspace', 'com tip')))
  for (const t of v.tabs) {
    const opts: Seg[] = MODES.flatMap(([m, label], i) => {
      const on = t.mode === m
      return [s(i ? ' ' : ''), s(on ? `[${label}]` : ` ${label} `, on ? 'br' : 'dim', `tab:${w.id}:${t.index}:${m}`)]
    })
    const mk = changes.tab(st, w.id, t.index)
    const canOpenTab = !ctx.live || (!!ctx.hub && !!ctx.more && !!st.wsTabs[w.id]?.[t.index]?.url)
    const tools = [s('  '), ...canOpenTab ? [s('▸ open', 'lens', `tabopen:${w.id}:${t.index}`), s(' ')] : [], askSeg(ctx, `tab:${w.id}:${t.index}`, 'remove', `tabforget:${w.id}:${t.index}`)]
    if (n) {
      L.push(marked(ln(s('  - ', 'punc'), s(`"${trunc(lc(t.title), 30)}"`, 'str'), ...tools), mk))
      L.push(marked(ln(s('    on_close', 'key'), s(': ', 'punc'), ...opts), mk))
    } else {
      const tight = (ctx.cols?.main ?? 101) < 101
      L.push(marked(ln(s('  - ', 'punc'), s(tight ? pad(`"${trunc(lc(t.title), 19)}"`, 22) : pad(`"${trunc(lc(t.title), 24)}"`, 27), 'str'), ...tight ? [s(pad(trunc(t.site, 13), 14), 'dim')] : [s(pad(t.site, 21), 'dim')], ...opts, ...tools), mk))
    }
  }

  if (!v.tabs.length) L.push(ln(s('  []', 'punc'), s('   # no saved tabs: ▸ save tabs keeps the chrome window you used last', 'com')))
  L.push(blank(), ln(s('links', 'key'), s(':', 'punc')))
  for (const l of data.wsLinks[w.id] ?? []) L.push(ln(s('  - ', 'punc'), s(pad(`"${lc(l.label)}"`, 24), 'str'), s(`# ${l.site}`, 'com')))

  if (w.id === 'internships') L.push(...internships(ctx))

  L.push(blank(), ln(s('todo', 'key'), s(':', 'punc')))
  for (const t of w.todos) {
    const a = `todo:${t.id}`
    L.push(anchor(marked(ln(s('  - ', 'punc', a), s(t.done ? '[x]' : '[ ]', 'fn', a), s(' ', '', a), ...padded(trunc(lc(t.text), n ? 18 : 31), n ? 19 : 32, t.done ? 'txt done' : 'txt', a), s(pad(t.length, 5), 'num', a), s(pad(lc(t.when), n ? 5 : 9), 'dim', a), s(t.urgent ? '!' : ' ', 'hot', a), s('  '), timerSeg(ctx, t)), changes.todo(st, t.id)), a))
  }
  L.push({ s: [s('  + ', 'dim')], slot: 'addWsTodo' })
  L.push(blank(), ln(s('events', 'key'), s(':', 'punc'), s('   # this week', 'com')))
  const evs = data.week.filter((e) => e.ws === w.id)
  for (const e of evs) {
    L.push(ln(s('  - ', 'punc'), s(pad(lc((data.weekDays[e.day] ?? '').slice(0, 3)), 5), 'dim'), s(pad(t12(e.start), 10), 'num'), s(lc(e.title), e.kind === 'deadline' ? 'hot' : 'key')))
  }
  if (!evs.length) L.push(ln(s('  []', 'punc'), s('   # nothing this week', 'com')))
  L.push(blank(), ln(s('notes', 'key'), s(':', 'punc'), s(`   # workspaces/${w.id}/`, 'com')))
  const pages: { id: string; title: string; edited: string }[] = ctx.hub ? ctx.hub.pages.filter((x) => x.folder === w.name) : data.notes.filter((x) => noteWs(x, data.notePaths) === w.id)
  for (const p of pages) L.push(ln(s('  - ', 'punc'), s(lc(p.title), 'link', `note:${p.id}`, `note:${p.id}`), s(`  ${lc(p.edited)}`, 'dim')))
  for (const p of ctx.ui.x.pages.filter((y) => y.path.startsWith(`workspaces/${w.id}/`))) L.push(ln(s('  - ', 'punc'), s(lc(p.title), 'link', `note:${p.id}`, `note:${p.id}`), s('  new', 'dim')))
  if (!ctx.live || ctx.hub) L.push({ s: [s('  + ', 'dim')], slot: 'newNote' })
  return L
}

/** Live: every window of a workspace, closed ones too, each with what can be done with it. */
function liveWindows(ctx: Ctx, ws: WorkspaceId): Line[] {
  const n = ctx.narrow
  const gb = new Map((ctx.hub?.workspaces.find((w) => w.id === ws)?.windows ?? []).map((w) => [Number(w.key), w]))
  const rows = winRows(ctx, ws)
  const L: Line[] = []
  for (const r of rows) {
    const at = `${ws}:${r.i}`
    const closed = r.status === 'CLOSED'
    const open = r.status === 'OPEN'
    const go = `win:${at}`
    const flip = closed ? s('▸ reopen', 'lens', `reopen:${at}`) : s(open ? '▸ hide' : '▸ show', 'lens', `wflip:${at}`)
    const word = s(pad(winWord(ctx, r), 11), closed ? 'hot' : open ? 'num' : 'dim', go)
    L.push(n
      ? ln(s('  - ', 'punc'), s(pad(trunc(lc(r.title), 16), 17), 'str', go), word, flip)
      : ln(s('  - ', 'punc'), s('app', 'key'), s(': ', 'punc'), s(pad(`"${trunc(lc(r.app), 10)}"`, 12), 'str', go), s('title', 'key'), s(': ', 'punc'), s(pad(`"${trunc(lc(r.title), 19)}"`, 22), 'str', go), s('mode', 'key'), s(': ', 'punc'), word, s(pad(`${gb.get(r.i)?.estimated ? '≈' : ''}${(gb.get(r.i)?.memGb ?? 0).toFixed(2)}G`, 8), 'num'), flip))
    L.push(lensRow('    ', [
      r.locked ? s(closed ? 'locked' : 'locked: it is not closed', 'dim') : closed ? s('▸ forget', 'lens', `wforget:${at}`) : s('▸ close', 'lens', `wclose:${at}`),
      s(r.locked ? '▸ unlock' : '▸ lock', 'lens', `wlock:${at}`),
      s('▸ file to…', ctx.ui.x.winFile === String(r.i) ? 'lens on' : 'lens', `wpick:${at}`),
    ]))
    if (ctx.ui.x.winFile === String(r.i)) L.push(lensRow('    ', ctx.view.workspaceList.filter((y) => y.id !== ws).map((y) => s(`▸ ${lc(y.name)}`, 'lens', `wfile:${r.i}:${y.id}`))))
  }
  if (!rows.length) L.push(ln(s('  []', 'punc'), s('   # no windows', 'com')))
  return L
}

/** An added workspace: its name, state, saved tabs and a left-off note; rename and delete work here. */
export function extraWsDoc(ctx: Ctx, id: string): Line[] {
  const w = ctx.view.workspaceList.find((y) => y.id === id)
  const L: Line[] = []
  if (!w) return [ln(s('// this workspace was deleted', 'com'))]
  L.push(
    ln(s('# ', 'com'), s(`${key(w.name)}.ws`, 'br b'), s('  ·  added here', 'com')),
    lensRow('', [s('▸ save tabs', 'lens', 'saveTabs'), s('▸ add last window', 'lens', 'addLast'), s('▸ rename', ctx.ui.x.renaming ? 'lens on' : 'lens', 'wsrename'), s('▸ delete…', ctx.ui.x.deleting ? 'lens on' : 'lens', 'wsdelete')]),
  )
  if (ctx.ui.x.renaming) L.push({ s: [s('name', 'key'), s(': ', 'punc')], slot: 'renameWs' })
  if (ctx.ui.x.deleting) L.push(lensRow('', [s(`delete ${lc(w.name)}? its saved tabs are forgotten`, 'hot'), s('▸ yes, delete', 'lens', 'wsdelete:yes'), s('▸ cancel', 'lens', 'wsdelete:no')]))
  L.push(
    ln(s('name', 'key'), s(': ', 'punc'), s(lc(w.name), 'str')),
    ln(s('state', 'key'), s(': ', 'punc'), s(lc(w.word), 'str'), s('   # no windows yet', 'com')),
    ln(s('left_off', 'key'), s(': ', 'punc'), s(w.leftOff ? `"${w.leftOff}"` : 'null', 'str')),
    blank(), ln(s('tabs', 'key'), s(':', 'punc')),
  )
  w.tabs.forEach((t, i) => L.push(ln(s('  - ', 'punc'), s(pad(`"${trunc(lc(t.title), 24)}"`, 27), 'str'), askSeg(ctx, `tab:${id}:${i}`, 'remove', `tabforget:${id}:${i}`))))
  if (!w.tabs.length) L.push(ln(s('  []', 'punc'), s('   # nothing saved', 'com')))
  return L
}

/** Internships only: the zero2sudo story check and the internships it suggested. */
function internships(ctx: Ctx): Line[] {
  const n = ctx.narrow
  const checked = ctx.state.log.find((e) => e.verb === 'Checked')
  const L: Line[] = [
    blank(),
    ...ctx.live ? [] : [
    ln(s('sheet', 'key'), s(': ', 'punc'), s(ctx.ui.x.sheet ? `"${ctx.ui.x.sheet}"` : 'null', ctx.ui.x.sheet ? 'str' : 'dim'), s('   # the google sheet add writes to', 'com tip')),
    { s: [s('  link ', 'dim')], slot: 'sheet' } as Line],
    // Live the link is only ever written: what it points at is never shown.
    ...ctx.hub?.canSheet ? [
    ln(s('sheet', 'key'), s(': ', 'punc'), s(ctx.sheetLinked == null ? 'null' : ctx.sheetLinked ? '"linked"' : '"not linked"', ctx.sheetLinked ? 'str' : 'dim'), s('   # the google sheet add writes to', 'com tip')),
    { s: [s('  link ', 'dim')], slot: 'sheet' } as Line] : [],
    ln(s('story', 'key'), s(':', 'punc'), s(n ? '' : "   # zero2sudo's instagram story, read only on a click", 'com')),
    lensRow('  ', [s('▸ check zero2sudo', 'lens', 'story'), s(n ? 'opens a background tab' : 'opens it in a background chrome tab, asks chatgpt once', 'dim')]),
    marked(ln(s('  last_check', 'key'), s(': ', 'punc'), s(checked ? `"today, ${lc(checked.time)}"` : `"${lc(ctx.state.data.storyCheck.last)}"`, 'str'), s(checked ? '   # nothing new' : '', 'com')), checked ? 'mod' : undefined),
    ln(s('  frames', 'key'), s(': ', 'punc'), s(pad(String(ctx.state.data.storyCheck.frames), 5), 'num'), s('found', 'key'), s(': ', 'punc'), s(String(ctx.state.data.storyCheck.found), 'num')),
    blank(),
    anchor(ln(s('suggested', 'key'), s(':', 'punc'), s(n ? '' : '   # add writes a row to the summer 2027 sheet', 'com tip')), 'suggested'),
  ]
  for (const x of ctx.view.suggestions) {
    const state = x.state
    L.push(state
      ? lensRow('  ', [s(state === 'added' ? '✓ added to the sheet' : 'skipped', state === 'added' ? 'str' : 'dim')])
      : lensRow('  ', [s('▸ add to sheet', 'lens', `sugAdd:${x.index}`), s('▸ skip', 'lens', `sugSkip:${x.index}`)]))
    const skip = state === 'skipped'
    const row = n
      ? ln(s('  - ', 'punc'), ...padded(lc(x.company), 22, skip ? 'txt done' : 'str'), s(lc(x.deadline), skip ? 'dim' : 'num'))
      : ln(s('  - ', 'punc'), ...padded(lc(x.company), 22, skip ? 'txt done' : 'str'), ...padded(trunc(lc(x.role), 28), 30, skip ? 'txt done' : 'txt'), s(ctx.live ? '' : pad(lc(x.place), 10), 'dim'), s(lc(x.deadline), skip ? 'dim' : 'num'))
    L.push(marked(row, state ? 'mod' : undefined))
  }
  return L
}



// ---- inbox.mbox and <id>.eml

export function lastSync(ctx: Ctx): string {
  if (ctx.live) return ctx.state.data.status.find((r) => r.name === 'Google sync')?.detail ?? ''
  const e = ctx.state.log.find((x) => x.verb === 'Synced' && x.what.startsWith('Gmail'))
  return e ? `synced ${lc(e.time)}: ${lc(e.what)}` : 'not synced yet'
}

export function inboxDoc(ctx: Ctx): Line[] {
  const v = ctx.view
  const f = ctx.state.mailFilter
  const n = ctx.narrow
  const tab = (id: 'all' | 'priority', label: string) => s(f === id ? `[${label}]` : ` ${label} `, f === id ? 'br' : 'dim', `filter:${id}`)
  const L: Line[] = [
    lensRow('', [s('▸ sync now', 'lens', 'syncMail'), s(ctx.ui.x.down ? 'backend down' : lastSync(ctx), ctx.ui.x.down ? 'hot' : 'dim')]),
    ln(s('$ waypoint mail --primary', 'fn')),
    ln(tab('all', `all ${v.mailCounts.all}`), s(' '), tab('priority', `${n ? 'reply / priority' : 'needs reply / priority'} ${v.mailCounts.priority}`)),
    blank(),
  ]
  if (ctx.ui.x.down) {
    L.push(ln(s('✗ ', 'hot'), s("couldn't load mail: the backend is down", 'hot')), ln(s('// the list comes back when sync works again', 'com')))
    return L
  }
  for (const [i, m] of v.mails.entries()) {
    const a = `mail:${m.id}`
    const sel = m.id === v.mail.id
    const unread = isUnread(m)
    const flag = s(m.priority ? ' ⚑ ' : ' ⚐ ', m.priority ? 'num tap' : 'dim tap', `prio:${m.id}`)
    const row = n
      ? ln(s(sel ? '▶' : ' ', 'br', a), s(unread ? '●' : '·', unread ? 'hot' : 'faint', a), flag, s(pad(trunc(lc(m.from), 16), 17), 'key', a), s(pad(trunc(lc(m.subject), 14), 15), 'txt', a), s(m.age.padStart(3), 'dim', a))
      : ln(s(sel ? '▶ ' : '  ', 'br', a), s(unread ? '●' : '·', unread ? 'hot' : 'faint', a), flag, s(ctx.live ? String(i + 1).padStart(2) : m.id, 'num', a), s(m.age.padStart(4), 'dim', a), s('  ', '', a), s(pad(trunc(lc(m.from), 20), 22), 'key', a), s(pad(trunc(lc(m.subject), 30), 31), 'txt', a), ...(ctx.live && !m.count ? [] : [s(`×${m.count ?? 1}`, 'dim', a)]))
    L.push(anchor(marked(row, changes.priority(ctx.state, m.id)), a))
  }
  if (!v.mails.length) L.push(ln(...emptySegs(ctx, 'mail', s(f === 'priority' ? '// nothing flagged: flag a thread with ⚐' : '// no mail yet: sync now', 'com'))))
  L.push(blank(), prose(`// ● unread   ×N messages   ⚑ priority: a waypoint flag, never a gmail label`, 'com tip'))
  return L
}

export function threadDoc(ctx: Ctx): Line[] {
  const m = ctx.view.mail
  const n = ctx.narrow
  const x = ctx.ui.x
  const L: Line[] = [
    lensRow('', [(!ctx.live || !!ctx.more) && s(m.original ? '▸ cleaned view' : '▸ original', m.original ? 'lens on' : 'lens', 'original'), s('▸ open in gmail', 'lens', 'gmail'), s(m.priority ? '▸ remove priority' : '▸ mark priority', 'lens', `prio:${m.id}`)]),
  ]
  if (x.down) return [...L, ln(s('✗ ', 'hot'), s("couldn't load this thread: the backend is down", 'hot'))]
  const link = MAIL_LINK[m.id]
  const att = ATTACH[m.id] ?? []
  const footer = [blank(), prose('// waypoint reads mail. it never sends, replies or drafts: answer in gmail', 'com tip')]
  const labels = ln(s('Labels', 'key'), s(': ', 'punc'), s(m.needsReply ? 'needs-reply' : 'fyi', m.needsReply ? 'hot' : 'dim'), ...(ctx.live ? [] : [s(', ', 'punc'), s(m.ws, wsCls(m.ws))]))
  const flagged = marked(ln(s('X-Waypoint-Priority', 'key'), s(': ', 'punc'), s(m.priority ? 'yes' : 'no', m.priority ? 'num' : 'dim', `prio:${m.id}`), s(n ? '' : '   # waypoint only, never a gmail label', 'com tip')), changes.priority(ctx.state, m.id))
  // Live, the whole thread is read from the app and drawn under the headers (the mailBody slot).
  if (ctx.live && ctx.more) {
    if (m.original) L.push(ln(s('// the email as sent, sandboxed', 'com')))
    L.push(
      ln(s('Subject', 'key'), s(': ', 'punc'), s(m.subject, 'str')),
      labels,
      flagged,
      ln(s('---', 'faint')),
      ln(s('From', 'key'), s(': ', 'punc'), s(m.from, 'str')),
      ln(s('Sent', 'key'), s(': ', 'punc'), s(m.sent?.date ?? `${m.age} ago`, 'num')),
      blank(),
      { s: [], slot: 'mailBody' },
    )
    return [...L, ...footer]
  }
  if (m.original) {
    L.push(
      ln(s('// the email as sent, sandboxed', 'com')),
      ln(s('From', 'key'), s(': ', 'punc'), s(m.from, 'str')),
      ln(s('To', 'key'), s(': ', 'punc'), s(m.sent?.to ?? '', 'str')),
      ln(s('Date', 'key'), s(': ', 'punc'), s(m.sent?.date ?? '', 'num')),
      ln(s('Subject', 'key'), s(': ', 'punc'), s(m.subject, 'str')),
      blank(),
      ...m.body.map((b) => prose(b)),
      blank(),
      lensRow('', [s(x.images ? '✓ images loaded' : '▸ load images', x.images ? 'str' : 'lens', x.images ? '' : 'images'), s(x.images ? '' : 'images stay blocked until you ask', 'dim')]),
    )
  } else {
    L.push(
      ln(s('Subject', 'key'), s(': ', 'punc'), s(m.subject, 'str')),
      labels,
      flagged,
      ln(s('---', 'faint')),
      ...ctx.live ? [] : [ln(s('message 1 of 1', 'com'))],
      ln(s('From', 'key'), s(': ', 'punc'), s(m.from, 'str')),
      ln(s('Sent', 'key'), s(': ', 'punc'), s(m.sent?.date ?? `${m.age} ago`, 'num')),
      blank(),
      ...m.body.map((b) => prose(b)),
    )
  }
  if (!ctx.live && link) L.push(blank(), ln(s('↗ ', 'dim'), s(link.label, 'link', 'maillink'), s(`  ${link.url}`, 'dim')))
  if (!ctx.live) L.push(blank(), ln(s('Attachments', 'key'), s(': ', 'punc'), s(att.length ? att.join(', ') : 'none', att.length ? 'str' : 'dim')))
  L.push(...footer)
  return L
}


// ---- week.ics

/** Room for the hour labels, and a day's column when nothing limits it. */
const LEFT = 8
const DAY_W = 17

function weekDays(data: DemoData, offset: number): string[] {
  if (offset === 0) return data.weekDays.map(lc)
  const mon = nowOf(data).monday
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 7 * offset + i)
    return `${lc(d.toLocaleString('en-US', { weekday: 'short' }))} ${d.getDate()}`
  })
}

export function calDoc(ctx: Ctx): Line[] {
  const month = ctx.state.calView === 'month'
  const L: Line[] = [
    lensRow('', [
      s('▸ week', month ? 'lens' : 'lens on', 'calview:week'), s('▸ month', month ? 'lens on' : 'lens', 'calview:month'),
      s(`▾ ${lc(month ? ctx.view.miniMonth.label : ctx.view.week.range)}`, 'lens', 'calpick'),
      (!ctx.live || !!ctx.more) && s('▸ google calendar', 'lens', 'gcal'),
    ]),
  ]
  return [...L, ...(month ? monthGrid(ctx) : weekGrid(ctx))]
}

/** Practice minutes by day: the sessions, plus the running one growing today. */
export function practiceByDay(ctx: Ctx): number[] {
  const out = Array<number>(7).fill(0)
  for (const x of ctx.view.practice.sessions) out[x.day] += x.minutes
  if (ctx.view.practice.running) out[ctx.view.now.day] += Math.round((ctx.state.practice.startedS ?? 0) / 60)
  return out
}

/** Removing an event: the question for one that repeats, and Undo. */
function removalLines(ctx: Ctx): Line[] {
  const { removing, removedNow } = ctx.state
  const L: Line[] = []
  if (removing) {
    L.push(ln(s(`remove ${trunc(lc(removing.title), 24)}? it repeats`, 'hot')))
    L.push(lensRow('', [s('only this one', 'lens', 'evrmgo:one'), s('every one', 'lens', 'evrmgo:all'), s('keep', 'lens', 'evkeep')]))
  }
  if (removedNow) L.push(lensRow('', [s(`removed ${trunc(lc(removedNow.title), 20)}${removedNow.every ? ', every one' : ''}`, 'txt'), s('undo', 'lens', `evback:${removedNow.id}`)]))
  return L
}
/** Everything that was removed, to put back. */
function removedList(ctx: Ctx): Line[] {
  const removed = ctx.state.data.removed ?? []
  if (!removed.length) return []
  const L = [blank(), ln(s('## ', 'kw'), s('removed', 'fn'), s(`  ${removed.length}, still in google`, 'com'))]
  for (const x of removed) L.push(ln(s(trunc(lc(x.title), 18), 'txt'), s(`  ${x.every ? 'every one' : lc(x.when)}  `, 'dim'), s('put back', 'lens', `evback:${x.id}`)))
  return L
}

function weekGrid(ctx: Ctx): Line[] {
  const wk = ctx.view.week
  const off = ctx.state.weekOffset
  const data = ctx.state.data
  const now = nowOf(data)
  const days = weekDays(data, off)
  const CW = Math.max(10, Math.min(DAY_W, Math.floor(((ctx.cols?.main ?? 999) - LEFT) / 7)))
  const slim = CW < 15
  const L: Line[] = [{ ...ln(s(`// week.ics: ${lc(wk.range)} · ${lc(wk.label)}`, 'com'), s(' · read only, changes are made in google calendar', 'com tip')), wrap: true }, ...removalLines(ctx), blank()]
  const nowH = Math.floor(now.hour)
  const done = ctx.state.eventDone
  const picked = ctx.state.pickedEvent
  const td = ctx.view.now.day
  const past = (e: { day: number; end: number }) => off === 0 && (e.day < td || (e.day === td && e.end <= now.hour))
  const dim = (e: SampleEvent) => past(e) || !!done[eventKey(e)]
  const state = off === 0 ? loadState(ctx, 'week') : wk.state
  if (state === 'loading') L.push(ln(s(`// loading ${lc(wk.label)}`, 'com')))
  if (state === 'failed') L.push(ln(s(`// couldn't load ${lc(wk.label)}  `, 'hot'), s('▸ retry', 'lens', 'retry:week')))
  if (ctx.narrow) {
    days.forEach((d, di) => {
      const evs = wk.events.filter((e) => e.day === di).sort((a, b) => a.start - b.start)
      const today = di === td && off === 0
      L.push(ln(s('## ', 'kw'), s(d, today ? 'br b' : 'fn', `cday:${di}`), s(today ? '  today' : '', 'br')))
      let nowShown = !today
      const whole = wk.allDay.filter((e) => e.day === di)
      for (const e of whole) L.push(ln(...wholeSegs(e), s(trunc(lc(e.title), 24), e.due ? 'hot' : 'txt', e.due ? `due:${e.due}` : '')))
      for (const e of evs) {
        if (!nowShown && e.start > now.hour) {
          L.push(ln(s(`━━ now ${lc(now.time)} ━━`, 'hot')))
          nowShown = true
        }
        const a = `ev:${eventKey(e)}`
        L.push(ln(s(dim(e) ? '▒ ' : e.kind === 'deadline' ? '◆ ' : '▌ ', dim(e) ? 'faint' : e.kind === 'deadline' ? 'hot' : wsCls(e.ws), a), s(pad(t12(e.start), 9), 'num', a), s(trunc(lc(e.title), 24), dim(e) ? 'dim' : e.kind === 'deadline' ? 'hot' : 'txt', a)))
      }
      if (!nowShown) L.push(ln(s(`━━ now ${lc(now.time)} ━━`, 'hot')))
      if (!evs.length && !whole.length && state === 'ready') L.push(ln(s('·  nothing', 'faint')))
    })
  } else {
    const head: Seg[] = [s(' '.repeat(LEFT))]
    days.forEach((d, i) => {
      const today = i === td && off === 0
      head.push(s(pad(today ? (slim ? `[${d}]` : `${d} · today`) : d, CW), today ? 'br b tcol' : 'key', `cday:${i}`))
    })
    L.push(ln(...head))
    const tops = days.map((_, di) => {
      const e = wk.events.find((x) => x.day === di && x.kind === 'deadline' && x.end - x.start >= 8)
      return [
        ...(e ? [{ t: '◆ ' + lc(e.title), c: 'hot', a: `ev:${eventKey(e)}` }] : []),
        ...wk.allDay.filter((x) => x.day === di).map((x) => ({ t: (x.due ? '◆ ' : '▌ ') + lc(x.title), c: x.due ? 'hot' : 'txt', a: x.due ? `due:${x.due}` : '' })),
      ]
    })
    for (let r = 0; r < Math.max(1, ...tops.map((x) => x.length)); r++) {
      L.push(ln(s(r ? ' '.repeat(LEFT) : 'all day ', 'dim'), ...tops.map((x) => (x[r] ? s(pad(trunc(x[r].t, CW - 1), CW), x[r].c, x[r].a) : s(pad(r ? '' : '·', CW), 'faint')))))
    }
    L.push(ln(s(' '.repeat(LEFT)), ...days.map((_, i) => s('─'.repeat(CW - 1) + ' ', i === td && off === 0 ? 'br tcol' : 'faint'))))
    for (let h = 8; h < 22; h++) {
      const nowRow = off === 0 && h === nowH
      const row: Seg[] = [s(t12c(h).padStart(LEFT - 1) + ' ', nowRow ? 'hot' : 'dim')]
      for (let di = 0; di < 7; di++) {
        const today = di === td && off === 0
        const tc = today ? ' tcol' : ''
        const e = wk.events.find((x) => x.day === di && x.start < h + 1 && x.end > h && !(x.kind === 'deadline' && x.end - x.start >= 8))
        if (today && nowRow) {
          row.push(s(pad(slim ? `◀${lc(now.time)}` : `━━ now ${lc(now.time)}`, CW), `hot${tc}`))
          continue
        }
        if (e) {
          const first = e.start >= h && e.start < h + 1
          const a = `ev:${eventKey(e)}`
          const mark = picked === eventKey(e) ? '▸' : '▌'
          const old = dim(e)
          if (e.kind === 'deadline') row.push(s(pad(first ? trunc(`${old ? '▒' : '◆'} ${lc(e.title)}`, CW - 1) : old ? '▒' : '◆', CW), `${old ? 'faint' : 'hot'}${tc}`, a))
          else row.push(s(pad(first ? trunc(`${old ? '▒' : mark}${lc(e.title)}${done[eventKey(e)] ? ' ✓' : ''}`, CW - 1) : old ? '▒' : mark, CW), `${old ? 'faint' : wsCls(e.ws)}${tc}`, a))
        } else if (today && wk.sample && data.free.some((f) => f.start <= h + 0.5 && h + 0.5 < f.end)) {
          const fr = data.free.find((f) => f.start <= h + 0.5 && h + 0.5 < f.end)
          const first = fr && !(fr.start <= h - 0.5 && h - 0.5 < fr.end)
          row.push(s('░', `faint${tc}`), s(pad(first ? ' free' : '', CW - 1), `dim${tc}`))
        } else row.push(s(pad('·', CW), `faint${tc}`))
      }
      L.push({ s: row })
    }
    const pm = practiceByDay(ctx)
    L.push(ln(s(' '.repeat(LEFT)), ...days.map(() => s('─'.repeat(CW - 1) + ' ', 'faint'))))
    L.push(ln(s('prac'.padStart(LEFT - 1) + ' ', 'dim'), ...pm.map((m, i) => s(pad(m ? `${'▰'.repeat(slim ? 1 : Math.min(6, Math.max(1, Math.round(m / 30))))} ${fmtMin(m)}${i === td && ctx.view.practice.running ? ' ▸' : ''}` : '·', CW), m ? 'w-prep' : 'faint'))))
  }
  L.push(blank(), prose(`// ▌ event  ◆ deadline  ▒ past or done  ░ free (today only)  ${ctx.narrow || !slim ? '━━' : '◀'} now  ▰ practice. click an event or a day`, 'com tip'))
  if (!wk.sample && state === 'ready' && !wk.events.length && !wk.allDay.length) L.push(ln(s(`// nothing synced for ${lc(wk.label)} yet`, 'com')))
  return L
}

function monthGrid(ctx: Ctx): Line[] {
  const mm = ctx.view.miniMonth
  const CWm = Math.max(10, Math.min(13, Math.floor((ctx.cols?.main ?? 999) / 7)))
  const L: Line[] = [ln(s(`// ${lc(mm.label)} · read only`, 'com')), blank()]
  L.push(ln(...['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => s(pad(d, CWm), 'key'))))
  const cells: (number | null)[] = [...Array<null>(mm.lead).fill(null), ...mm.cells.map((c) => c.day)]
  while (cells.length % 7) cells.push(null)
  const clock = nowOf(ctx.state.data)
  const states = new Set<string>()
  const onDay = (d: number) => {
    const date = new Date(clock.year, clock.month + ctx.state.miniMonth, d)
    const found = dayEvents(ctx.state, date)
    const thisWeek = date >= clock.monday && date < new Date(clock.monday.getFullYear(), clock.monday.getMonth(), clock.monday.getDate() + 7)
    states.add(thisWeek ? loadState(ctx, 'week') : found.state)
    return found
  }
  for (let r = 0; r < cells.length / 7; r++) {
    const wk = cells.slice(r * 7, r * 7 + 7)
    const found = wk.map((d) => (d ? onDay(d) : null))
    L.push(ln(...wk.map((d) => {
      const c = d ? mm.cells[d - 1] : null
      return s(pad(d ? `${c?.today ? '[' : ' '}${String(d).padStart(2)}${c?.today ? ']' : ' '}` : '', CWm), c?.today ? 'br b' : 'dim', d ? `cdate:${d}` : '')
    })))
    for (let k = 0; k < 2; k++) {
      L.push(ln(...wk.map((d, i) => {
        const on = found[i]
        if (!d || !on) return s(pad('', CWm), '')
        const items = [
          ...on.allDay.map((e) => ({ t: `${e.due ? '◆' : '▌'}${lc(e.title)}`, c: e.due ? 'hot' : 'dim' })),
          ...on.events.map((e) => ({ t: `▌${lc(e.title)}`, c: e.kind === 'deadline' ? 'hot' : wsCls(e.ws) })),
        ]
        const e = items[k]
        if (k === 1 && items.length > 2) return s(pad(`+${items.length - 1} more`, CWm), 'dim', `cdate:${d}`)
        return e ? s(pad(trunc(e.t, CWm - 1), CWm), e.c, `cdate:${d}`) : s(pad('', CWm), '')
      })))
    }
  }
  L.push(blank(), ln(s('// a date opens its week. ▌ event  ◆ deadline', 'com tip')))
  if (states.has('loading')) L.push(ln(s('// loading the month', 'com')))
  if (states.has('failed')) L.push(ln(s("// couldn't load every week  ", 'hot'), s('▸ retry', 'lens', 'retry:week')))
  return L
}

/** The day of the month the shown week starts on. */
const mondayDate = (data: DemoData) => nowOf(data).monday.getDate()

/** The calendar's side file: next event, the picked day, event details, mini month, practice. */
export function calSide(ctx: Ctx): Line[] {
  const v = ctx.view
  const n = ctx.narrow
  const st = ctx.state
  const pd = ctx.ui.x.pickDay ?? v.pickedEvent?.day ?? v.now.day
  const data = st.data
  const wk = v.week
  const labels = weekDays(data, st.weekOffset)
  const state = st.weekOffset === 0 ? loadState(ctx, 'week') : wk.state
  const next = nextEvent(data)
  const L: Line[] = [ln(s('$ waypoint next', 'fn')), next ? ln(s('◇ ', 'key'), s(lc(next.title), 'key'), s(`  ${t12(next.start)}, in ${untilNext(data)}`, 'num')) : ln(...emptySegs(ctx, 'week', s(`  ${noNext(data)}`, 'dim')))]
  if (next) {
    const at = whereOf(ctx, next)
    if (at.cal || at.place) L.push(ln(s('  ', ''), s(at.cal, wsCls(next.ws)), s(at.place ? `  ${at.place}` : '', 'dim')))
  }
  L.push(blank(), ln(s('## ', 'kw'), s(labels[pd] ?? 'day', 'fn'), s('  events', 'com')))
  const evs = wk.events.filter((e) => e.day === pd).sort((a, b) => a.start - b.start)
  const whole = wk.allDay.filter((e) => e.day === pd)
  for (const e of whole) L.push(ln(...wholeSegs(e), s(trunc(lc(e.title), n ? 16 : 20), e.due ? 'hot' : 'txt', e.due ? `due:${e.due}` : ''), ...(e.due ? [] : [s('  '), s('remove', 'lens', `evrm:${refOf(e)}`)])))
  for (const e of evs) {
    const d = st.eventDone[eventKey(e)]
    L.push(ln(s(e.kind === 'deadline' ? '◆ ' : '▌ ', e.kind === 'deadline' ? 'hot' : wsCls(e.ws), `ev:${eventKey(e)}`), s(pad(t12(e.start), 9), 'num', `ev:${eventKey(e)}`), s(trunc(lc(e.title), n ? 20 : 26), d ? 'txt done' : 'txt', `ev:${eventKey(e)}`)))
  }
  if (!evs.length && !whole.length) L.push(ln(s(`·  ${state === 'ready' ? 'nothing' : state === 'loading' ? 'loading' : "couldn't load"}`, 'faint')))
  const pk = v.pickedEvent
  L.push(blank(), ln(s('## ', 'kw'), s('event', 'fn')))
  if (pk) {
    let day = lc(data.weekDays[pk.day] ?? '')
    if (pk.week) {
      const date = new Date(`${pk.week}T12:00:00`)
      date.setDate(date.getDate() + pk.day)
      day = `${lc(date.toLocaleString('en-US', { weekday: 'short' }))} ${date.getDate()}`
    }
    const where = whereOf(ctx, pk)
    const at = [where.cal, where.place].filter(Boolean).join(' · ')
    L.push(ln(s(lc(pk.title), 'br b')), ln(s(`${day}  ${t12(pk.start)} to ${t12(pk.end)}`, 'num')), ...(at ? [ln(s(at, 'dim'))] : []))
    L.push(lensRow('', [s(pk.done ? '[done]' : '[not done]', pk.done ? 'lens on' : 'lens', `evdone:${pk.key}`), s('remove', 'lens', `evrm:${refOf(pk)}`)]))
    L.push(ln(s('waypoint only, never written to google', 'dim')))
  } else L.push(ln(s('// click an event to see it here', 'com')))
  L.push(...removedList(ctx))
  const mm = v.miniMonth
  // The week's load marks its own month only.
  const load: Record<number, number> = st.miniMonth !== 0 ? {} : Object.fromEntries(v.weekLoad.map((w, i) => [mondayDate(data) + i, w.hours]))
  L.push(blank(), lensRow('', [s('◂ prev', 'lens', 'mini:-1'), s(lc(mm.label), 'dim'), s('next ▸', 'lens', 'mini:1')]))
  L.push(ln(...['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'].map((d) => s(` ${d}  `, 'key'))))
  const cells: (number | null)[] = [...Array<null>(mm.lead).fill(null), ...mm.cells.map((c) => c.day)]
  while (cells.length % 7) cells.push(null)
  for (let r = 0; r < cells.length / 7; r++) {
    L.push(ln(...cells.slice(r * 7, r * 7 + 7).map((d) => {
      if (!d) return s('     ')
      const c = mm.cells[d - 1]
      const mark = c.dot && (load[d] ?? 0) > 8 ? '▪' : c.dot ? '·' : ' '
      return s(` ${c.today ? '[' : ' '}${String(d).padStart(2)}${mark}`.padEnd(5), c.today ? 'br b' : c.dot ? 'txt' : 'dim', `mday:${d}`)
    })))
  }
  L.push(ln(s('// · busy day  ▪ over 8 h  [ ] today. a day moves the week', 'com tip')))
  const pm = practiceByDay(ctx)
  const total = v.practice.hours
  L.push(blank(), ln(s('## ', 'kw'), s('practice', 'fn'), s(`  ${total} of ${v.prep.target} h`, 'num')))
  const sessions = [...v.practice.sessions].sort((a, b) => a.day - b.day)
  for (const x of sessions) L.push(ln(s(pad(lc((data.weekDays[x.day] ?? '').slice(0, 3)), 5), 'dim'), s(pad(t12(x.start), 9), 'num'), s(fmtMin(x.minutes), 'w-prep')))
  if (v.practice.running) L.push(ln(s(pad(lc((data.weekDays[v.now.day] ?? v.now.weekday).slice(0, 3)), 5), 'dim'), s(pad('now', 9), 'br'), s(`${v.practice.elapsed} ▸ growing`, 'br')))
  void pm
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

const VERDICTS = ['Accepted', 'Not accepted', 'Hint'] as const
const verdictWord = (v: (typeof VERDICTS)[number]) => (v === 'Hint' ? 'needed a hint' : v.toLowerCase())

function chips<T extends string | number>(items: readonly T[], on: T, act: (x: T) => string, label: (x: T) => string = String): Seg[] {
  return items.flatMap((x, i) => [s(i ? ' ' : ''), s(x === on ? `[${label(x)}]` : ` ${label(x)} `, x === on ? 'br' : 'dim', act(x))])
}

export function prepDoc(ctx: Ctx): Line[] {
  const p = ctx.view.prep
  const n = ctx.narrow
  const x = ctx.ui.x
  const sync = ctx.state.log.find((e) => e.verb === 'Synced' && e.what.startsWith('Obsidian'))
  const now = nowOf(ctx.state.data)
  const ps = ctx.state.data.prepSync
  const L: Line[] = [
    prose('# prep.test.py: the review queue as tests. run it to see what is due.', 'com tip'),
    prose('# a review comes back after 1, 3, 7, 14 and 30 days, then every 60', 'com tip'),
    ln(s('import', 'kw'), s(' waypoint.prep ', 'txt'), s('as', 'kw'), s(' prep', 'txt')),
    blank(),
    ln(s('HOURS', 'txt'), s(' = ', 'punc'), s(pad(String(p.hours), 5), 'num'), s(`  # this week, goal ${p.target} to ${p.targetHigh} h`, 'com')),
    ln(s('# ', 'com'), s(hoursBar(p.hours, p.target, p.targetHigh), p.hours >= p.target ? 'str' : 'w-prep'), s(`  ${p.hours} of ${p.target} to ${p.targetHigh} h`, 'com')),
    lensRow('', [s(p.running ? '▸ stop and log' : '▸ start practice timer', p.running ? 'lens on' : 'lens', 'prepTimer'), s(p.running ? 'counting up' : 'counts up, logs the minutes on stop', 'dim')]),
    ln(s('TIMER', 'txt'), s(' = ', 'punc'), s(`"${p.run}"`, p.running ? 'br' : 'str'), s(p.running ? '   # running' : '', 'br')),
  ]
  if (p.loggedMin) L.push(marked(ln(s('LOGGED', 'txt'), s(' = ', 'punc'), s(String(p.loggedMin), 'num'), s('   # minutes logged this session', 'com')), 'mod'))
  const wb = ctx.state.writeBack
  L.push(
    blank(),
    lensRow('', [s('▸ sync with obsidian', 'lens', 'prepSync'), s(ctx.live ? (ctx.state.writeBack ? `write-back would mark ${ps.wouldMarkDone.length}` : 'write-back is off') : sync ? `synced ${lc(sync.time)}: ${ps.wouldMarkDone.length} marked done` : `would mark done: ${ps.wouldMarkDone.map(lc).join(', ')}`, 'dim')]),
    ...(ctx.live && !ps.vault ? [] : [marked({ s: [s('prep', 'txt'), s('.', 'punc'), s('sync', 'fn'), s('(', 'punc'), s('vault', 'key'), s('=', 'punc'), s(`"${ps.vault}"`, 'str'), s(', ', 'punc'), s('folder', 'key'), s('=', 'punc'), s(`"${ps.folder}"`, 'str'), s(')', 'punc')], wrap: n }, sync ? 'mod' : undefined)]),
    lensRow('', [s(`▸ write done to obsidian: ${wb ? 'on' : 'off'}`, wb ? 'lens on' : 'lens', 'wb'), s(wb ? 'a sync writes status: done into the notes' : 'a sync only reads', 'dim')]),
  )
  if (x.writeAsk) L.push(lensRow('', [s('turn it on? it edits files in your vault', 'hot'), s('▸ yes, write', 'lens', 'wb:yes'), s('▸ keep off', 'lens', 'wb:no')]))
  L.push(
    { s: [s('prep', 'txt'), s('.', 'punc'), s('add', 'fn'), s('(', 'punc')], slot: 'addProblem' },
    lens(s('verdict ', 'dim'), ...chips(VERDICTS, x.addVerdict, (v) => `addv:${v}`, verdictWord), s('   confidence ', 'dim'), ...chips([1, 2, 3, 4] as const, x.addConf, (c) => `addc:${c}`)),
    prose('# a leetcode or neetcode link, or a slug like two-sum. press A to type here', 'com tip'),
    blank(),
  )
  for (const r of ctx.view.reviews) {
    const late = r.due.includes('late') || r.due === 'Today'
    const added = ctx.state.addedProblems.some((y) => y.review.problem === r.problem)
    const a = `review:${r.problem}`
    const iv = intervalFor(r.step)
    const open = x.reviewOpen === r.problem
    L.push(r.reviewed
      ? lensRow('', [s(`✓ reviewed ${lc(now.time)}${r.result ? `, ${lc(r.result.result)}, confidence ${r.result.confidence}` : ''}`, 'str'), s(`back in ${intervalFor(r.step + 1)} days`, 'dim'), canNote(ctx, r) && s('▸ note', 'lens', `pnote:${r.problem}`)])
      : lensRow('', [canOpen(ctx, r) && s('▸ open ↗', 'lens', `lcopen:${r.problem}`), s('▸ log review', open ? 'lens on' : 'lens', `rvopen:${r.problem}`), canNote(ctx, r) && s('▸ note', 'lens', `pnote:${r.problem}`), canOpen(ctx, r) && (r.done ? s('✓ finished', 'str') : s('▸ finish problem', 'lens', doneAct(ctx, r.problem))), s(`step ${r.step}, next in ${iv} ${iv === 1 ? 'day' : 'days'}`, 'dim', '', `step:${r.step}`)]))
    L.push(anchor(marked(ln(s('@due', 'fn'), s('(', 'punc'), s(`"${lc(r.due)}"`, late ? 'hot' : 'str'), s(', ', 'punc'), s('step', 'key'), s('=', 'punc'), s(String(r.step), 'num', '', `step:${r.step}`), s(', ', 'punc'), s('pattern', 'key'), s('=', 'punc'), s(`"${lc(r.pattern)}"`, 'str'), s(', ', 'punc'), s('level', 'key'), s('=', 'punc'), s(`"${ctx.live ? lc(r.difficulty ?? '—') : lc(levelOf(r.problem))}"`, 'str'), s(')', 'punc')), added ? 'add' : undefined), a))
    L.push(marked(ln(s('def ', 'kw'), s(`test_${key(r.problem)}`, 'fn'), s('():', 'punc')), added ? 'add' : undefined))
    if (open && !r.reviewed) {
      L.push(
        ln(s('    verdict = ', 'txt'), ...chips(VERDICTS, x.verdict, (v) => `rvv:${v}`, verdictWord)),
        ln(s('    confidence = ', 'txt'), ...chips([1, 2, 3, 4] as const, x.conf, (c) => `rvc:${c}`)),
        lensRow('    ', [s('▸ save', 'lens', `rvsave:${r.problem}`), s('▸ cancel', 'lens', 'rvcancel')]),
      )
    } else L.push(r.reviewed ? marked(ln(s('    assert ', 'kw'), s('reviewed', 'txt'), s(`  # ${lc(now.time)}`, 'com')), 'mod') : marked(ln(s('    ...', 'faint')), added ? 'add' : undefined))
    L.push(blank())
  }
  if (!ctx.view.reviews.length && loadState(ctx, 'prep') !== 'ready') return [...L, ln(...emptySegs(ctx, 'prep'))]
  const open = ctx.view.reviews.filter((r) => !r.reviewed)
  const over = open.filter((r) => r.due.includes('late')).length
  const due = open.filter((r) => r.due === 'Today').length
  const done = ctx.view.reviews.length - open.length
  L.push({ s: [s(`# ==== ${over} overdue · ${due} due today · ${open.length - over - due} upcoming${done ? ` · ${done} reviewed` : ''} ====`, 'num')], wrap: n })
  return L
}

/** A problem's note, read only; live, the real one is read and drawn in the problemNote slot. */
export function problemNoteDoc(ctx: Ctx): Line[] {
  const pr = ctx.ui.x.noteView ?? ''
  return [
    lensRow('', [s('▸ close', 'lens', 'pnote:'), s('read only', 'dim')]),
    ln(s('$ cat ', 'fn'), s(`${(ctx.live && slugOf(ctx.state.data, pr)) || key(pr)}.md`, 'str')),
    ...(ctx.live ? [{ s: [], slot: 'problemNote' } as Line] : problemNote(pr).map((t) => prose(t, t.startsWith('#') ? 'br b' : 'txt'))),
  ]
}

/** The log and the coverage table. In a pane too narrow for one, an attempt takes two rows: the second has its
 * patterns and actions. Every column is wider than its longest word, so none touches the next. */
export function coverage(ctx: Ctx): Line[] {
  const n = ctx.narrow
  const W = ctx.cols?.side ?? 99
  const two = !n && W < 78
  const when = 10
  const room = n ? 16 : two ? Math.max(14, Math.min(24, W - when - 21)) : 19
  const L: Line[] = [ln(s('$ waypoint prep log --last 6', 'fn')), ln(s(pad('when', when), 'com'), s(pad('problem', room), 'com'), s(pad('level', 6), 'com'), s(pad('result', 14), 'com'), s(two ? 'c' : 'c  patterns', 'com'))]
  const added = new Set(ctx.state.addedProblems.map((y) => y.attempt))
  for (const a of ctx.view.attempts.slice(0, 6)) {
    const meta = ctx.live ? undefined : ATTEMPT_META[a.problem]
    const rv = ctx.view.reviews.find((r) => r.problem === a.problem)
    const pat = rv?.pattern ?? meta?.patterns ?? 'Not set'
    const result = ctx.state.reviewResult[a.problem]
    const conf = result?.confidence ?? meta?.conf ?? (ctx.live ? '—' : 3)
    const mark = added.has(a) ? 'add' : undefined
    const does = [
      s(`${lc(pat)} ✎`, 'key tap', `pat:${a.problem}`), s('  '), ...canNote(ctx, a) ? [s('▸ note', 'lens', `pnote:${a.problem}`)] : [],
      ...(rv && !rv.reviewed && !rv.done && canOpen(ctx, rv) ? [s(' '), s('▸ finish problem', 'lens', doneAct(ctx, a.problem))] : []),
    ]
    const facts = [
      s(pad(lc(a.day), when), 'dim'), s(pad(trunc(lc(a.problem), room - 1), room), 'txt'), s(pad((ctx.live ? lc(a.difficulty ?? '—') : lc(levelOf(a.problem))).slice(0, 4), 6), 'dim'),
      s(pad(lc(a.result), 14), a.result === 'Accepted' ? 'str' : 'hot'), s(String(conf), 'num'),
    ]
    if (two) L.push(marked(ln(...facts), mark), marked(ln(s(' '.repeat(when)), ...does), mark))
    else L.push(marked(ln(...facts, s('  '), ...does), mark))
  }
  if (!ctx.view.attempts.length && loadState(ctx, 'prep') !== 'ready') L.push(ln(...emptySegs(ctx, 'prep')))
  const patterns = weakestFirst(ctx.state.data.patterns)
  const name = Math.max(15, ...patterns.map((p) => len(p.name) + 1))
  const cells = n ? 8 : 12
  L.push(blank(), ln(s('$ waypoint prep coverage --weakest-first', 'fn')), ln(s(pad('pattern', name), 'com'), s(pad('solved', cells + 8), 'com'), s(pad('conf', 7), 'com'), s('last', 'com')))
  const noon = (ms: number) => new Date(ms).setHours(12, 0, 0, 0)
  for (const p of patterns) {
    if (!p.total) {
      L.push(ln(s(pad(lc(p.name), name), 'txt'), s('no problems yet', 'dim')))
      continue
    }
    const f = share(p)
    const m = ctx.live ? null : patternMeta(p.name)
    const conf = m ? m.conf : p.confidence != null ? Math.round(p.confidence * 10) / 10 : '—'
    const days = m ? `${m.days}d` : p.lastMs != null ? `${Math.max(0, Math.round((noon(ctx.state.data.now) - noon(p.lastMs)) / 864e5))}d` : '—'
    L.push(ln(s(pad(lc(p.name), name), 'txt'), s(bar(f, cells), f < 0.34 ? 'hot' : f < 0.67 ? 'num' : 'str'), s(pad(` ${String(p.solved).padStart(2)}/${p.total}`, 8), 'num'), s(pad(`${conf}/4`, 7), 'dim'), s(days, 'dim')))
  }
  if (!ctx.state.data.patterns.length && loadState(ctx, 'prep') !== 'ready') L.push(ln(...emptySegs(ctx, 'prep')))
  return L
}


// ---- notes: the open page (markdown source with highlighting, or a preview), and the side panel

/** One markdown line, highlighted, with [[links]] as links. */
export function mdSegs(raw: string, act: boolean, notes: SampleNote[]): Seg[] {
  const md = parseMd(raw)[0]
  const linkSegs = (text: string, c: string): Seg[] =>
    wikiParts(text, notes).map((p) => (p.link ? s(p.t, p.id ? 'link' : 'key', act && p.id ? `note:${p.id}` : '', p.id ? `note:${p.id}` : '') : s(p.t, c)))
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

/** The pages a [[link]] can reach: every page live, the sample's in the gallery. */
const notesOf = (ctx: Ctx): SampleNote[] => (ctx.hub ? ctx.hub.pages.map((p) => ({ id: p.id, title: p.title, folder: p.folder, edited: p.edited, blocks: [] })) : ctx.state.data.notes)

const UNSAVED = { saving: 'saving', unsaved: 'not saved yet', failed: 'not saved: the last save failed', conflict: 'not saved' }

function liveLens(ctx: Ctx, hub: NonNullable<Ctx['hub']>): Line[] {
  const u = ctx.ui
  const p = hub.page
  if (!p.id) return [ln(s('// no page open', 'com'))]
  const links = hub.linksHere(p).length
  const state = !p.loaded ? 'loading' : p.state === 'conflict' || p.state === 'failed' ? UNSAVED[p.state] : u.noteDirty ? '● unsaved' : p.state === 'saved' ? `edited ${lc(p.edited)}` : UNSAVED[p.state]
  const L: Line[] = [
    lensRow('', [
      s('▸ edit', u.noteMode === 'edit' ? 'lens on' : 'lens', 'mode:edit'),
      s('▸ preview', u.noteMode === 'preview' ? 'lens on' : 'lens', 'mode:preview'),
      s(`${links} pages link here`, 'dim'),
      s(state, p.state === 'failed' || p.state === 'conflict' ? 'hot' : u.noteDirty ? 'num' : 'dim'),
      ctx.committed ? s(`last commit ${lc(ctx.committed)}`, 'dim') : null,
      s(u.x.noteDelete ? '▸ delete page? click again' : '▸ delete page', u.x.noteDelete ? 'lens on' : 'lens', 'ndel'),
    ]),
  ]
  if (p.state === 'conflict') L.push(lensRow('', [s('changed outside waypoint', 'hot'), s('▸ reload', 'lens', 'outside:reload'), s('▸ keep mine', 'lens', 'outside:keep')]))
  return L
}

function noteLens(ctx: Ctx): Line[] {
  if (ctx.hub) return liveLens(ctx, ctx.hub)
  if (ctx.live) return [ln(s('// read only', 'com'))]
  const u = ctx.ui
  const x = u.x
  const lastCommit = ctx.state.data.noteCommits[0]
  const links = ctx.state.data.backlinks.filter((b) => b !== ctx.view.note.title).length
  const L: Line[] = [
    lensRow('', [
      s('▸ edit', u.noteMode === 'edit' ? 'lens on' : 'lens', 'mode:edit'),
      s('▸ preview', u.noteMode === 'preview' ? 'lens on' : 'lens', 'mode:preview'),
      s(`${links} pages link here`, 'dim'),
      s(u.noteDirty ? '● unsaved' : u.noteSavedAt ? `saved ${lc(u.noteSavedAt)}` : `edited ${lc(ctx.view.note.edited)}`, u.noteDirty ? 'num' : 'dim'),
      s(`last commit ${lastCommit ? lc(lastCommit.time) : 'none'}`, 'dim'),
      s(x.noteDelete ? '▸ delete page? click again' : '▸ delete page', x.noteDelete ? 'lens on' : 'lens', 'ndel'),
    ]),
  ]
  if (x.outside) L.push(lensRow('', [s('changed outside waypoint', 'hot'), s('▸ reload', 'lens', 'outside:reload'), s('▸ keep mine', 'lens', 'outside:keep')]))
  return L
}

/** Edit: the source lines (index.tsx lays the textarea over them). Preview: the page drawn without markup. */
export function noteDoc(ctx: Ctx): Line[] {
  const text = ctx.ui.noteText
  const lead = noteLens(ctx)
  const dues = new Map(duesOf(text, ctx.view.now.iso).map((x) => [x.line, x.days]))
  if (ctx.hub && !ctx.hub.page.loaded) return [...lead, ln(s(ctx.hub.page.id ? '// loading the page' : '// no pages yet', 'com'))]
  if (ctx.ui.noteMode === 'edit') {
    const marks = changedLines(ctx.ui.noteSeed, text)
    return [...lead, ...text.split('\n').map((raw, i) => marked({ s: mdSegs(raw, false, notesOf(ctx)), wrap: true, id: `h:${i}`, due: dues.get(i) }, marks[i]))]
  }
  const L: Line[] = [...lead]
  const linkSegs = (t: string, c: string): Seg[] =>
    wikiParts(t, notesOf(ctx)).map((p) => (p.link ? s(p.link, p.id ? 'link' : 'key', p.id ? `note:${p.id}` : ctx.live && !ctx.hub ? '' : `mk:${p.link}`, p.id ? `note:${p.id}` : '') : s(p.t, c)))
  parseMd(text).forEach((md, i) => {
    if (md.kind === 'h1') L.push({ ...ln(s(md.text, 'br b')), id: `h:${i}` }, ln(s('═'.repeat(Math.min(40, len(md.text) + 4)), 'faint')))
    else if (md.kind === 'h2') L.push({ ...ln(s(md.text, 'fn b')), id: `h:${i}` }, ln(s('─'.repeat(Math.min(40, len(md.text) + 2)), 'faint')))
    else if (md.kind === 'check' && ctx.live && !ctx.hub) L.push({ s: [s(md.done ? '☑ ' : '☐ ', 'dim'), ...linkSegs(md.text, 'txt')], wrap: true })
    else if (md.kind === 'check') L.push({ s: [s(md.done ? '☑ ' : '☐ ', md.done ? 'str' : 'fn', `chk:${i}`), ...linkSegs(md.text, md.done ? 'txt done' : 'txt').map((g) => (g.a ? g : { ...g, a: `chk:${i}` }))], wrap: true })
    else if (md.kind === 'item') L.push({ s: [s('• ', 'punc'), ...linkSegs(md.text, 'txt')], wrap: true })
    else if (md.kind === 'p') L.push({ s: linkSegs(md.text, 'txt'), wrap: true })
    else if (L[L.length - 1].s.length && !L[L.length - 1].lens) L.push(blank())
    if (dues.has(i)) L[L.length - 1] = { ...L[L.length - 1], due: dues.get(i) }
  })
  return L
}

const TABS: { id: NotesTabId; label: string }[] = [
  { id: 'links', label: 'websites' }, { id: 'outline', label: 'outline' }, { id: 'both', label: 'linked notes' },
  { id: 'recent', label: 'recent' }, { id: 'history', label: 'history' }, { id: 'stats', label: 'stats' },
]

/** The workspace's links, with the edits made here. */
export function wsLinks(ctx: Ctx, ws: WorkspaceId): Link[] {
  return ctx.ui.x.links[ws] ?? ctx.state.data.wsLinks[ws] ?? []
}

/** The tree both the page and the explorer draw. */
export const treeOf = (ctx: Pick<Ctx, 'state' | 'ui'>, current = ctx.state.noteId) =>
  noteTree(ctx.state.data.notes, ctx.state.data.notePaths, { view: ctx.ui.x.treeView, iso: nowOf(ctx.state.data).iso, workspaces: ctx.state.data.workspaces, shut: ctx.ui.tree, gone: ctx.ui.x.goneNotes, current })

export function notesSide(ctx: Ctx): Line[] {
  const v = ctx.view
  const n = v.note
  const x = ctx.ui.x
  const dates = x.treeView === 'dates'
  const L: Line[] = [
    ln(s(dates ? '$ tree notes --by date' : '$ tree notes --by workspace', 'fn')),
    lensRow('', [s(dates ? '● by date' : '○ by date', dates ? 'lens on' : 'lens', 'treeview:dates'), s(dates ? '○ by workspace' : '● by workspace', dates ? 'lens' : 'lens on', 'treeview:workspaces')]),
    ln(s('notes/', 'dim')),
  ]
  const canAdd = !ctx.live || !!ctx.hub
  for (const r of treeOf(ctx)) {
    const lead = r.last.slice(0, -1).map((l) => (l ? '   ' : '│  ')).join('') + (r.last[r.last.length - 1] ? '└─ ' : '├─ ')
    const gap = (t: string) => pad(t, Math.max(len(t) + 2, 32 - len(lead)))
    if (r.folder) {
      const a = `tree:${r.path}:${r.open ? 1 : 0}`
      const name = `${r.open ? '▾' : '▸'} ${r.name}/`
      const week = r.now && r.depth === 2
      L.push(ln(s(lead, 'faint'), s(name, r.now ? 'fn' : 'key', a), ...(week ? [s(' now', 'str')] : []), s(gap(name).slice(len(name) + (week ? 4 : 0)), ''), s(pad(r.size, 4), 'dim'), ...(canAdd && r.add && !r.add.ask ? [s(`▸ + ${lc(r.add.say)}`, 'lens', `treeadd:${r.path}`)] : [])))
    } else {
      const sel = r.id === n.id
      L.push(ln(s(lead, 'faint'), s(gap(r.name), sel ? 'br' : 'txt', `note:${r.id}`, `note:${r.id}`), s(r.size, 'dim'), s(sel ? '  ◂ open' : '', 'br')))
    }
  }
  const nws = noteWs(n, ctx.state.data.notePaths)
  if (canAdd) L.push({ s: [s('+ ', 'dim')], slot: 'newPage' })
  if (canAdd) L.push(lensRow('', [
    ...(!dates && nws ? [s(x.newPageDate ? '[x] auto-date' : '[ ] auto-date', 'lens', 'autodate')] : []),
    ...(!dates && nws === 'academic' ? [s('▸ + add week', 'lens', 'addweek')] : []),
    s(dates ? 'in this week' : nws ? `in workspaces/${nws}/` : 'top level', 'dim'),
  ]))
  if (ctx.hub ? n.id.startsWith('week/') : n.id === ctx.state.data.notes[0]?.id) {
    const wk = weekTodos(v.todos)
    const open = wk.filter((t) => !t.done).length
    L.push(blank(), ln(s(`// this week: ${open} open, ${wk.length - open} done, to dos due mon to sun`, 'com')), ln(s(bar(wk.length ? (wk.length - open) / wk.length : 0, 16), 'num'), s(`  ${wk.length - open}/${wk.length}`, 'dim')))
    for (const t of wk) {
      const a = `todo:${t.id}`
      L.push(marked(ln(s('- ', '', a), s(t.done ? '[x]' : '[ ]', 'fn', a), s(' ', '', a), ...padded(trunc(lc(t.text), 24), 25, t.done ? 'txt done' : 'txt', a), s(pad(lc(t.when), 6), 'dim', a), s(t.urgent ? '!' : ' ', 'hot', a)), changes.todo(ctx.state, t.id)))
    }
    L.push({ s: [s('+ ', 'dim')], slot: 'weekTodo' }, prose('// no day typed means due sunday. press A', 'com tip'))
  }
  const tab = ctx.state.notesTab
  L.push(blank(), lensRow('', TABS.map((t, i) => s(`${i + 1} ${t.label}`, tab === t.id ? 'lens on' : 'lens', `ntab:${t.id}`))))
  const pn = v.notePanels
  const text = ctx.ui.noteText
  if (tab === 'links') {
    const ws = nws ?? ctx.state.data.noteWs[n.folder] ?? 'research'
    const site = Math.max(8, Math.min(24, (ctx.cols?.side ?? 99) - 35))
    L.push(ln(s(`// ${ws} links`, 'com')))
    wsLinks(ctx, ws).forEach((l, i) => {
      if (ctx.live && !ctx.hub) L.push(ln(s(pad(lc(l.label), 18), 'str'), s(l.site, 'dim')))
      else if (x.linkEdit === i) L.push({ s: [s('↗ ', 'dim')], slot: 'linkAdd' })
      else L.push(ln(s('↗ ', 'dim'), s(pad(lc(l.label), 18), 'str', `lopen:${i}`), s(pad(trunc(l.site, site - 1), site), 'dim'), s('▸ edit', 'lens', `ledit:${i}`), s(' '), askSeg(ctx, `link:${i}`, 'delete', `ldel:${i}`)))
    })
    if (!wsLinks(ctx, ws).length) L.push(ln(s('// no links yet', 'com')))
    if (canAdd) L.push(x.linkAdd && x.linkEdit === null ? { s: [s('+ ', 'dim')], slot: 'linkAdd' } : lensRow('', [s('▸ + link', 'lens', 'ladd')]))
  } else if (tab === 'outline') {
    const heads = parseMd(text).map((m, i) => ({ m, i })).filter((y) => y.m.kind === 'h1' || y.m.kind === 'h2')
    for (const { m, i } of heads) L.push(ln(s(m.kind === 'h2' ? '  ' : '', ''), s(m.kind === 'h2' ? '## ' : '# ', 'kw'), s(('text' in m ? m.text : ''), m.kind === 'h1' ? 'br' : 'fn', `goto:h:${i}`)))
    if (!heads.length) L.push(ln(s('// no headings yet', 'com')))
  } else if (tab === 'both') {
    L.push(ln(s('// links here', 'com')))
    const back = ctx.hub ? ctx.hub.linksHere(ctx.hub.page).map((p) => p.title) : pn.backlinks
    for (const b of back) {
      const target = notesOf(ctx).find((y) => y.title === b)
      L.push(ln(s('← ', 'dim'), s(`[[${lc(b)}]]`, 'link', target ? `note:${target.id}` : '', target ? `note:${target.id}` : '')))
    }
    if (!back.length) L.push(ln(s('// none', 'com')))
    L.push(ln(s('// links out', 'com')))
    const out = [...text.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1].trim())
    for (const name of [...new Set(out)]) {
      const hit = notesOf(ctx).find((y) => y.title.toLowerCase() === name.toLowerCase()) ?? x.pages.find((y) => y.title.toLowerCase() === name.toLowerCase())
      L.push(ln(s('→ ', 'dim'), s(`[[${lc(name)}]]`, hit ? 'link' : 'key', hit ? `note:${hit.id}` : '', hit ? `note:${hit.id}` : ''), ...(hit ? [] : [s('  missing ', 'hot'), s('▸ + create', 'lens', `mk:${name}`)])))
    }
    if (!out.length) L.push(ln(s('// none', 'com')))
  } else if (tab === 'recent') {
    L.push(ln(s('// the 8 pages saved last', 'com')))
    for (const r of [...pn.recent, ...x.pages.map((p) => ({ id: p.id, title: p.title, edited: 'now' }))].slice(0, 8)) L.push(ln(s('◇ ', 'key'), s(pad(lc(r.title), 20), 'txt', `note:${r.id}`), s(r.edited === 'now' ? 'just now' : ago(r.edited), 'dim')))
  } else if (tab === 'history' && ctx.hub) {
    L.push(ln(s('last commit ', 'dim'), s(lc(ctx.committed ?? 'none'), 'num')))
  } else if (tab === 'history') {
    L.push(ln(s('last commit ', 'dim'), s(lc(pn.history[0]?.time ?? 'none'), 'num'), s(`  ·  ${ctx.live ? pn.history.length : pn.history.length + 41} commits`, 'dim')))
    for (const c of pn.history.slice(0, 5)) L.push(ln(s('● ', 'str'), s(pad(lc(c.time), 14), 'num'), s(lc(c.note), 'txt'), s(`  ${c.files} ${c.files === 1 ? 'file' : 'files'}`, 'dim')))
  } else {
    const words = text.split(/\s+/).filter(Boolean).length
    const lines = text.split('\n')
    const open = lines.filter((l) => /^\s*[-*] \[ \]/.test(l)).length
    const done = lines.filter((l) => /^\s*[-*] \[[xX]\]/.test(l)).length
    L.push(ln(s('words ', 'dim'), s(String(words), 'num')), ln(s('open ', 'dim'), s(String(open), 'num'), s('  done ', 'dim'), s(String(done), 'num')), ln(s('last saved ', 'dim'), s(ctx.ui.noteSavedAt ? lc(ctx.ui.noteSavedAt) : lc(n.edited), 'num')))
  }
  L.push(blank(), ln(s('// to dos linked from this page', 'com')))
  const linked = linkedTodos(n, v.todos, ctx.state.data.notePaths)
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
  const x = ctx.ui.x
  const n = ctx.narrow
  const L: Line[] = [prose('# models.toml: every model call goes through the router. code first, model last.', 'com tip'), blank()]
  L.push(ln(s('[accounts]', 'punc'), s(n ? '' : '   # ▸ test runs one short call; keys stay in the keychain', 'com tip')))
  for (const acc of ctx.state.data.accounts) {
    const k = key(acc.name)
    const tested = lastTest(ctx, acc.name)
    const open = x.acctOpen === acc.name
    const t = acc.today
    const use = ctx.live
      ? t && { calls: t.calls, tokens: t.tokensK ? `${t.tokensK}K` : '0', spend: `$${t.usd.toFixed(2)}` }
      : ACCOUNT_USE[acc.name] ?? { calls: 0, tokens: '0', spend: '$0' }
    L.push(lensRow('', [s('▸ test', 'lens', `test:${acc.name}`), s(open ? '▾ details' : '▸ details', open ? 'lens on' : 'lens', `acct:${acc.name}`), s(tested ?? (lc(acc.note) || (acc.connected ? 'connected' : 'not connected')), acc.connected ? 'dim' : 'hot')]))
    const status = s(acc.connected ? '"connected"' : '"not connected"', acc.connected ? 'str' : 'hot')
    L.push(marked(n
      ? ln(s(pad(k, 14), 'key'), s('= ', 'punc'), status)
      : ln(s(pad(k, 14), 'key'), s('= { ', 'punc'), s('via', 'key'), s(' = ', 'punc'), s(`"${lc(acc.via)}"`, 'str'), s(',', 'punc'), s(' '.repeat(Math.max(1, 17 - len(acc.via))), 'punc'), s('status', 'key'), s(' = ', 'punc'), status, s(' }', 'punc')), tested ? 'mod' : undefined))
    if (use) L.push(ln(s(' '.repeat(15)), s('calls', 'key'), s(` ${use.calls}  `, 'num'), s('tokens', 'key'), s(` ${use.tokens}  `, 'num'), s('spend', 'key'), s(` ${lc(use.spend)}`, 'num')))
    if (open) L.push(ln(s(' '.repeat(15)), s(`# via ${lc(acc.via)}. ${lc(acc.note)}`, 'com')))
  }
  L.push(blank(), ln(s('[api_key]', 'punc'), s(n ? '' : '   # kept in the keychain, never shown', 'com tip')))
  L.push(ln(s('anthropic', 'key'), s(' = ', 'punc'), s(st.keySaved ? '"••••••••••••"' : 'null', st.keySaved ? 'str' : 'dim'), s(st.keySaved ? '  saved' : '  none saved', 'com')))
  L.push({ s: [s('key ', 'dim')], slot: 'apiKey' })
  L.push(lensRow('', [st.keySaved ? askSeg(ctx, 'key', 'remove key', 'keyrm') : s('▸ remove key', 'dim')]))
  L.push(blank(), ln(s('[jobs]', 'punc'), s(n ? '' : '   # models in the order tried; ▾ lists the ones to pick from', 'com tip')))
  for (const j of ctx.view.jobs) {
    const rest = j.models.filter((m) => m !== j.model)
    const list: Seg[] = [s('[', 'punc'), s(`"${lc(j.model)}" ▾`, 'str', `pickm:${j.job}`)]
    for (const m of rest) list.push(s(', ', 'punc'), s(`"${lc(m)}"`, 'dim'))
    list.push(s(']', 'punc'))
    const w = list.reduce((a, g) => a + len(g.t), 0)
    const open = x.jobOpen === j.job
    L.push(lensRow('', [s(open ? '▾ details' : '▸ details', open ? 'lens on' : 'lens', `jobopen:${j.job}`), s('▸ + add a model', 'lens', `jbackup:${j.job}`), s('▸ back to default', 'lens', `jreset:${j.job}`)]))
    L.push(marked(ln(s(pad(key(j.job), 14), 'key', '', `job:${j.job}`), s('= ', 'punc'), ...list, s(n || !j.fallback ? '' : `${' '.repeat(Math.max(2, 28 - w))}# then ${lc(j.fallback)}`, 'com')), changes.job(st, j.job)))
    if (x.modelPick === j.job) L.push(lensRow(' '.repeat(16), st.data.modelChoices.map((m, i) => s(`${m === j.model ? '●' : '○'} ${lc(m)}`, m === j.model ? 'lens on' : 'lens', `mset:${i}:${j.job}`))))
    if (open) {
      j.models.forEach((m, i) => L.push(ln(s(' '.repeat(15)), s(`${i + 1}. ${lc(m)}`, i ? 'txt' : 'str'), s('  '), i ? s('▸ up', 'lens', `jup:${j.job}:${i}`) : s(''), s(' '), askSeg(ctx, `model:${j.job}:${i}`, 'remove', `jrm:${j.job}:${i}`))))
    }
  }
  const cap = Math.max(1, st.capK)
  const todayK = st.data.tokensTodayK
  const pct = Math.round((todayK / cap) * 100)
  const used = String(Math.round(todayK * 1000)).replace(/(\d)(\d{3})$/, '$1_$2')
  L.push(
    blank(),
    ln(s('[cap]', 'punc'), s(n ? '' : '   # tokens a day across every model; the router stops at the cap', 'com tip')),
    marked(ln(s('tokens_per_day', 'key'), s(' = ', 'punc'), s(pad(`${cap}_000`, 9), 'num'), s('▸ −10K', 'lens', 'capDown'), s('  '), s('▸ +10K', 'lens', 'capUp')), changes.cap(st)),
    ln(s('today', 'key'), s(' '.repeat(10) + '= ', 'punc'), s(pad(used, 9), pct > 100 ? 'hot' : 'num'), s('# ', 'com'), s(bar(Math.min(1, todayK / cap), n ? 10 : 20), pct > 100 ? 'hot' : 'num'), s(`  ${pct}%`, pct > 100 ? 'hot' : 'com'), s(pct > 100 ? '  over the cap: the router stops' : '', 'hot')),
    ln(s('api_spend_today', 'key'), s(' = ', 'punc'), s(`"${!ctx.live ? API_SPEND_TODAY : st.data.apiUsdToday === undefined ? '—' : `$${st.data.apiUsdToday.toFixed(2)}`}"`, 'str')),
    blank(),
    ln(s('[cooldowns]', 'punc'), s(n ? '' : '   # a provider that refused is skipped until then', 'com tip')),
  )
  for (const c of st.data.cooldowns) {
    L.push(anchor(n
      ? ln(s(pad(key(c.via), 8), 'key'), s('= ', 'punc'), s(`"until ${lc(c.until)}"`, 'num'))
      : ln(s(pad(key(c.via), 8), 'key'), s('= { ', 'punc'), s('until', 'key'), s(' = ', 'punc'), s(`"${lc(c.until)}"`, 'num'), s(', ', 'punc'), s('why', 'key'), s(' = ', 'punc'), s(`"${lc(c.why)}"`, 'str'), s(' }', 'punc')), `cool:${c.via}`))
  }
  if (!st.data.cooldowns.length) L.push(ln(...emptySegs(ctx, 'models', s('# none', 'com'))))
  return L
}

export function runsLog(ctx: Ctx): Line[] {
  const data = ctx.state.data
  const sp = spark(data.tokens14d)
  const runs = data.runs
  const L: Line[] = [ln(s('$ waypoint runs --today', 'fn')), ln(s('time      job            via       tokens  result', 'com'))]
  for (const r of runs) {
    const res = runResult(r.tokens)
    L.push(ln(s(pad(lc(r.time), 10), 'dim'), s(pad(lc(r.job), 15), 'txt', '', `job:${r.job}`), s(pad(lc(r.via), 8), 'str'), s(r.tokens.padStart(6), 'num'), s(`  ${res}`, res === 'ok' ? 'dim' : 'hot')))
  }
  if (!runs.length && loadState(ctx, 'models') !== 'ready') L.push(ln(...emptySegs(ctx, 'models')))
  L.push(blank(), ln(s('// tokens per day, 14 days', 'com')), ln(s('// ', 'com'), s(sp.slice(0, -1), 'dim'), s(sp.slice(-1), 'num'), s(`  today ${data.stats.tokensToday}`, 'com')))
  return L
}


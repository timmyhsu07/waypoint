// Code editor direction: pages as files. page() says which files a screen opens (one editor group, or two
// side by side), problems() is the Problems panel (what needs attention, with the file and line it points
// at), peek() is the hover peek, describe() names the clickable segments for screen readers. Pure, no React.

import type { Group } from '../../../live/actions'
import { viewOf, type DemoState, type Screen } from '../../demo'
import { defaultUi, lc, s, t12, wrapTo, wsCls, type Crumb, type Ctx, type Doc, type Line, type Ui } from './lib'
import { mapDoc, stats } from './map'
import { noteFile, notePath, seedText } from './notes'
import { board, boardHead } from './board'
import { INTERVALS, calDoc, calSide, coverage, day, extraWsDoc, folding, inboxDoc, mdSegs, modelsDoc, noteDoc, notesSide, prepDoc, problemNoteDoc, runsLog, threadDoc, today, wsDoc } from './pages'

export { Grid, lineWidth, trunc, type Crumb, type Ctx, type Doc, type Line, type Seg, type Slot, type Ui } from './lib'
export { MAP_W, mapLayout } from './map'
export { linkedTodos, noteFile } from './notes'
export { overdueReviews, repliesWaiting, stateGlyph } from './lib'

/** The tab bar's order, as in the draft: Notes sits next to Models. */
export const TAB_ORDER: Screen[] = ['map', 'today', 'workspaces', 'inbox', 'calendar', 'prep', 'notes', 'models']

export function fileName(screen: Screen, state: DemoState, extra: { id: string; name: string } | null = null): string {
  switch (screen) {
    case 'map': return 'map.wp'
    case 'today': return 'today.md'
    case 'workspaces': return extra ? `${extra.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ws` : `${state.data.workspaces[state.wsIndex]?.id ?? 'workspaces'}.ws`
    case 'inbox': return 'inbox.mbox'
    case 'calendar': return 'week.ics'
    case 'prep': return 'prep.test.py'
    case 'notes': return noteFile(state.noteId, state.data.notePaths)
    case 'models': return 'models.toml'
  }
}

/** A Ui with the open note's text filled in (tests, and the first render). */
export function uiFor(state: DemoState, ui: Partial<Ui> = {}): Ui {
  const note = state.data.notes.find((n) => n.id === state.noteId) ?? state.data.notes[0]
  const seed = note ? seedText(note) : ''
  return { ...defaultUi(), noteText: seed, noteSeed: seed, ...ui }
}

export type Page = { g1: Doc; g2?: Doc; ratio: number }

const W: Crumb = { t: 'waypoint', a: 'go:map' }
const T: Crumb = { t: 'terminal' }

/** The data a page mostly shows: its age is a line at the top when the last reload failed. */
const MAIN_GROUP: Record<Screen, Group> = { map: 'workspaces', today: 'todos', workspaces: 'workspaces', inbox: 'mail', calendar: 'week', prep: 'prep', notes: 'notes', models: 'models' }

/** The lines without the comments that explain them; a line that was only that goes, with the blank line it leaves over. */
export function withoutTips(lines: Line[]): Line[] {
  const out: Line[] = []
  let gone = false
  const isBlank = (l: Line | undefined) => !!l && !l.s.length && !l.slot
  for (const l of lines) {
    const kept = l.s.filter((g) => !(g.c ?? '').split(' ').includes('tip'))
    if (l.s.length && !kept.length && !l.slot) {
      gone = true
      continue
    }
    if (gone && isBlank(l) && (!out.length || isBlank(out[out.length - 1]))) continue
    gone = false
    out.push(kept.length === l.s.length ? l : { ...l, s: kept })
  }
  while (gone && isBlank(out[out.length - 1])) out.pop()
  return out
}

export function page(screen: Screen, ctx: Ctx): Page {
  const all = filesOf(screen, ctx)
  const bare = (d: Doc): Doc => (d.canvas === 'map' ? d : { ...d, lines: withoutTips(d.lines) })
  const files = ctx.tips === false ? { ...all, g1: bare(all.g1), g2: all.g2 && bare(all.g2) } : all
  // A drawn canvas pans instead: its rows keep their place.
  const fitted = (d: Doc, cols: number): Doc => (d.canvas ? d : { ...d, lines: wrapTo(d.lines, cols) })
  const made = ctx.cols ? { ...files, g1: fitted(files.g1, ctx.cols.main), g2: files.g2 && fitted(files.g2, ctx.cols.side) } : files
  const group = MAIN_GROUP[screen]
  const old = ctx.stale?.(group)
  if (!old) return made
  const note: Line = { id: 'stale', s: [s(`// ${lc(old)}  `, 'com'), s('▸ retry', 'lens', `retry:${group}`)] }
  return { ...made, g1: { ...made.g1, lines: [note, ...made.g1.lines] } }
}

function filesOf(screen: Screen, ctx: Ctx): Page {
  const sel = ctx.ui.x.extraSel
  const xw = sel ? ctx.view.workspaceList.find((w) => w.id === sel) ?? null : null
  const f = fileName(screen, ctx.state, xw)
  const file = (lines: Line[], crumbs: Crumb[], extra: Partial<Doc> = {}): Doc => ({ file: crumbs[crumbs.length - 1].t, crumbs, lines, ...extra })
  switch (screen) {
    case 'map':
      return {
        g1: file(mapDoc(ctx), [W, { t: f }], { fit: true, canvas: 'map' }),
        g2: file(stats(ctx), [W, { t: 'stats.json' }], { fit: true }),
        ratio: 1.95,
      }
    case 'today':
      return { g1: file(folding(today(ctx), ctx.ui.closed), [W, { t: f }]), g2: file(folding(day(ctx), ctx.ui.closed), [T, { t: 'waypoint day' }], { fit: true }), ratio: 1.55 }
    case 'workspaces':
      return {
        g1: file(xw ? extraWsDoc(ctx, xw.id) : wsDoc(ctx), [W, { t: 'workspaces', a: 'go:workspaces' }, { t: f }]),
        g2: file([...boardHead(ctx), ...board(ctx)], [T, { t: 'waypoint ls' }], { fit: true, canvas: 'board' }),
        ratio: 1.3,
      }
    case 'inbox': {
      const m = ctx.view.mail
      const eml: Crumb[] = [W, { t: 'inbox.mbox', a: 'go:inbox' }, { t: `${m.id}.eml` }]
      if (m.original) eml.push({ t: 'original' })
      return { g1: file(inboxDoc(ctx), [W, { t: f }, { t: ctx.state.mailFilter === 'priority' ? 'needs reply / priority' : 'all' }]), g2: { ...file(threadDoc(ctx), eml), file: `${m.id}.eml` }, ratio: 1.15 }
    }
    case 'calendar':
      return { g1: file(calDoc(ctx), [W, { t: f }, { t: ctx.state.calView === 'month' ? lc(ctx.view.miniMonth.label) : lc(ctx.view.week.label) }], { fit: !ctx.narrow }), g2: file(calSide(ctx), [W, { t: 'week.side' }]), ratio: 2.1 }
    case 'prep':
      return { g1: file(prepDoc(ctx), [W, { t: f }]), g2: ctx.ui.x.noteView ? file(problemNoteDoc(ctx), [W, { t: 'note.md' }]) : file(coverage(ctx), [T, { t: 'waypoint prep' }], { fit: true }), ratio: 1.55 }
    case 'notes': {
      const parts = notePath(ctx.state.noteId, ctx.state.data.notePaths).split('/')
      const crumbs: Crumb[] = [W, { t: 'notes', a: 'go:notes' }, ...parts.map((t) => ({ t }))]
      return {
        g1: { ...file(noteDoc(ctx), crumbs), file: f, source: ctx.ui.noteMode === 'edit' },
        g2: file(notesSide(ctx), [W, { t: 'notes', a: 'go:notes' }]),
        ratio: 1.55,
      }
    }
    case 'models':
      return { g1: file(modelsDoc(ctx), [W, { t: f }]), g2: file(runsLog(ctx), [W, { t: 'runs.log' }], { fit: true }), ratio: 1.55 }
  }
}

// ---- the Problems panel

export type Problem = { sev: 'error' | 'warning' | 'info'; screen: Screen; file: string; line: number; msg: string; a: string; id: string }

/** The line number an anchor lands on (CodeLens rows have none: they point at the next line). */
export function lineOf(lines: Line[], id: string): number {
  let n = 0
  for (const l of lines) {
    if (!l.lens) n++
    if (l.id === id) return l.lens ? n + 1 : n
  }
  return 1
}

export function problems(ctx: Ctx): Problem[] {
  const out: Problem[] = []
  const at = (screen: Screen, c: Ctx = ctx) => {
    // As if every part of Today were open: that is how it is shown when a problem is picked.
    const p = page(screen, { ...c, ui: { ...c.ui, closed: [] } })
    return { lines: [...p.g1.lines], g2: p.g2?.lines ?? [], file: p.g1.file, file2: p.g2?.file ?? '' }
  }
  const td = at('today')
  for (const t of ctx.view.todos.filter((x) => x.urgent && !x.done)) {
    const id = `todo:${t.id}`
    out.push({ sev: 'error', screen: 'today', file: 'today.md', line: lineOf(td.lines, id), msg: `${lc(t.text)} is urgent, due ${lc(t.when)}`, a: 'go:today', id })
  }
  const inbox = at('inbox')
  for (const m of ctx.state.data.mail.filter((x) => x.needsReply)) {
    const id = `mail:${m.id}`
    out.push({ sev: 'warning', screen: 'inbox', file: 'inbox.mbox', line: lineOf(inbox.lines, id), msg: `${lc(m.from)}: ${lc(m.subject)} needs a reply (${m.age})`, a: `mailgo:${m.id}`, id })
  }
  const prep = at('prep')
  for (const r of ctx.view.reviews.filter((x) => x.due.includes('late') && !x.reviewed)) {
    const id = `review:${r.problem}`
    out.push({ sev: 'warning', screen: 'prep', file: 'prep.test.py', line: lineOf(prep.lines, id), msg: `${lc(r.problem)} review is ${lc(r.due)}`, a: 'go:prep', id })
  }
  const models = at('models')
  for (const c of ctx.state.data.cooldowns) {
    const id = `cool:${c.via}`
    out.push({ sev: 'warning', screen: 'models', file: 'models.toml', line: lineOf(models.lines, id), msg: `${lc(c.via)} is cooling down until ${lc(c.until)}: ${lc(c.why)}`, a: 'go:models', id })
  }
  const map = at('map')
  for (const x of ctx.state.data.status.filter((y) => !y.ok)) {
    const id = `status:${x.name}`
    out.push({ sev: 'info', screen: 'map', file: 'stats.json', line: lineOf(map.g2, id), msg: `${lc(x.name)}: ${lc(x.detail)}`, a: 'go:map', id })
  }
  const waiting = ctx.view.suggestions.filter((x) => !x.state).length
  const intern = ctx.state.data.workspaces.findIndex((w) => w.id === 'internships')
  if (waiting && intern >= 0) {
    const st = { ...ctx.state, wsIndex: intern }
    const ws = at('workspaces', { ...ctx, state: st, view: viewOf(st) })
    out.push({ sev: 'info', screen: 'workspaces', file: 'internships.ws', line: lineOf(ws.lines, 'suggested'), msg: `${waiting} suggested internships wait: add to the sheet or skip`, a: `ws:${intern}`, id: 'suggested' })
  }
  return out
}

// ---- hover peeks

export type Peek = { title: string; lines: Line[] }

export function peek(h: string, ctx: Ctx): Peek | null {
  const i = h.indexOf(':')
  const k = h.slice(0, i)
  const x = h.slice(i + 1)
  if (k === 'note') {
    const n = ctx.state.data.notes.find((y) => y.id === x)
    if (!n) return null
    const text = n.id === ctx.state.noteId ? ctx.ui.noteText : seedText(n)
    const lines = text.split('\n').filter((l) => l.trim()).slice(0, 6)
    return { title: notePath(n.id, ctx.state.data.notePaths), lines: lines.map((l) => ({ s: mdSegs(l, false, ctx.state.data.notes), wrap: true })) }
  }
  if (k === 'step') {
    const step = Number(x)
    const segs = INTERVALS.flatMap((d, j) => [s(j ? ' · ' : '', 'faint'), s(j === step - 1 ? `[${d}]` : String(d), j === step - 1 ? 'br' : 'dim')])
    return {
      title: 'review intervals, in days',
      lines: [{ s: segs }, { s: [s(`step ${step}: the next review comes ${INTERVALS[Math.min(5, step - 1)]} days after this one`, 'txt')], wrap: true }, { s: [s('after 30 days it repeats every 60', 'com')] }],
    }
  }
  if (k === 'job') {
    const j = ctx.state.data.jobs.find((y) => y.job === x)
    if (!j) return null
    const model = ctx.view.jobs.find((y) => y.job === x)?.model ?? j.models[0]
    const order = [model, ...j.models.filter((m) => m !== model)]
    const run = ctx.state.data.runs.find((r) => r.job === x)
    return {
      title: `${lc(x)}: the order it tries`,
      lines: [
        ...order.map((m, n) => ({ s: [s(`${n + 1}. `, 'dim'), s(lc(m), n ? 'txt' : 'str')] })),
        { s: [s(`then ${lc(j.fallback)}`, 'com')] },
        ...(run ? [{ s: [s(`last run ${lc(run.time)} via ${lc(run.via)}, ${lc(run.tokens)} tokens`, 'dim')] }] : []),
      ],
    }
  }
  if (k === 'event') {
    const e = ctx.state.data.week.find((y) => y.title === x)
    if (!e) return null
    return {
      title: `${lc(e.title)}`,
      lines: [{ s: [s(lc(ctx.state.data.weekDays[e.day] ?? ''), 'dim'), s(`  ${t12(e.start)} to ${t12(e.end)}`, 'num')] }, { s: [s('@' + e.ws, wsCls(e.ws))] }],
    }
  }
  return null
}

// ---- screen reader names and states for the clickable segments

/** `hint` shows when you point at it: for signs, and for what a word leaves out. */
export type Described = { label?: string; hint?: string; pressed?: boolean; expanded?: boolean }

export function describe(a: string, ctx: Ctx): Described {
  const i = a.indexOf(':')
  const k = i < 0 ? a : a.slice(0, i)
  const rest = i < 0 ? '' : a.slice(i + 1)
  const [x, y, z] = rest.split(':')
  const v = ctx.view
  switch (k) {
    case 'due': return { label: `Due, from ${rest}: open the page` }
    case 'todo': {
      const t = v.todos.find((t) => t.id === x)
      return t ? { label: `To do: ${t.text}`, pressed: t.done } : {}
    }
    case 'timer': {
      const t = v.todos.find((t) => t.id === x)
      return { label: `Start timer on ${t?.text ?? 'this to do'}` }
    }
    case 'ws': return { label: `Open ${ctx.state.data.workspaces[Number(x)]?.name ?? ''} workspace` }
    case 'fold': return { label: `${ctx.state.data.workspaces.find((w) => w.id === x)?.name ?? ''} windows`, expanded: ctx.ui.folds.includes(x as never) }
    case 'sec': {
      const open = !ctx.ui.closed.includes(rest)
      return { label: rest, hint: `${open ? 'Close' : 'Open'} ${rest}`, expanded: open }
    }
    case 'focus': return { label: v.focus.running ? 'Stop focus' : 'Start focus' }
    case 'play': return { label: v.nowPlaying.playing ? 'Pause' : 'Play' }
    case 'prev': return { label: 'Previous track' }
    case 'next': return { label: 'Next track' }
    case 'flip': {
      const w = v.workspaces.find((w) => w.id === x)?.windows[Number(y)]
      return w ? { label: `${w.mode === 'live' ? 'Hide' : 'Show'} ${w.title}` } : {}
    }
    case 'tab': {
      const t = v.tabs[Number(y)]
      const word = z === 'live' ? 'Keep open' : z === 'sleep' ? 'Sleep' : 'Close tab'
      return t ? { label: `${t.title}: ${word} when I close this workspace`, pressed: t.mode === z } : {}
    }
    case 'filter': return { pressed: ctx.state.mailFilter === x }
    case 'mail': return { pressed: v.mail.id === x }
    case 'prio': {
      const m = v.mails.find((m) => m.id === x) ?? (v.mail.id === x ? v.mail : null)
      const label = `${m?.priority ? 'Remove priority' : 'Mark priority'}: ${m?.subject ?? ''}`
      return { label, hint: label, pressed: !!m?.priority }
    }
    case 'original': return { label: 'Show the email as sent', pressed: v.mail.original }
    case 'note': return { pressed: v.note.id === x }
    case 'tree': return { label: `Folder ${x}`, expanded: y === '1' }
    case 'treeview': return { pressed: ctx.ui.x.treeView === x }
    case 'chk': return { label: 'Checklist item', pressed: undefined }
    case 'wflip': case 'wclose': case 'wlock': case 'wforget': case 'wpick': {
      const w = ctx.hub?.workspaces.find((y) => y.id === x)?.windows.find((q) => q.key === y)
      if (!w) return {}
      const verb = { wflip: w.status === 'open' ? 'Hide' : 'Show', wclose: 'Close', wlock: w.locked ? 'Unlock' : 'Lock', wforget: 'Forget', wpick: 'File to a workspace:' }[k]
      return { label: `${verb} ${w.title}` }
    }
    case 'tday': case 'edit': case 'del': {
      const t = v.todos.find((q) => q.id === x)?.text ?? 'this to do'
      const label = k === 'edit' ? `Edit ${t}` : k === 'tday' ? `Move ${t} to today` : ctx.ui.x.delAsk === x ? `Delete ${t}? Click again` : `Delete ${t}`
      return { label, hint: label }
    }
    case 'sweep': return { hint: 'Your screen flips through every Space' }
    case 'mini': return { label: x === '1' ? 'Next month' : 'Previous month' }
    case 'pat': return { hint: 'Change the pattern' }
    case 'mode': return { pressed: ctx.ui.noteMode === x }
    case 'pickm': return { label: `${rest} starts with ${v.jobs.find((j) => j.job === rest)?.model}, pick another`, hint: 'Pick another model', expanded: ctx.ui.x.modelPick === rest }
    case 'test': return { label: `Test ${rest}: asks for the sign-in, no tokens` }
    case 'testcall': return { label: `Make one model call to ${rest}. It uses tokens` }
    case 'capDown': return { label: 'Lower the daily cap by 10K' }
    case 'capUp': return { label: 'Raise the daily cap by 10K' }
    case 'sugAdd': return { label: `Add ${v.suggestions[Number(x)]?.company} to the Sheet` }
    case 'sugSkip': return { label: `Skip ${v.suggestions[Number(x)]?.company}` }
    case 'closeWs': return { label: `Close ${v.workspace.name} with a note`, expanded: ctx.ui.closing }
    case 'prepTimer': return { label: v.prep.running ? 'Stop the practice timer and log it' : 'Start the practice timer' }
    case 'review': return { label: `Review ${rest}` }
    case 'markdone': return { label: `Finish ${rest}` }
  }
  return {}
}

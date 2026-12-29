import { describe, expect, it } from 'vitest'
import * as f from './fixtures'
import {
  dayText, emptyData, noteBlocks, slugOf, toInternships, toMail, toModels, toNotes, toPrep, toPrepSync, toStats, toStatus, toTodos, toTracks, toWeekData, toWorkspaceData, whenText, toSync,
} from './toData'

const wsData = () => toWorkspaceData({ workspaces: f.WORKSPACES, nodes: f.NODES, windows: f.WINDOWS, items: f.ITEMS, links: f.LINKS })

describe('toWorkspaceData', () => {
  it('maps bar to live, stored to asleep, and leaves closed windows out', () => {
    const r = wsData().workspaces.find((w) => w.id === 'research')
    expect(r?.windows.map((w) => [w.title, w.mode])).toEqual([['pipeline', 'live'], ['Paper A', 'asleep']])
  })
  it('lists every filed window for the hub, closed ones too', () => {
    const rows = wsData().hubWindows?.research
    expect(rows?.map((w) => [w.id, w.status, w.locked])).toEqual([[1, 'open', false], [2, 'asleep', false], [3, 'closed', false]])
    expect([rows?.[0].memGb, rows?.[2].memGb]).toEqual([2, 0])
    // The mark for a guess; a closed window's 0 is not one.
    expect(rows?.map((w) => w.estimated)).toEqual([false, true, false])
    expect(wsData().hubWindows?.['side-quest']).toEqual([])
  })
  it('uses mem_mb when present and the fallback otherwise', () => {
    const r = wsData().workspaces.find((w) => w.id === 'research')
    expect(r?.windows[0].memGb).toBe(2)
    expect(r?.windows.map(w => w.estimated)).toEqual([false, true])
    // 2 windows * 0.25 + 1 live tab * 0.05, spread over 2 windows
    expect(r?.windows[1].memGb).toBeCloseTo(0.275)
    const rt = wsData().workspaces.find((w) => w.id === 'realtorch')
    expect(rt?.windows[0].memGb).toBeCloseTo(0.25)
    expect(wsData().memBudgetGb).toBe(16)
  })
  it('keeps slugs, added workspaces, tabs, left-off and links', () => {
    const d = wsData()
    expect(d.workspaces.map((w) => w.id)).toEqual(['research', 'realtorch', 'side-quest'])
    expect(d.fixedWs).toEqual(['research', 'realtorch'])
    expect(d.savedTabs.research.map((t) => [t.site, t.mode])).toEqual([['papers.example.org', 'live'], ['docs.example.org', 'sleep']])
    expect(d.wsLeftOff.research).toContain('Seed 2')
    expect(d.wsLeftOff['side-quest']).toBe('')
    expect(d.wsLinks.research[0]).toEqual({ label: 'Paper library', url: 'https://library.example.org/home', site: 'library.example.org' })
  })
  it('slugs a name', () => expect(slugOf('Side Quest!')).toBe('side-quest'))
})

describe('toTodos and toMail', () => {
  it('turns tasks into to dos', () => {
    const { todos } = toTodos(f.TASKS, f.NOW)
    expect(todos[0]).toMatchObject({ id: '11', ws: 'research', length: '90m', when: 'Today', urgent: true })
    expect(todos[1]).toMatchObject({ ws: 'realtorch', length: '1h', when: 'Fri' })
    expect(todos[2]).toMatchObject({ ws: '', when: 'No date', length: '' })
  })
  it('turns threads into mail with ages and a 12-hour sent time', () => {
    const { mail, mailSent } = toMail(f.MAIL, f.NOW)
    expect(mail.map((m) => [m.from, m.age, m.needsReply])).toEqual([['Dana Fox', '3h', true], ['lab@example.org', '1d', false]])
    expect(mailSent.th1.date).toBe('Mon 14 Dec, 2:20 PM')
  })
})

describe('toWeekData', () => {
  const w = toWeekData(f.WEEK, f.NOW)
  it('lists timed events by day and today as events', () => {
    expect(w.weekDays[0]).toBe('Mon 14')
    expect(w.week).toHaveLength(3)
    expect(w.events.map((e) => [e.title, e.start, e.end])).toEqual([['Lab sync', 13, 13.75], ['Review', 15, 16.5]])
    expect(w.week[2]).toMatchObject({ day: 1, title: 'Standup' })
  })
  it('finds the free blocks between 8 AM and 10 PM', () => {
    expect(w.free).toEqual([{ start: 8, end: 13 }, { start: 13.75, end: 15 }, { start: 16.5, end: 22 }])
  })
})

describe('toNotes', () => {
  const n = toNotes({ index: f.NOTES_INDEX, docs: f.NOTE_DOCS, history: { ok: true, count: 2, last_ms: f.NOW, recent: [f.NOW - 3_600_000] }, nodes: f.NODES, now: f.NOW })
  it('reads blocks, folders and workspaces', () => {
    expect(n.notes[0]).toMatchObject({ id: 'week/2026-w50.md', title: 'Week 50', folder: 'This week', edited: '4:20 PM' })
    expect(n.notes[0].blocks.filter((b) => b.kind === 'check')).toEqual([{ kind: 'check', text: 'Run ablation', done: false }, { kind: 'check', text: 'Pack bag', done: true }])
    expect(n.notes[1]).toMatchObject({ folder: 'Research', edited: 'Fri' })
    expect(n.noteWs.Research).toBe('research')
    expect(n.backlinks).toEqual(['ablation-log'])
    expect(n.noteCommits[0].time).toBe('4:20 PM')
  })
  it('parses lines', () => expect(noteBlocks('# A\n\ntext\n- [x] b')).toEqual([{ kind: 'h', text: 'A' }, { kind: 'p', text: 'text' }, { kind: 'check', text: 'b', done: true }]))
})

describe('toPrep, toModels and the rest', () => {
  it('maps prep', () => {
    const p = toPrep(f.PREP, f.PRACTICE, f.NOW)
    expect(p.reviews.map(({ slug: _slug, hasNote: _note, done: _done, difficulty: _level, ...r }) => r)).toEqual([{ problem: 'Merge Intervals', pattern: 'Intervals', due: 'Today', step: 4 }, { problem: 'Coin Change', pattern: '', due: '1d late', step: 3 }])
    expect(toPrep({ ...f.PREP, notes: ['coin-change'] }, f.PRACTICE, f.NOW).reviews.map((r) => [r.slug, r.hasNote])).toEqual([['merge-intervals', false], ['coin-change', true]])
    const done = toPrep({ ...f.PREP, due: f.PREP.due.map((r, i) => ({ ...r, done: i === 0 })) }, f.PRACTICE, f.NOW)
    expect(done.reviews.map((r) => r.done)).toEqual([true, false])
    expect(p.practiceMin).toBe(f.PREP.week.minutes)
    expect(p.patterns).toEqual([{ name: 'Graphs', solved: 4, total: 4, confidence: 2, lastMs: null, weak: true }])
    expect(p.attempts.map((a) => [a.result, a.tries])).toEqual([['Accepted', 2], ['Wrong answer', 1]])
    expect(p.prepHours).toEqual({ done: 6.5, target: 12, targetHigh: 15, nextMock: '' })
    expect(p.practiceSeed).toEqual([{ day: 0, start: 16.5, minutes: 50 }])
  })
  it('keeps runs without a provider safe for styles that lowercase the label', () => {
    const run = { ...f.MODELS.runs[0], provider: null, model: null }
    const m = toModels({ ...f.MODELS, runs: [run] }, f.USAGE, f.NOW)
    expect(m.runs[0].via).toBe('—')
  })
  it('maps models with 12-hour times', () => {
    const m = toModels(f.MODELS, f.USAGE, f.NOW)
    expect(m.accounts.map((a) => a.note)).toEqual(['', 'Cooling down until 6:05 PM', 'Not connected'])
    expect(m.runs[0]).toEqual({ time: '5:02 PM', job: 'Reply drafts', via: 'claude', tokens: '1.1K' })
    expect(m.cooldowns[0]).toEqual({ via: 'chatgpt', until: '6:05 PM', why: 'Rate limited' })
    expect([m.tokens14d, m.tokensTodayK, m.tokenCapK]).toEqual([[2.1, 3.1], 3.1, 50])
  })
  it('maps status, internships and tracks; no data stays empty', () => {
    expect(toStatus(f.STATUS).map((s) => s.ok)).toEqual([true, true, false, true, true])
    // Disconnected while a sync was running: the row offers Connect at once.
    const cut = toStatus({ ...f.STATUS, google: { ...f.STATUS.google, connected: false, syncing: true } })
    expect(cut.find((s) => s.name === 'Google sync')).toMatchObject({ ok: false, detail: 'Not connected' })
    const i = toInternships(f.STORY, f.SUGGESTIONS, f.NOW)
    expect(i.suggested[0]).toEqual({ company: 'Acme Trading', role: 'Dev Intern', place: '', deadline: 'Jan 15' })
    expect(i.storyCheck).toEqual({ last: '4:20 PM', frames: 12, found: 3 })
    expect(toInternships({ ...f.STORY, read: 0, found: 0 }, [], f.NOW).storyCheck.last).toBe('4:20 PM, nothing new')
    expect(toTracks(f.SPOTIFY)).toEqual({ tracks: [{ title: 'Low Orbit', artist: 'Kaito Mori', album: 'Signal Fade', lengthS: 238 }], trackStartS: 105 })
    expect(toTracks({ state: 'unknown' })).toEqual({ tracks: [], trackStartS: 0 })
    expect(emptyData(1).switchRows).toEqual([])
  })
  it('derives stats from the data', () => {
    const d = { ...emptyData(f.NOW), ...toWeekData(f.WEEK, f.NOW), ...toMail(f.MAIL, f.NOW), ...wsData(), tokensTodayK: 3.1 }
    const s = toStats(d)
    expect(s).toMatchObject({ repliesWaiting: 1, tokensToday: '3.1K' })
    expect(s.freeHours).toBeCloseTo(4.7, 1)
  })
})

describe('toWeekData: all-day, declined, place and calendar', () => {
  const [lab] = f.WEEK.days[0].events
  const day = {
    date: '2026-12-14',
    events: [
      { ...lab, location: 'Room 1' },
      { ...lab, id: 'a', summary: 'Trip', start: '2026-12-14', end: '2026-12-15', all_day: true, calendar: '' },
      { ...lab, id: 'b', summary: 'No', all_day: true, declined: true },
      { ...lab, id: 'c', summary: 'Skipped', declined: true },
    ],
  }
  const w = toWeekData({ ...f.WEEK, days: [day] }, f.NOW)

  it('keeps all-day events apart, drops declined ones, and leaves out empty words', () => {
    expect(w.allDay).toEqual([{ day: 0, title: 'Trip', ref: '["c","a"]' }])
    expect(w.week).toEqual([{ day: 0, start: 13, end: 13.75, title: 'Lab sync', ws: '', kind: 'event', place: 'Room 1', calendar: 'Main', ref: JSON.stringify([lab.calendar_id, lab.id]) }])
  })

  it('makes no free block from an all-day event', () => {
    expect(w.free).toEqual([{ start: 8, end: 13 }, { start: 13.75, end: 22 }])
  })
})

describe('build 0.12 data', () => {
  const day = 86_400_000
  it('gives a date once a weekday no longer says which day', () => {
    expect(dayText(f.NOW, f.NOW)).toBe(whenText(f.NOW, f.NOW))
    expect(dayText(f.NOW - 6 * day, f.NOW)).toBe('Tue')
    expect(dayText(f.NOW - 7 * day, f.NOW)).toBe('12.7')
  })
  it('keeps 14 days for the charts and 30 with their jobs', () => {
    const days = Array.from({ length: 30 }, (_, i) => ({ date: 'd', tokens: i * 1000, api_usd: 0, jobs: { Ask: 400, draft_reply: 600 } }))
    const m = toModels(f.MODELS, { ...f.USAGE, days }, f.NOW)
    expect(m.tokens14d).toHaveLength(14)
    expect(m.tokens30d?.at(-1)).toEqual({ k: 29, jobs: [{ job: 'Reply drafts', k: 0.6 }, { job: 'Ask', k: 0.4 }] })
    expect(m.accounts[0].today).toEqual({ calls: 1, tokensK: 0.3, usd: 0 })
  })
  it('lists what write-back would mark only while it is on', () => {
    const changes = [{ path: 'a/Two Sum.md', before: '', after: '' }]
    expect(toPrepSync({ changes, write: true }).wouldMarkDone).toEqual(['Two Sum'])
    expect(toPrepSync({ changes, write: false }).wouldMarkDone).toEqual([])
    expect(toPrepSync(null).wouldMarkDone).toEqual([])
  })
  it('says when a workspace was opened and closed, and the Space of an open window', () => {
    const workspaces = [{ ...f.WORKSPACES[0], last_opened_ms: Date.now() - 20 * day, last_closed_ms: null }]
    const w = toWorkspaceData({ workspaces, nodes: f.NODES, windows: f.WINDOWS, items: f.ITEMS, links: {} })
    const id = w.workspaces[0].id
    expect(w.wsTimes?.[id]).toEqual({ chrome: false, opened: expect.stringMatching(/^\d+\.\d+$/) })
    expect(w.hubWindows?.[id].map((x) => [x.status, x.space])).toEqual([['open', 1], ['asleep', 1], ['closed', undefined]])
  })
})

it('makes the Sync page rows: a time and a count, a failure in its own words, and nothing to sync while signed out', () => {
  const s = toSync(f.SYNC, f.NOW)
  const row = (id: string, x = s) => x.rows.find((r) => r.id === id)!
  expect(row('mail')).toMatchObject({ said: '3 threads changed', ok: true, busy: false })
  expect(row('mail').when).toMatch(/^\d{1,2}:\d\d [AP]M$/)
  expect(row('prep')).toMatchObject({ when: '', said: '', ok: true })
  expect(row('windows')).toMatchObject({ said: '5 windows, Chrome not connected', ok: false })
  const out = toSync({ ...f.SYNC, google: { connected: false, error: null }, prep: { at_ms: f.NOW, text: null, error: 'No vault at the set path', busy: false }, sheet: { linked: true, allowed: false } }, f.NOW)
  expect(row('mail', out)).toMatchObject({ ok: false, when: '', said: 'Google not connected' })
  expect(row('prep', out)).toMatchObject({ ok: false, said: 'No vault at the set path' })
  expect(out.sheet).toBe('refused')
})

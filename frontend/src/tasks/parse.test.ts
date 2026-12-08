import { expect, test } from 'vitest'
import { formatTask, parseTask } from './parse'

const TODAY = '2026-12-05' // a Saturday
const BOXES = [
  { id: 1, name: 'Research' },
  { id: 2, name: 'Internships' },
  { id: 3, name: 'Prep' },
]

function task(text: string, boxes = BOXES) {
  const r = parseTask(text, boxes, TODAY)
  if (!r.ok) throw new Error(r.error)
  return r.task
}

test('parses trailing tokens', () => {
  expect(task('Jane Street OA #int sun 60m !')).toEqual({
    title: 'Jane Street OA',
    node_id: 2,
    due: '2026-12-06',
    minutes: 60,
    importance: 3,
    link: null,
  })
  expect(task('Read paper https://example.com/umap.pdf')).toMatchObject({
    title: 'Read paper',
    link: 'https://example.com/umap.pdf',
    importance: 2,
  })
})

test('a weekday means the next one, today included', () => {
  expect(task('x sat').due).toBe('2026-12-05')
  expect(task('x fri').due).toBe('2026-12-11')
  expect(task('x friday').due).toBe('2026-12-11')
  expect(task('x due tomorrow').due).toBe('2026-12-06')
  expect(task('Pset 8 -> fri')).toMatchObject({ title: 'Pset 8', due: '2026-12-11' })
  expect(task('Pset 8 -> 12.11')).toMatchObject({ title: 'Pset 8', due: '2026-12-11' })
  expect(task('Pset 8 -> Due fri')).toMatchObject({ title: 'Pset 8', due: '2026-12-11' })
  expect(task('x tmrw').due).toBe('2026-12-06')
  expect(task('x today').due).toBe('2026-12-05')
})

test('dates and lengths', () => {
  expect(task('x 12.10').due).toBe('2026-12-10')
  expect(task('x 12/10').due).toBe('2026-12-10')
  expect(task('x 1.15').due).toBe('2027-01-15')
  expect(task('x 2027-03-01').due).toBe('2027-03-01')
  expect(task('x 1.5h').minutes).toBe(90)
  expect(task('x 2h').minutes).toBe(120)
  expect(task('x ~').importance).toBe(1)
})

test('only trailing tokens count', () => {
  expect(task('Plan sat trip')).toMatchObject({ title: 'Plan sat trip', due: null })
  // A second token of a kind stops the scan: it stays in the title.
  expect(task('Call mon fri')).toMatchObject({ title: 'Call mon', due: '2026-12-11' })
  expect(task('Read Ch 3.5h')).toMatchObject({ title: 'Read Ch', minutes: 210 })
})

test('tokens alone are refused', () => {
  expect(parseTask('fri 60m', BOXES, TODAY)).toEqual({ ok: false, error: 'A to do needs a title' })
  expect(parseTask('   ', BOXES, TODAY)).toEqual({ ok: false, error: 'A to do needs a title' })
})

test('box errors', () => {
  expect(parseTask('x #zzz', BOXES, TODAY)).toEqual({ ok: false, error: 'No box named zzz' })
  const two = [...BOXES, { id: 4, name: 'Projects' }]
  expect(parseTask('x #pr', two, TODAY)).toEqual({ ok: false, error: '#pr matches several boxes' })
  expect(task('x #prep', two).node_id).toBe(3) // an exact name wins over a prefix
  expect(task('x #parkinglot', [{ id: 9, name: 'Parking lot' }]).node_id).toBe(9)
})

test('an overdue date survives an edit', () => {
  const t = { title: 'Lab notebook', box: null, due: '2026-12-01', minutes: null, importance: 2 as const, link: null }
  expect(formatTask(t, TODAY)).toBe('Lab notebook 12.01')
  expect(task(formatTask(t, TODAY)).due).toBe('2026-12-01')
})

test('Feb 29 is found in the leap year ahead, so an edit keeps it', () => {
  const june = '2027-06-01' // 2027 isn't a leap year; 2028-02-29 is 273 days ahead
  const t = { title: 'Leap day', box: null, due: '2028-02-29', minutes: null, importance: 2 as const, link: null }
  expect(formatTask(t, june)).toBe('Leap day 02.29')
  const r = parseTask(formatTask(t, june), BOXES, june)
  expect(r).toMatchObject({ ok: true, task: { title: 'Leap day', due: '2028-02-29' } })
  expect(parseTask('x 2.30', BOXES, june)).toMatchObject({ ok: true, task: { title: 'x 2.30', due: null } })
})

test('format round-trips', () => {
  const cases = [
    { title: 'Jane Street OA', box: 'Internships', due: '2026-12-06', minutes: 60, importance: 3 as const, link: null },
    { title: 'Read', box: 'Research', due: null, minutes: 45, importance: 1 as const, link: 'https://example.com/a' },
    { title: 'Final exam', box: null, due: '2027-11-30', minutes: null, importance: 2 as const, link: null },
    { title: 'Plan sat trip', box: 'Prep', due: '2026-12-05', minutes: 90, importance: 2 as const, link: null },
  ]
  for (const t of cases) {
    const back = task(formatTask(t, TODAY))
    expect(back).toEqual({
      title: t.title,
      node_id: t.box ? BOXES.find((b) => b.name === t.box)?.id : null,
      due: t.due,
      minutes: t.minutes,
      importance: t.importance,
      link: t.link,
    })
  }
  expect(formatTask(cases[1], TODAY)).toBe('Read #Research 45m ~ https://example.com/a')
  expect(formatTask(cases[2], TODAY)).toBe('Final exam 2027-11-30')
})

test('a note: link is a link and reads back', () => {
  expect(task('Rerun batch 3 note:research/glimpse.md').link).toBe('note:research/glimpse.md')
  expect(task('Plan note:Big%20Ideas.md').link).toBe('note:Big%20Ideas.md')
  const t = { title: 'Rerun', box: null, due: null, minutes: null, importance: 2 as const, link: 'note:week/2026-w49.md' }
  expect(task(formatTask(t, TODAY))).toMatchObject({ title: 'Rerun', link: 'note:week/2026-w49.md' })
})

test('bracket form: title, due date and notes', () => {
  expect(task('[Read ch 4] [fri] [skim the proofs]')).toMatchObject({
    title: 'Read ch 4',
    due: '2026-12-11',
    notes: 'skim the proofs',
  })
  expect(task('[Pset 8] [12.20]')).toMatchObject({ title: 'Pset 8', due: '2026-12-20' })
  expect(task('[Pset 8] [12.20]').notes).toBeUndefined()
  expect(task('[Read ch 4] [] [skim]')).toMatchObject({ title: 'Read ch 4', due: null, notes: 'skim' })
  expect(task('[Read] [tmrw] []')).toMatchObject({ due: '2026-12-06' })
})

test('bracket form: month names', () => {
  for (const d of ['dec 10', 'Dec. 10', 'december 10', 'DEC 10']) {
    expect(task(`[Pset] [${d}]`)).toMatchObject({ due: '2026-12-10' })
  }
  expect(task('[Pset] [jan 5]')).toMatchObject({ due: '2027-01-05' })
  expect(task('[Pset] [sept 9]')).toMatchObject({ due: '2027-09-09' })
  expect(task('[Pset] [feb 3]')).toMatchObject({ due: '2027-02-03' }) // already past this year
})

test('bracket form: a bad date names the group', () => {
  const r = parseTask('[Pset] [someday] [x]', BOXES, TODAY)
  expect(r).toEqual({ ok: false, error: 'Can\'t read the due date "someday"' })
  expect(parseTask('[] [fri]', BOXES, TODAY).ok).toBe(false)
})

test('bracket form mixed with #box, length and !', () => {
  expect(task('[Jane Street OA] [sun] [bring ID] #int 60m !')).toMatchObject({
    title: 'Jane Street OA',
    due: '2026-12-06',
    notes: 'bring ID',
    minutes: 60,
    importance: 3,
  })
  expect(parseTask('[A] [fri] stray words', BOXES, TODAY).ok).toBe(false)
})

test('formatTask writes the bracket form when there are notes, and it round-trips', () => {
  const t = { title: 'Read ch 4', box: 'Research', due: '2026-12-11', minutes: 45, importance: 3 as const, link: null, notes: 'skim' }
  expect(formatTask(t, TODAY)).toBe('[Read ch 4] [12.11] [skim] #Research 45m !')
  const back = task(formatTask(t, TODAY))
  expect(back).toMatchObject({ title: 'Read ch 4', due: '2026-12-11', notes: 'skim', minutes: 45, importance: 3 })
  expect(task(formatTask({ ...t, due: null }, TODAY))).toMatchObject({ due: null, notes: 'skim' })
})

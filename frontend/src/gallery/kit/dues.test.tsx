// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import cases from './dues.cases.json'
import { dateOf, daysBetween, daysText, duesInWeek, duesOf, duesSoon, flashes } from './dues'
import { DueSign } from './DueSign'
import { Moves } from './motion'

const due = (date: string, what = 'x') => ({ path: 'a.md', line: 0, what, from: 'A', when: '', date })

it('reads the same dates and lines as the server (dues.cases.json)', () => {
  expect(cases.dates.map(([t]) => [t, dateOf(t!, cases.today)])).toEqual(cases.dates)
  expect(dateOf('February 29', '2027-12-30')).toBe('2028-02-29')
  const got = duesOf(cases.page.join('\n'), cases.today)
  expect([...got].sort((a, b) => a.line - b.line)).toMatchObject(cases.dues)
  expect(got.map((x) => x.days)).toEqual([-1, 1, 2, 31])
})

it('counts the days in words, over a change of the clocks too', () => {
  expect([-1, -3, 0, 1, 9].map(daysText)).toEqual(['1 day late', '3 days late', 'today', 'tomorrow', 'in 9 days'])
  expect(daysBetween('2027-03-13', '2027-03-15')).toBe(2)
})

it('shows a week late to two weeks ahead on Today, and each date in its week', () => {
  const all = ['2026-12-06', '2026-12-07', '2026-12-28', '2026-12-29'].map((d) => due(d))
  expect(duesSoon(all, '2026-12-14').map((x) => x.days)).toEqual([-7, 14])
  expect(duesInWeek([due('2026-12-13'), due('2026-12-14', 'A'), due('2026-12-20'), due('2026-12-21')], '2026-12-14')).toEqual([
    { day: 0, title: 'A', due: 'a.md' },
    { day: 6, title: 'x, A', due: 'a.md' },
  ])
})

it('flashes from two days before to the day itself, and stands still where it must', async () => {
  expect([-1, 0, 1, 2, 3].map(flashes)).toEqual([false, true, true, true, false])
  const el = document.createElement('div')
  const root = createRoot(el)
  const flash = async (days: number, on = true, still = false) => {
    await act(async () => root.render(<Moves value={{ on, look: '' }}><DueSign days={days} still={still} /></Moves>))
    return !!el.querySelector('[data-flash]')
  }
  expect([await flash(2), await flash(3), await flash(-1), await flash(2, false), await flash(2, true, true)]).toEqual([true, false, false, false, false])
  await act(async () => root.unmount())
})

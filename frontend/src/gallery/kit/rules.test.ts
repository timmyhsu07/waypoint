import { expect, test } from 'vitest'
import { sideBySide } from './rules'

test('events at the same time get columns; the rest keep the full width', () => {
  const lab = { start: 13, end: 14 }
  const advisor = { start: 13.5, end: 14.5 }
  const after = { start: 14, end: 15 }
  const alone = { start: 16, end: 17 }
  const next = { start: 17, end: 18 }
  const at = sideBySide([alone, after, advisor, lab, next])
  expect([lab, advisor, after, alone, next].map((e) => at.get(e))).toEqual([
    { col: 0, cols: 2 }, { col: 1, cols: 2 }, { col: 0, cols: 2 }, { col: 0, cols: 1 }, { col: 0, cols: 1 },
  ])
})

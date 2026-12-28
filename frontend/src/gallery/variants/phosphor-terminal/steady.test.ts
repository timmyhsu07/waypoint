/// <reference types="node" />
import { globSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// Tim's word, 2026-12-27: no label flickers in this design, but one sign at a time (Life.tsx). What may move here: rain,
// light on the ground, the cursor, and the clock's colon.
const MAY_MOVE = ['pt-lit', 'pt-rain', 'pt-pool', 'pt-breathe', 'pt-hazard', 'pt-scan', 'pt-holo-in', 'pt-pulse', 'pt-blink', 'pt-colon']

it('has no flickering label', () => {
  const css = globSync('src/gallery/variants/phosphor-terminal/*.css').map((f) => readFileSync(f, 'utf8')).join('\n')
  const used = [...css.matchAll(/animation(?:-name)?:\s*(pt-[\w-]+)/g)].map((m) => m[1]!)
  expect(used.length).toBeGreaterThan(3)
  expect(used.filter((n) => !MAY_MOVE.includes(n))).toEqual([])
  for (const gone of ['pt-strike', 'pt-tube', 'pt-faulty']) expect(css).not.toContain(gone)
})

/// <reference types="node" />
import { globSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// Tim's word, 2026-12-27: no label flickers in this design. What may move: rain, light on the ground, the cursor.
const MAY_MOVE = ['pt-lit', 'pt-rain', 'pt-pool', 'pt-breathe', 'pt-hazard', 'pt-scan', 'pt-pulse', 'pt-blink']

it('has no flickering label', () => {
  const css = globSync('src/gallery/variants/phosphor-terminal/*.css').map((f) => readFileSync(f, 'utf8')).join('\n')
  const used = [...css.matchAll(/animation(?:-name)?:\s*(pt-[\w-]+)/g)].map((m) => m[1]!)
  expect(used.length).toBeGreaterThan(3)
  expect(used.filter((n) => !MAY_MOVE.includes(n))).toEqual([])
  for (const gone of ['pt-strike', 'pt-tube', 'pt-faulty']) expect(css).not.toContain(gone)
})

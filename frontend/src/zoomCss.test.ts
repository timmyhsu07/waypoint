/// <reference types="node" />
// What WebKit gets wrong while Waypoint.app zooms the page (0.18), kept out of the styles.
import { globSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const lines = globSync('src/**/*.css').flatMap((f) => readFileSync(f, 'utf8').split('\n').map((text, i) => ({ at: `${f}:${i + 1}`, text })))

test('container queries are in rem: in px they are measured without the zoom', () => {
  expect(lines.length).toBeGreaterThan(1000)
  expect(lines.filter((l) => /@container[^{]*\dpx/.test(l.text)).map((l) => l.at)).toEqual([])
})
test('a font size in cq units is divided by the zoom, which it would count twice', () => {
  expect(lines.filter((l) => /font(-size)?:[^;]*\dcq/.test(l.text) && !l.text.includes('--pz')).map((l) => l.at)).toEqual([])
})

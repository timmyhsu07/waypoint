import { expect, test } from 'vitest'
import doc from '../../../docs/ui-requirements.md?raw'
import { REQUIREMENTS, type Coverage } from './requirements'

// Every variant's coverage map; a new variant adds its line here (tsc already refuses a map with an id missing).
const MAPS = import.meta.glob<{ default: Coverage }>('./variants/*/coverage.ts', { eager: true })

test('the doc and requirements.ts list the same ids, once each', () => {
  const inDoc = [...doc.matchAll(/^\| (UR-[A-Z]+-\d+) \|/gm)].map((m) => m[1])
  const inCode = REQUIREMENTS.map((r) => r.id)
  expect(new Set(inDoc).size).toBe(inDoc.length)
  expect(new Set(inCode).size).toBe(inCode.length)
  expect(inCode).toEqual(inDoc)
})

// Skipped until T-045 to T-049 add each variant's coverage.ts; the last of them turns it back on.
test.skip('every gallery variant has a coverage map', () => {
  const dirs = Object.keys(import.meta.glob('./variants/*/meta.ts')).map((p) => p.split('/')[2])
  const mapped = Object.keys(MAPS).map((p) => p.split('/')[2])
  expect(mapped.sort()).toEqual(dirs.sort())
})

test.each(Object.entries(MAPS))('%s maps every requirement to a place', (_path, mod) => {
  const map = mod.default as Record<string, string>
  const unmapped = REQUIREMENTS.filter((r) => !(map[r.id] ?? '').trim()).map((r) => r.id)
  expect(unmapped).toEqual([])
  const extra = Object.keys(map).filter((id) => !REQUIREMENTS.some((r) => r.id === id))
  expect(extra).toEqual([])
})

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PICKS } from '../../../styles/styles'
import { contrast } from '../exchange/themes'
import { THEMES } from './settings'

const css = readFileSync('src/gallery/variants/phosphor-terminal/theme.css', 'utf8')
/** A scheme's own variables; one that points at another is followed. */
function scheme(id: string) {
  const body = css.split(`\n.pt-root[data-theme='${id}'] {`)[1]?.split('\n}')[0] ?? ''
  const own = new Map([...body.matchAll(/--([\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]]))
  const read = (k: string): string => own.get(k) ?? { selfg: own.get('bg')!, key: own.get('head')!, num: own.get('head')!, mark: own.get('hi')!, hotfg: own.get('bg')! }[k] ?? ''
  const ws = [...css.matchAll(new RegExp(`data-theme='${id}'\\]\\) \\[data-ws='\\w+'\\] \\{\\s*--ws: (#\\w+)`, 'g'))].map((m) => m[1])
  return { own, read, ws }
}

describe('Night City schemes', () => {
  it('offers the same ones as the list of looks, each written once', () => {
    expect(THEMES.map((t) => [t.id, t.label])).toEqual(PICKS.find((s) => s.id === 'wireframe')!.themes.map((t) => [t.id, t.label]))
    for (const t of THEMES) expect(css.split(`\n.pt-root[data-theme='${t.id}'] {`).length, t.id).toBe(2)
  })
  it.each(['kabukicho', 'taxi', 'sodium', 'harbor', 'blackout', 'daybreak'])('%s: text reaches 4.5:1 on the page and on a panel', (id) => {
    const s = scheme(id)
    expect(s.ws).toHaveLength(id === 'blackout' ? 0 : 5)
    for (const ground of [s.read('bg'), s.read('panel')]) {
      for (const r of ['ink', 'text', 'head', 'dim', 'hi', 'key', 'num', 'mark', 'ok', 'warn', 'bad']) expect(contrast(s.read(r), ground), `${r} on ${ground}`).toBeGreaterThanOrEqual(4.5)
      for (const c of s.ws) expect(contrast(c, ground), c).toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast(s.read('selfg'), s.read('fill'))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(s.read('hotfg'), s.read('bad'))).toBeGreaterThanOrEqual(4.5)
  })
})

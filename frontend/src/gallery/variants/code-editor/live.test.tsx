import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { initialState, viewOf, type Screen } from '../../demo'
import { SAMPLE_DATA } from '../../sample'
import { useDemo } from '../../useDemo'
import CodeEditor from './index'
import { BW, addedPlace, mapLayout } from './map'

const base = SAMPLE_DATA.workspaces[0]
const extra = (n: number) => Array.from({ length: n }, (_, i) => ({ ...base, id: `w${i + 1}`, name: `Zeta ${i + 1}` }))
const rect = (id: string, p: Record<string, [number, number]>, h: (id: string) => number) => ({ x: p[id][0], y: p[id][1], w: BW, h: h(id) })
const hit = (a: ReturnType<typeof rect>, b: ReturnType<typeof rect>) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

describe('DEC3: added workspaces get a free place', () => {
  it('addedPlace goes left to right, then down', () => {
    expect(addedPlace(0, 30)).toEqual([1, 30])
    expect(addedPlace(1, 30)).toEqual([47, 30])
    expect(addedPlace(2, 30, [8, 8])).toEqual([1, 39])
    expect(addedPlace(4, 30, [8, 8, 8, 8])).toEqual([1, 48])
  })

  for (let n = 1; n <= 6; n++) {
    it(`${n} added: none over a fixed box or each other`, () => {
      const fixed = SAMPLE_DATA.workspaces.map((w) => w.id)
      const ids = [...fixed, ...extra(n).map((w) => w.id)]
      const lay = mapLayout(ids)
      const rects = ids.map((id) => rect(id, lay.pos, lay.h))
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(hit(rects[i], rects[j]), `${ids[i]} vs ${ids[j]}`).toBe(false)
    })
  }
})

describe('live app', () => {
  const data = { ...SAMPLE_DATA, workspaces: [...SAMPLE_DATA.workspaces, ...extra(4)] }
  const run = (props: Record<string, unknown>, live = true, screen: Screen = 'map') => {
    const useData = () => { const s = initialState(screen, data); return { ...useDemo(screen), live, state: s, view: viewOf(s) } as unknown as ReturnType<typeof useDemo> }
    return renderToString(createElement(CodeEditor, { initialScreen: screen, embed: false, useData, ...props }))
  }

  it('keeps demo actions, simulated saves and placeholder status out of live pages', () => {
    const map = run({})
    expect(map).not.toMatch(/tim@gmail|google synced|by job|sweep all spaces|park prep, sleep/)
    expect(run({}, true, 'notes')).not.toMatch(/<textarea|delete page|New page title|data-act="chk:/)
    expect(run({}, true, 'today')).not.toMatch(/data-act="(edit|del):/)
    expect(run({}, true, 'workspaces')).not.toMatch(/last_opened|last_closed|data-act="tabopen:/)
    expect(run({}, true, 'inbox')).not.toContain('data-act="original"')
    expect(run({}, false, 'notes')).toContain('<textarea')
  })

  it('shows a place for each of 9 workspaces', () => {
    expect(data.workspaces).toHaveLength(9)
    const html = run({})
    for (const w of data.workspaces) expect(html.match(/data-act="[^"]*"/g)?.join('|') ?? '', w.name).toContain(`data-act="box:${w.id}"`)
  })
})

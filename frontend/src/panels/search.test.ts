import { expect, test } from 'vitest'
import type { NodeRow, Task, WindowRow } from '../api'
import { searchHits } from './search'

const nodes = [
  { id: 1, name: 'Research', windows: 2 },
  { id: 2, name: 'Internships', windows: 0 },
] as NodeRow[]
const tasks = [
  { id: 7, title: 'Pset 9 linear algebra', box: 'Classes', status: 'open' },
  { id: 8, title: 'Research poster', box: 'Research', status: 'done' },
] as Task[]
const windows = [
  { id: 3, wid: 101, app: 'Code', title: 'waypoint', space: 4 },
  { id: 4, wid: null, app: 'TextEdit', title: 'research notes', space: null },
] as WindowRow[]

test('searchHits finds boxes, to dos and windows', () => {
  const hits = searchHits('research', { nodes, tasks, windows })
  expect(hits.map((h) => `${h.kind} ${h.label}`)).toEqual(['BOX Research'])
  expect(searchHits('pset', { nodes, tasks, windows })).toEqual([
    { kind: 'TO DO', key: 'task:7', label: 'Pset 9 linear algebra', task: 7 },
  ])
  expect(searchHits('code way', { nodes, tasks, windows })).toEqual([
    { kind: 'WIN', key: 'win:3', label: 'Code · waypoint', wid: 101, space: 4 },
  ])
})

test('searchHits leaves out done to dos and closed windows', () => {
  expect(searchHits('poster', { nodes, tasks, windows })).toEqual([])
  expect(searchHits('notes', { nodes, tasks, windows })).toEqual([])
})

test('searchHits is empty for an empty query', () => {
  expect(searchHits('  ', { nodes, tasks, windows })).toEqual([])
})

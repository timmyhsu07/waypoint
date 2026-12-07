import { expect, test } from 'vitest'
import type { Task } from '../api'
import type { TaskFields } from '../tasks/parse'
import { addTaskProvider, tasksProvider } from './tasks'

const TODAY = '2026-12-05' // a Saturday
const BOXES = [
  { id: 1, name: 'Research' },
  { id: 2, name: 'Internships' },
]

function task(id: number, title: string, extra: Partial<Task> = {}): Task {
  return {
    id,
    title,
    node_id: null,
    box: null,
    due: null,
    minutes: null,
    importance: 2,
    status: 'open',
    link: null,
    created_ms: 0,
    touched_ms: 0,
    done_ms: null,
    score: 0,
    hot: false,
    ...extra,
  }
}

const TASKS = [
  task(1, 'Jane Street OA', { node_id: 2, box: 'Internships', due: '2026-12-06', minutes: 60, score: 118, hot: true }),
  task(2, 'GLIMPSE · UMAP ablation', { node_id: 1, box: 'Research', due: '2026-12-11', minutes: 90, score: 43 }),
  task(3, 'Call the bank', { score: 15 }),
]

function makeTasks() {
  const log: string[] = []
  const p = tasksProvider({
    fetchTasks: async () => TASKS,
    today: () => TODAY,
    markDone: async (id) => void log.push(`done ${id}`),
    finished: (status) => void log.push(status),
    fail: (message) => void log.push(`fail ${message}`),
    goToday: () => void log.push('today'),
    startTimer: (t) => void log.push(`timer ${t.id} ${t.title}`),
  })
  return { p, log }
}

test('to dos show when typing at the root', async () => {
  const { p } = makeTasks()
  await p.refresh()
  expect(p.search('', null)).toEqual([])
  const [row] = p.search('ablation', null)
  expect([row.kind, row.code, row.title, row.sub, row.tag]).toEqual([
    'task',
    'TO DO',
    'GLIMPSE · UMAP ablation',
    'RES · 90M · Due Fri 12.11',
    undefined,
  ])
  expect(p.search('oa', null)[0].tag).toBe('HOT')
})

test('Done finishes back at the root', async () => {
  const finished: string[] = []
  const p = tasksProvider({
    fetchTasks: async () => TASKS,
    today: () => TODAY,
    markDone: async () => {},
    finished: (status) => void finished.push(status),
    fail: () => {},
    goToday: () => {},
    startTimer: () => {},
  })
  await p.refresh()
  await p.actions(p.search('bank', null)[0])[0].run()
  expect(finished).toEqual(['To do done'])
})

test('a box shows its open to dos', async () => {
  const { p } = makeTasks()
  await p.refresh()
  expect(p.search('', { node: 1 }).map((i) => i.title)).toEqual(['GLIMPSE · UMAP ablation'])
  expect(p.search('', { node: 'unsorted' }).map((i) => i.title)).toEqual(['Call the bank'])
  expect(p.search('jane', { node: 1 })).toEqual([])
})

test('Done marks it done and says so; Today goes to the page', async () => {
  const { p, log } = makeTasks()
  await p.refresh()
  const [row] = p.search('bank', null)
  const [done, today] = p.actions(row)
  expect([done.id, done.label, done.key]).toEqual(['done', 'Done', '↵'])
  expect([today.id, today.label, today.key]).toEqual(['today', 'Today', 'T'])
  await done.run()
  await today.run()
  expect(log).toEqual(['done 3', 'To do done', 'today'])
})

test('the switcher popup has no footer timer, so it offers no Start timer', async () => {
  const p = tasksProvider({
    fetchTasks: async () => TASKS,
    today: () => TODAY,
    markDone: async () => {},
    finished: () => {},
    fail: () => {},
    goToday: () => {},
  })
  await p.refresh()
  expect(p.actions(p.search('bank', null)[0]).map((a) => a.id)).toEqual(['done', 'today'])
})

function makeAdd() {
  const created: TaskFields[] = []
  const log: string[] = []
  const p = addTaskProvider({
    fetchBoxes: async () => BOXES,
    today: () => TODAY,
    create: async (t) => void created.push(t),
    added: (status) => void log.push(status),
    fail: (message) => void log.push(`fail ${message}`),
  })
  return { p, created, log }
}

test('Add to do parses the query and adds to the box in view', async () => {
  const { p, created, log } = makeAdd()
  await p.refresh()
  expect(p.last).toBe(true)
  expect(p.search('', null)).toEqual([])
  const [row] = p.search('Read UMAP paper fri 45m', { node: 1 })
  expect([row.code, row.title, row.sub]).toEqual(['NEW', 'Add to do: Read UMAP paper', 'RES · 45M · Due Fri 12.11'])
  const [add] = p.actions(row)
  expect([add.id, add.label, add.key, add.disabled]).toEqual(['add', 'Add', '↵', undefined])
  await add.run()
  expect(created).toEqual([
    { title: 'Read UMAP paper', node_id: 1, due: '2026-12-11', minutes: 45, importance: 2, link: null },
  ])
  expect(log).toEqual(['Added to do'])
  // #box names another box; at the root or in Unsorted there is no box.
  const [other] = p.search('OA prep #int !', { node: 1 })
  expect(other.sub).toBe('INT · HIGH')
  await p.actions(other)[0].run()
  expect(created[1]).toMatchObject({ node_id: 2, importance: 3 })
  await p.actions(p.search('Call the bank', { node: 'unsorted' })[0])[0].run()
  expect(created[2].node_id).toBeNull()
})

test('a bad query explains itself', async () => {
  const { p, created } = makeAdd()
  await p.refresh()
  const [row] = p.search('fri 60m', null)
  expect([row.title, row.sub]).toEqual(['Add to do', 'A to do needs a title'])
  const [add] = p.actions(row)
  expect(add.disabled).toBe('A to do needs a title')
  expect(p.search('x #zzz', null)[0].sub).toBe('No box named zzz')
  expect(created).toEqual([])
})

test('a to do offers Start timer', async () => {
  const { p, log } = makeTasks()
  await p.refresh()
  const [row] = p.search('bank', null)
  const timer = p.actions(row).find((a) => a.id === 'timer')!
  expect([timer.label, timer.key]).toEqual(['Start timer', 'S'])
  await timer.run()
  expect(log).toEqual(['timer 3 Call the bank'])
})

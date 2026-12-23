import { describe, expect, it } from 'vitest'
import { reduce } from '../gallery/demo'
import type { DemoAction, DemoState } from '../gallery/demo'
import type { Todo } from '../gallery/kit/todo'
import { readLine, toLine } from '../gallery/kit/todo'
import type { ShellMessage } from '../shell'
import type { Group } from './actions'
import * as f from './fixtures'
import { makeFollow } from './actions'
import { makeHubWork } from './hubWork'
import { toTodos, toWorkspaceData } from './toData'

const MARK = 'MARKER'
const WINDOWS = [
  { ...f.WINDOWS[0], title: MARK, space: 3 },
  { ...f.WINDOWS[1], title: MARK },
  { ...f.WINDOWS[2], title: MARK, bundle_id: 'org.example.notes', pointer: 'p3' },
  { ...f.WINDOWS[3], locked: true },
]
const SRC: f.Source = {
  ...f.SOURCE,
  windows: WINDOWS,
  tasks: [{ ...f.TASKS[0], id: 21, title: MARK, node_id: 9, box: 'Side Quest', due: '2026-12-11', importance: 1, notes: MARK, link: 'note:x' }],
}
const BOXES = f.NODES.map((n) => ({ id: n.id, name: n.name }))

function harness(src = SRC, failing: string[] = [], seen = src.windows) {
  const calls: f.Call[] = []
  const sent: ShellMessage[] = []
  const reloaded: Group[][] = []
  const data = {
    ...f.harness().s().data,
    ...toWorkspaceData({ workspaces: src.workspaces, nodes: src.nodes, windows: seen, items: src.items, links: {} }),
    ...toTodos(src.tasks, f.NOW),
  }
  let state: DemoState = { ...f.harness().s(), data }
  const said: string[] = []
  const work = makeHubWork(f.fakeApi(calls, src, failing), { post: (m) => sent.push(m) }, async (g) => void reloaded.push(g), {
    get: () => state,
    ids: () => f.harness().ids,
    act: (a: DemoAction) => {
      state = reduce(state, a)
      said.push(state.status ?? '')
    },
    wait: (ms) => (ms === 600 ? Promise.resolve() : new Promise(() => {})), // the later reads have their own test
  })
  const writes = () => calls.filter((c) => !c[0].startsWith('get'))
  return { work, sent, reloaded, said, writes, data }
}
const todoOf = (h: ReturnType<typeof harness>): Todo => ({ ...h.data.todos[0], wsName: 'Side Quest' })
const flush = () => new Promise((r) => setTimeout(r, 0))

describe('reading again after a window action', () => {
  it('reads three more times, so a slow window change shows', async () => {
    const waits: number[] = []
    const read: Group[][] = []
    await makeFollow(async (g) => void read.push(g), async (ms) => void waits.push(ms))(['workspaces'])
    expect(read).toEqual(Array(3).fill(['workspaces']))
    expect(waits.reduce((a, b) => a + b, 0)).toBeGreaterThan(5000)
  })
  it('stops when a newer action takes over', async () => {
    let read = 0
    const go: (() => void)[] = []
    const follow = makeFollow(async () => void read++, () => new Promise<void>((r) => go.push(r)))
    void follow(['workspaces'])
    void follow(['workspaces'])
    go[0]()
    go[1]()
    await flush()
    expect(read).toBe(1)
  })
})

describe('live window actions', () => {
  it('opens, sleeps, wakes, reopens and closes', async () => {
    const h = harness()
    await h.work.openWindow(1)
    await h.work.openWindow(3)
    await h.work.flip(1)
    await h.work.flip(2)
    await h.work.flip(3)
    await h.work.closeWindow(2)
    const back = { type: 'reopen', bundle_id: 'org.example.notes', pointer: 'p3' }
    expect(h.sent).toEqual([
      { type: 'focus', wid: 1, space: 3 }, back, { type: 'store', wid: 1 }, { type: 'focus', wid: 2, space: 1 }, back, { type: 'close', wid: 2 },
    ])
    expect(h.said).toEqual(['Went to 1 window', 'Reopened 1 window', 'Slept 1 window', 'Woke 1 window', 'Reopened 1 window', 'Closed 1 window'])
    expect(h.reloaded).toEqual(Array(6).fill(['workspaces']))
  })

  it('forgets, locks and files', async () => {
    const h = harness()
    await h.work.forgetWindow(3)
    await h.work.lockWindow(1)
    await h.work.lockWindow(4)
    await h.work.fileWindow(2, 'side-quest')
    expect(h.writes()).toEqual([
      ['forgetWindow', [3]], ['patchWindow', [1, { locked: true }]], ['patchWindow', [4, { locked: false }]], ['patchWindow', [2, { node_id: 9 }]],
    ])
    expect(h.said).toEqual(['Forgot 1 window', 'Locked 1 window', 'Unlocked 1 window', 'Filed 1 window'])
  })

  it('neither sleeps, closes nor forgets a locked window', async () => {
    const h = harness()
    await h.work.flip(4)
    await h.work.closeWindow(4)
    const shut = harness({ ...SRC, windows: [{ ...WINDOWS[2], locked: true }] })
    await shut.work.forgetWindow(3)
    expect([h.sent, h.writes(), shut.writes()]).toEqual([[], [], []])
    expect([...h.said, ...shut.said]).toEqual(Array(3).fill('Kept 1 window, it is locked'))
  })

  it('does nothing to a window that is gone or changed', async () => {
    const h = harness({ ...SRC, windows: [{ ...WINDOWS[0], mode: 'stored' }] }, [], WINDOWS)
    await h.work.flip(1)
    await h.work.closeWindow(2)
    await h.work.forgetWindow(1)
    await h.work.fileWindow(2, 'research')
    await h.work.openAll('gone')
    await h.work.deleteTodo('99')
    expect([h.sent, h.writes()]).toEqual([[], []])
    expect(h.said).toEqual(Array(6).fill('That item changed; reloaded'))
    expect(h.reloaded.length).toBe(6)
  })
})

describe('live workspace and to do actions', () => {
  it('opens and closes a workspace', async () => {
    const h = harness()
    await h.work.openAll('research')
    await h.work.closeAll('realtorch', MARK)
    expect(h.writes()).toEqual([['openWorkspace', [1]], ['closeWorkspace', [2, MARK]]])
    expect(h.said).toEqual(['Opened workspace, 1 tab, 0 windows back', 'Closed workspace, saved 2 tabs'])
  })

  it('writes a spaced box so it reads back, and no token for no box', () => {
    const h = harness()
    const r = readLine(toLine(todoOf(h)), BOXES, '2026-12-14')
    expect(r.ok && [r.typed.box, r.typed.title]).toEqual(['Side Quest', MARK])
    expect(toLine({ ...todoOf(h), wsName: '', length: '', urgent: false })).toBe(MARK)
  })

  it('sends only the fields the line changed', async () => {
    const h = harness()
    const todo = todoOf(h)
    expect(todo.when).toBe('Late 3d')
    expect(h.work.editTodo(todo, toLine(todo).replace(MARK, 'New title'))).toBeNull()
    await flush()
    expect(h.work.editTodo(todo, toLine(todo))).toBeNull()
    expect(h.work.editTodo(todo, `${MARK} #research today 90m !`)).toBeNull()
    await flush()
    expect(h.writes()).toEqual([
      ['updateTask', [21, { title: 'New title' }]],
      ['updateTask', [21, { node_id: 1, due: '2026-12-14', importance: 3 }]],
    ])
    expect(h.said).toEqual(['Changed 1 to do', 'Changed 1 to do'])
    expect(h.work.editTodo(todo, '#research')).toBe('A to do needs a title')
  })

  it('moves to today and deletes', async () => {
    const h = harness()
    await h.work.todoToday('21')
    await h.work.deleteTodo('21')
    expect(h.writes()).toEqual([['updateTask', [21, { due: '2026-12-14' }]], ['deleteTask', [21]]])
    expect(h.reloaded).toEqual(Array(2).fill(['todos', 'workspaces']))
  })

  it("says Couldn't save when a route fails, and no title in any status line", async () => {
    const h = harness(SRC, ['patchWindow', 'forgetWindow', 'openWorkspace', 'closeWorkspace', 'updateTask', 'deleteTask'])
    await h.work.lockWindow(1)
    await h.work.fileWindow(1, 'research')
    await h.work.forgetWindow(3)
    await h.work.openAll('research')
    await h.work.closeAll('research', MARK)
    h.work.editTodo(todoOf(h), 'Other')
    await flush()
    await h.work.todoToday('21')
    await h.work.deleteTodo('21')
    expect(h.said.map((s) => s.startsWith("Couldn't save"))).toEqual(Array(8).fill(true))
    expect(h.said.join()).not.toContain(MARK)
    expect(h.reloaded.length).toBe(8)
  })
})

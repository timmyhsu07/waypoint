// O9: search stays under 20 ms per keystroke, on five times this Mac's data (10 boxes, 200 windows,
// 300 tabs, 300 mail threads, 100 to dos), through the real providers.
import { expect, test } from 'vitest'
import type { MailThread, NodeRow, TabRow, Task, WindowRow } from '../api'
import { commandsProvider } from '../providers/commands'
import { mailProvider } from '../providers/mail'
import { nodesProvider } from '../providers/nodes'
import { searchAll } from '../providers/registry'
import { tabsProvider } from '../providers/tabs'
import { tasksProvider } from '../providers/tasks'
import type { Provider } from '../providers/types'
import { windowsProvider } from '../providers/windows'

const WORDS = (
  'lab sync research notes chrome draft review plan meeting class paper torch model data deck ' +
  'budget invite summary weekly report design build test deploy issue fix release notes reader ' +
  'calendar inbox prep interview offer resume project sprint backlog roadmap memo thread'
).split(' ')
const APPS = ['Google Chrome', 'Code', 'Finder', 'Terminal', 'Notes', 'Preview', 'Slack', 'Mail']

/** The same words every run: a small linear congruential generator, seeded. */
function words(seed: number) {
  let s = seed
  const next = () => (s = (s * 1103515245 + 12345) % 2147483648)
  return (n: number) => Array.from({ length: n }, () => WORDS[next() % WORDS.length]).join(' ')
}

function fixtures() {
  const w = words(7)
  const nodes: NodeRow[] = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: w(2), windows: 20 }))
  const windows: WindowRow[] = Array.from({ length: 200 }, (_, i) => ({
    id: i + 1,
    wid: 1000 + i,
    app: APPS[i % APPS.length],
    bundle_id: null,
    title: w(4),
    space: 1 + (i % 6),
    space_index: 1 + (i % 6),
    fullscreen: false,
    mode: i % 5 === 0 ? 'stored' : 'bar',
    locked: false,
    node_id: i % 3 === 0 ? null : 1 + (i % 10),
    pointer: null,
    focused_ms: 1_000_000 - i,
    closed_ms: null,
  }))
  const tabs: TabRow[] = Array.from({ length: 300 }, (_, i) => ({
    id: i + 1,
    window_id: 1 + (i % 8),
    index: i % 30,
    title: w(5),
    url: `https://example.com/${w(2).replace(' ', '/')}`,
    active: i % 30 === 0,
    pinned: false,
    audible: false,
    last_accessed: 1_000_000 - i,
  }))
  const mail: MailThread[] = Array.from({ length: 300 }, (_, i) => ({
    thread_id: `t${i}`,
    subject: w(5),
    from_name: w(2),
    from_addr: `p${i}@example.com`,
    date_ms: 1_000_000 - i,
    snippet: w(10),
    unread: i % 4 === 0,
    count: 1 + (i % 3),
    triage: i % 3 === 0 ? 'reply' : 'fyi',
    triage_by: 'model',
  }))
  const tasks: Task[] = Array.from({ length: 100 }, (_, i) => ({
    id: i + 1,
    title: w(4),
    node_id: null,
    box: null,
    due: null,
    minutes: null,
    importance: 2,
    status: 'open',
    link: null,
    created_ms: i,
    touched_ms: i,
    done_ms: null,
    score: 100 - i,
    hot: false,
  }))
  return { nodes, windows, tabs, mail, tasks }
}

async function providers(): Promise<Provider[]> {
  const f = fixtures()
  const noop = () => {}
  const windows = windowsProvider({
    fetchWindows: async () => f.windows,
    nodeNames: () => nodes.names(),
    act: {} as Parameters<typeof windowsProvider>[0]['act'],
  })
  const nodes = nodesProvider({ fetchNodes: async () => f.nodes, unsortedCount: () => windows.unsortedCount(), open: noop })
  const tabs = tabsProvider({
    fetchTabs: async () => ({ connected: true, tabs: f.tabs }),
    act: {} as Parameters<typeof tabsProvider>[0]['act'],
  })
  const tasks = tasksProvider({
    fetchTasks: async () => f.tasks,
    today: () => '2026-12-06',
  } as unknown as Parameters<typeof tasksProvider>[0])
  const mail = mailProvider({ fetchMail: async () => f.mail, act: { read: noop, original: async () => {} } })
  const commands = commandsProvider({
    post: noop,
    open: noop,
    pickTheme: noop,
    goPage: noop,
    sync: noop,
    connectGoogle: noop,
    googleConnected: async () => true,
    googleCalendar: async () => {},
  })
  const list = [nodes, windows, tabs, tasks, mail, commands]
  await Promise.all(list.map((p) => p.refresh()))
  return list
}

test('search stays under 20 ms per keystroke at 5x this Mac\'s size', async () => {
  const list = await providers()
  searchAll(list, 'warm up', null)
  const samples: number[] = []
  for (const query of ['lab sync', 'research notes', 'ch', 'zzz']) {
    for (let n = 1; n <= query.length; n++) {
      const t0 = performance.now()
      const groups = searchAll(list, query.slice(0, n), null)
      samples.push(performance.now() - t0)
      if (query === 'lab sync' && n === query.length) expect(groups.length).toBeGreaterThan(0)
    }
  }
  const sorted = [...samples].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  const max = sorted[sorted.length - 1]
  console.info(`O9 search: ${samples.length} keystrokes, median ${median.toFixed(2)} ms, max ${max.toFixed(2)} ms`)
  expect(max).toBeLessThan(20)
})

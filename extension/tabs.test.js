import { expect, test } from 'vitest'
import { groupsOut, relevantChange, runCommand, snapshot } from './tabs.js'

test('snapshot keeps the fields Waypoint uses and leaves out incognito tabs', () => {
  const tabs = [
    { id: 7, windowId: 2, index: 0, title: 'Docs', url: 'https://a.dev/x', active: true, pinned: false,
      audible: false, lastAccessed: 1733300000000, incognito: false, favIconUrl: 'f' },
    { id: 8, windowId: 3, index: 0, title: 'Private', url: 'https://b.dev', active: true, pinned: false, incognito: true },
  ]
  expect(snapshot(tabs)).toEqual([{ id: 7, window_id: 2, index: 0, title: 'Docs', url: 'https://a.dev/x',
    active: true, pinned: false, audible: false, last_accessed: 1733300000000, group_id: -1 }])
})

test('snapshot carries the tab group', () => {
  const tabs = [
    { id: 1, windowId: 2, index: 0, url: 'https://a.dev', active: false, pinned: false, groupId: 4 },
    { id: 2, windowId: 2, index: 1, url: 'https://b.dev', active: false, pinned: false, groupId: -1 },
  ]
  expect(snapshot(tabs).map((t) => t.group_id)).toEqual([4, -1])
})

test('groupsOut keeps title, color and collapsed, and only groups of tabs it reports', () => {
  const groups = [
    { id: 4, windowId: 2, title: 'Docs', color: 'blue', collapsed: true },
    { id: 9, windowId: 3, title: 'Private', color: 'red', collapsed: false },
    { id: 5, windowId: 2, color: 'grey', collapsed: false },
  ]
  const tabs = snapshot([
    { id: 1, windowId: 2, index: 0, url: 'https://a.dev', active: false, pinned: false, groupId: 4 },
    { id: 2, windowId: 2, index: 1, url: 'https://b.dev', active: false, pinned: false, groupId: 5 },
    { id: 3, windowId: 3, index: 0, url: 'https://c.dev', active: false, pinned: false, groupId: 9, incognito: true },
  ])
  expect(groupsOut(groups, tabs)).toEqual([
    { id: 4, title: 'Docs', color: 'blue', collapsed: true },
    { id: 5, title: '', color: 'grey', collapsed: false },
  ])
})

test('a loading tab reports its pending URL and an empty title', () => {
  expect(snapshot([{ id: 1, windowId: 1, index: 0, pendingUrl: 'https://c.dev', active: false, pinned: false }])[0])
    .toMatchObject({ url: 'https://c.dev', title: '', audible: false, last_accessed: null })
})

test('a tab without an id is left out', () => {
  expect(snapshot([{ windowId: 1, index: 0, title: 'x', url: 'https://d.dev', active: false, pinned: false }])).toEqual([])
})

test('relevantChange: title, url, pinned, audible and group count; status and favicon do not', () => {
  expect([{ title: 'a' }, { url: 'b' }, { pinned: true }, { audible: true }, { groupId: 3 }].every(relevantChange)).toBe(true)
  expect([{ status: 'loading' }, { favIconUrl: 'x' }].some(relevantChange)).toBe(false)
})

/** A stand-in for the chrome API that records each call. */
function fakeApi({ gone = false } = {}) {
  const calls = []
  const api = {
    tabs: {
      get: async (id) => {
        calls.push(['tabs.get', id])
        if (gone) throw new Error(`No tab with id: ${id}.`)
        return { id, windowId: 2 }
      },
      update: async (id, props) => void calls.push(['tabs.update', id, props]),
      remove: async (id) => {
        calls.push(['tabs.remove', id])
        if (gone) throw new Error(`No tab with id: ${id}.`)
      },
    },
    windows: { update: async (id, props) => void calls.push(['windows.update', id, props]) },
  }
  return { api, calls }
}

test('focus makes the tab active, then focuses its window', async () => {
  const { api, calls } = fakeApi()
  expect(await runCommand({ type: 'focus', id: 1, tab_id: 7 }, api)).toEqual({ type: 'result', id: 1, ok: true })
  expect(calls).toEqual([['tabs.get', 7], ['tabs.update', 7, { active: true }], ['windows.update', 2, { focused: true }]])
})

test('a tab that no longer exists answers Tab is gone', async () => {
  const { api } = fakeApi({ gone: true })
  expect(await runCommand({ type: 'focus', id: 2, tab_id: 7 }, api)).toEqual({ type: 'result', id: 2, ok: false, error: 'Tab is gone' })
  expect(await runCommand({ type: 'close', id: 3, tab_id: 7 }, api)).toEqual({ type: 'result', id: 3, ok: false, error: 'Tab is gone' })
})

test('close removes the tab', async () => {
  const { api, calls } = fakeApi()
  expect(await runCommand({ type: 'close', id: 4, tab_id: 7 }, api)).toEqual({ type: 'result', id: 4, ok: true })
  expect(calls).toEqual([['tabs.remove', 7]])
})

test('an unknown command is refused', async () => {
  const { api, calls } = fakeApi()
  expect(await runCommand({ type: 'paint', id: 5, tab_id: 7 }, api)).toEqual({ type: 'result', id: 5, ok: false, error: 'Unknown command' })
  expect(calls).toEqual([])
})

const GMAIL = {
  type: 'show',
  id: 10,
  match: 'https://mail.google.com/*',
  title_hint: 'me@example.com',
  hash: '#all/abc',
  url: 'https://mail.google.com/mail/u/me@example.com/#all/abc',
}

/** A stand-in for the chrome API with tabs to find, recording each call. */
function showApi(tabs, { focused = { id: 9 } } = {}) {
  const calls = []
  const api = {
    tabs: {
      query: async (q) => {
        calls.push(['tabs.query', q])
        return tabs
      },
      update: async (id, props) => void calls.push(['tabs.update', id, props]),
      create: async (props) => {
        calls.push(['tabs.create', props])
        return { id: 99, windowId: props.windowId }
      },
    },
    windows: {
      update: async (id, props) => void calls.push(['windows.update', id, props]),
      getLastFocused: async (opts) => {
        calls.push(['windows.getLastFocused', opts])
        if (!focused) throw new Error('No window')
        return focused
      },
      create: async (props) => void calls.push(['windows.create', props]),
    },
  }
  return { api, calls }
}

const gmailTab = (id, windowId, url, title, lastAccessed, extra = {}) => ({ id, windowId, url, title, lastAccessed, ...extra })

test('show picks the tab whose title names the account', async () => {
  const { api, calls } = showApi([
    gmailTab(1, 2, 'https://mail.google.com/mail/u/0/#inbox', 'Inbox - other@example.com - Gmail', 30),
    gmailTab(2, 3, 'https://mail.google.com/mail/u/1/#inbox', 'Inbox (2) - me@example.com - Gmail', 10),
    gmailTab(3, 4, 'https://mail.google.com/mail/u/1/#sent', 'Sent - me@example.com - Gmail', 20),
    gmailTab(4, 5, 'https://mail.google.com/mail/u/1/#inbox', 'Inbox - me@example.com - Gmail', 40, { incognito: true }),
  ])
  expect(await runCommand(GMAIL, api)).toEqual({ type: 'result', id: 10, ok: true, created: false })
  expect(calls).toEqual([
    ['tabs.query', { url: 'https://mail.google.com/*' }],
    ['tabs.update', 3, { url: 'https://mail.google.com/mail/u/1/#all/abc', active: true }],
    ['windows.update', 4, { focused: true }],
  ])
})

test("show keeps the tab's path and changes only the hash", async () => {
  const { api, calls } = showApi([gmailTab(1, 2, 'https://mail.google.com/mail/u/1/?zx=q#inbox/FMfc', 'x me@example.com', 1)])
  await runCommand(GMAIL, api)
  expect(calls[1]).toEqual(['tabs.update', 1, { url: 'https://mail.google.com/mail/u/1/?zx=q#all/abc', active: true }])
  // Without a hash (Google Calendar) the tab is only shown, as it is.
  const cal = showApi([gmailTab(5, 6, 'https://calendar.google.com/calendar/r/week', 'Google Calendar', 1)])
  const open = { type: 'show', id: 11, match: 'https://calendar.google.com/*', title_hint: null, hash: null,
    url: 'https://calendar.google.com/calendar/r' }
  expect(await runCommand(open, cal.api)).toEqual({ type: 'result', id: 11, ok: true, created: false })
  expect(cal.calls.slice(1)).toEqual([['tabs.update', 5, { active: true }], ['windows.update', 6, { focused: true }]])
})

test('show opens a tab when none matches', async () => {
  const { api, calls } = showApi([gmailTab(1, 2, 'https://mail.google.com/mail/u/0/#inbox', 'Inbox - other@example.com - Gmail', 30)])
  expect(await runCommand(GMAIL, api)).toEqual({ type: 'result', id: 10, ok: true, created: true })
  expect(calls.slice(1)).toEqual([
    ['windows.getLastFocused', { windowTypes: ['normal'] }],
    ['tabs.create', { url: GMAIL.url, windowId: 9, active: true }],
    ['windows.update', 9, { focused: true }],
  ])
  // No Chrome window at all: a new one.
  const none = showApi([], { focused: null })
  expect(await runCommand(GMAIL, none.api)).toEqual({ type: 'result', id: 10, ok: true, created: true })
  expect(none.calls.at(-1)).toEqual(['windows.create', { url: GMAIL.url, focused: true }])
})

test('show refuses other hosts', async () => {
  const refused = { type: 'result', id: 10, ok: false, error: 'Refused: not a Google page' }
  for (const bad of [
    { match: 'https://evil.example/*' },
    { url: 'https://evil.example/mail' },
    { url: 'https://mail.google.com.evil.example/' },
    { url: 'javascript:alert(1)' },
    { hash: '/elsewhere' },
  ]) {
    const { api, calls } = showApi([])
    expect(await runCommand({ ...GMAIL, ...bad }, api)).toEqual(refused)
    expect(calls).toEqual([])
  }
})

/** A stand-in for the chrome API that open_tabs uses: new tabs get ids from 100 up. */
function openApi({ moveFails = false } = {}) {
  const calls = []
  let next = 100
  const api = {
    windows: {
      create: async (props) => {
        calls.push(['windows.create', props])
        return { id: 9, tabs: [{ id: props.tabId ?? next++ }] }
      },
    },
    tabs: {
      create: async (props) => {
        calls.push(['tabs.create', props])
        return { id: next++ }
      },
      move: async (id, props) => {
        calls.push(['tabs.move', id, props])
        if (moveFails) throw new Error(`No tab with id: ${id}.`)
      },
      update: async (id, props) => void calls.push(['tabs.update', id, props]),
      ungroup: async (ids) => void calls.push(['tabs.ungroup', ids]),
      group: async (opts) => {
        calls.push(['tabs.group', opts])
        return 50
      },
    },
    tabGroups: { update: async (id, props) => void calls.push(['tabGroups.update', id, props]) },
  }
  return { api, calls }
}

test('open_tabs makes one window and groups by title', async () => {
  const { api, calls } = openApi()
  const msg = {
    type: 'open_tabs',
    id: 3,
    tabs: [
      { url: 'https://a.dev/', pinned: true, group: null },
      { url: 'https://b.dev/', pinned: false, group: 'Docs' },
      { url: 'https://c.dev/', pinned: false, group: 'Docs' },
    ],
  }
  expect(await runCommand(msg, api)).toEqual({ type: 'result', id: 3, ok: true, window_id: 9 })
  expect(calls).toEqual([
    ['windows.create', { url: 'https://a.dev/', focused: true }],
    ['tabs.create', { windowId: 9, url: 'https://b.dev/', active: false }],
    ['tabs.create', { windowId: 9, url: 'https://c.dev/', active: false }],
    ['tabs.update', 100, { pinned: true }],
    ['tabs.group', { tabIds: [101, 102], createProperties: { windowId: 9 } }],
    ['tabGroups.update', 50, { title: 'Docs', collapsed: false }],
  ])
})

test('open_tabs moves reused tabs instead of opening them again', async () => {
  const { api, calls } = openApi()
  const msg = {
    type: 'open_tabs',
    id: 4,
    tabs: [
      { url: 'https://a.dev/', pinned: false, group: null, tab_id: 7 },
      { url: 'https://b.dev/', pinned: false, group: null },
      { url: 'https://c.dev/', pinned: false, group: 'Docs', tab_id: 8 },
    ],
  }
  expect(await runCommand(msg, api)).toEqual({ type: 'result', id: 4, ok: true, window_id: 9 })
  expect(calls).toEqual([
    ['tabs.ungroup', [7, 8]],
    ['windows.create', { tabId: 7, focused: true }],
    ['tabs.create', { windowId: 9, url: 'https://b.dev/', active: false }],
    ['tabs.move', 8, { windowId: 9, index: -1 }],
    ['tabs.group', { tabIds: [8], createProperties: { windowId: 9 } }],
    ['tabGroups.update', 50, { title: 'Docs', collapsed: false }],
  ])
})

test('open_tabs opens a reused tab that has gone since', async () => {
  const { api, calls } = openApi({ moveFails: true })
  const msg = {
    type: 'open_tabs',
    id: 5,
    tabs: [
      { url: 'https://a.dev/', pinned: false, group: null },
      { url: 'https://b.dev/', pinned: false, group: null, tab_id: 8 },
    ],
  }
  expect(await runCommand(msg, api)).toEqual({ type: 'result', id: 5, ok: true, window_id: 9 })
  expect(calls.slice(-2)).toEqual([
    ['tabs.move', 8, { windowId: 9, index: -1 }],
    ['tabs.create', { windowId: 9, url: 'https://b.dev/', active: false }],
  ])
})

test('open_tabs refuses anything but http and https', async () => {
  for (const url of ['chrome://settings', 'file:///etc/hosts', 'javascript:alert(1)', 'data:text/html,x']) {
    const { api, calls } = openApi()
    const msg = { type: 'open_tabs', id: 6, tabs: [{ url: 'https://a.dev/', pinned: false, group: null }, { url }] }
    expect(await runCommand(msg, api)).toEqual({ type: 'result', id: 6, ok: false, error: 'Refused: not a web page' })
    expect(calls).toEqual([])
  }
  const { api } = openApi()
  expect(await runCommand({ type: 'open_tabs', id: 7, tabs: [] }, api)).toMatchObject({ ok: false })
})

/** A stand-in for what park uses; tabs lists the open tabs Chrome would report. */
function parkApi(tabs, recent = []) {
  const calls = []
  const api = {
    tabs: {
      query: async (q) => {
        calls.push(['tabs.query', q])
        return tabs
      },
      move: async (ids, props) => void calls.push(['tabs.move', ids, props]),
      group: async (opts) => {
        calls.push(['tabs.group', opts])
        return 60
      },
      discard: async (id) => void calls.push(['tabs.discard', id]),
      remove: async (id) => void calls.push(['tabs.remove', id]),
      update: async (id, props) => void calls.push(['tabs.update', id, props]),
    },
    tabGroups: {
      query: async (q) => {
        calls.push(['tabGroups.query', q])
        return []
      },
      update: async (id, props) => void calls.push(['tabGroups.update', id, props]),
    },
    windows: {
      create: async (props) => {
        calls.push(['windows.create', props])
        return { id: 77 }
      },
      update: async (id, props) => void calls.push(['windows.update', id, props]),
      remove: async (id) => void calls.push(['windows.remove', id]),
    },
    sessions: {
      getRecentlyClosed: async (q) => {
        calls.push(['sessions.getRecentlyClosed', q])
        return recent
      },
      restore: async (id) => {
        calls.push(['sessions.restore', id])
        return { window: { id: 88 } }
      },
    },
  }
  return { api, calls }
}

test('park sleeps and keeps tabs in their own window, closes the rest, and minimizes the window (L11)', async () => {
  const { api, calls } = parkApi([])
  const msg = {
    type: 'park',
    id: 8,
    label: 'Research',
    window_id: 2,
    tabs: [
      { tab_id: 1, mode: 'sleep' },
      { tab_id: 2, mode: 'close' },
      { tab_id: 3, mode: 'live' },
      { tab_id: 4, mode: 'sleep' },
    ],
  }
  const out = { type: 'result', id: 8, ok: true, closed: 1, slept: 2, live: 1, kept: true }
  expect(await runCommand(msg, api)).toEqual(out)
  expect(calls).toEqual([
    ['tabs.remove', 2],
    ['tabs.discard', 1],
    ['tabs.discard', 4],
    ['windows.update', 2, { state: 'minimized' }],
  ])
})

test('park closes a window whose tabs all close in one go and notes Chrome copy of it', async () => {
  const { api, calls } = parkApi([{ id: 5 }, { id: 1 }], [{ window: { sessionId: '417', tabs: [] }, lastModified: 1 }])
  const tabs = [
    { tab_id: 1, mode: 'close' },
    { tab_id: 5, mode: 'close' },
  ]
  const msg = { type: 'park', id: 9, label: 'R', window_id: 2, tabs }
  expect(await runCommand(msg, api)).toEqual({
    type: 'result',
    id: 9,
    ok: true,
    closed: 2,
    slept: 0,
    live: 0,
    kept: false,
    restore_id: '417',
  })
  expect(calls).toEqual([
    ['tabs.query', { windowId: 2 }],
    ['windows.remove', 2],
    ['sessions.getRecentlyClosed', { maxResults: 1 }],
  ])
})

test('park keeps the window when it holds a tab the backend did not list (opened since)', async () => {
  const { api, calls } = parkApi([{ id: 1 }, { id: 6 }])
  const msg = { type: 'park', id: 9, label: 'R', window_id: 2, tabs: [{ tab_id: 1, mode: 'close' }] }
  const out = { type: 'result', id: 9, ok: true, closed: 1, slept: 0, live: 0, kept: true }
  expect(await runCommand(msg, api)).toEqual(out)
  expect(calls).toEqual([
    ['tabs.query', { windowId: 2 }],
    ['tabs.remove', 1],
    ['windows.update', 2, { state: 'minimized' }],
  ])
})

test('park without a window copy from Chrome still closes the window', async () => {
  const { api } = parkApi([{ id: 1 }], [{ tab: { sessionId: '9' }, lastModified: 1 }])
  const msg = { type: 'park', id: 9, label: 'R', window_id: 2, tabs: [{ tab_id: 1, mode: 'close' }] }
  const out = { type: 'result', id: 9, ok: true, closed: 1, slept: 0, live: 0, kept: false }
  expect(await runCommand(msg, api)).toEqual(out)
})

test('park still minimizes when a tab will not unload (the active one)', async () => {
  const { api, calls } = parkApi([])
  api.tabs.discard = async () => {
    throw new Error('active')
  }
  const msg = { type: 'park', id: 9, label: 'R', window_id: 2, tabs: [{ tab_id: 1, mode: 'sleep' }] }
  expect(await runCommand(msg, api)).toMatchObject({ ok: true, slept: 1, kept: true })
  expect(calls).toEqual([['windows.update', 2, { state: 'minimized' }]])
})

test('show_window brings a sleeping window back; a gone one says so', async () => {
  const { api, calls } = parkApi([])
  const shown = await runCommand({ type: 'show_window', id: 3, window_id: 2 }, api)
  expect(shown).toEqual({ type: 'result', id: 3, ok: true })
  expect(calls).toEqual([['windows.update', 2, { state: 'normal', focused: true }]])
  api.windows.update = async () => {
    throw new Error('No window with id: 2')
  }
  expect(await runCommand({ type: 'show_window', id: 4, window_id: 2 }, api)).toMatchObject({ ok: false })
  expect(await runCommand({ type: 'show_window', id: 5, window_id: 'x' }, api)).toMatchObject({ ok: false })
})

test('restore asks Chrome for its copy of a closed window', async () => {
  const { api, calls } = parkApi([])
  expect(await runCommand({ type: 'restore', id: 6, session_id: '417' }, api)).toEqual({
    type: 'result',
    id: 6,
    ok: true,
    window_id: 88,
  })
  expect(calls).toEqual([['sessions.restore', '417']])
  api.sessions.restore = async () => {
    throw new Error('gone')
  }
  expect(await runCommand({ type: 'restore', id: 7, session_id: '417' }, api)).toMatchObject({ ok: false })
  expect(await runCommand({ type: 'restore', id: 8, session_id: 5 }, api)).toMatchObject({ ok: false })
})

test('park refuses a mode it does not know', async () => {
  const { api, calls } = parkApi([])
  const msg = { type: 'park', id: 10, label: 'R', window_id: 2, tabs: [{ tab_id: 1, mode: 'nap' }] }
  expect(await runCommand(msg, api)).toMatchObject({ ok: false })
  expect(calls).toEqual([])
})

test('runCommand hands story_frames to the story reader', async () => {
  const out = await runCommand({ type: 'story_frames', id: 3, handle: '../evil' }, {})
  expect(out).toEqual({ type: 'result', id: 3, ok: false, error: 'Bad Instagram handle' })
})

/** showApi plus tab groups: `groups` are the groups titled as asked. */
function groupApi(tabs, groups, opts) {
  const { api, calls } = showApi(tabs, opts)
  api.tabGroups = {
    query: async (q) => {
      calls.push(['tabGroups.query', q])
      return groups
    },
    update: async (id, props) => void calls.push(['tabGroups.update', id, props]),
  }
  api.tabs.group = async (props) => {
    calls.push(['tabs.group', props])
    return props.groupId ?? 77
  }
  return { api, calls }
}

const CLASSWORK = { ...GMAIL, group: 'classwork' }
const ME = 'Inbox - me@example.com - Gmail'

test('show with a group reuses the Gmail tab in that group, not a newer one outside it', async () => {
  const tabs = [
    gmailTab(1, 2, 'https://mail.google.com/mail/u/0/#inbox', ME, 90),
    gmailTab(3, 4, 'https://mail.google.com/mail/u/0/#inbox', ME, 10, { groupId: 5 }),
  ]
  const { api, calls } = groupApi(tabs, [{ id: 5, windowId: 4 }])
  expect(await runCommand(CLASSWORK, api)).toEqual({ type: 'result', id: 10, ok: true, created: false })
  expect(calls).toContainEqual(['tabGroups.query', { title: 'classwork' }])
  expect(calls).toContainEqual(['tabs.update', 3, { url: 'https://mail.google.com/mail/u/0/#all/abc', active: true }])
})

test('show with a group opens a new tab inside the group when it has no Gmail tab', async () => {
  const { api, calls } = groupApi([gmailTab(1, 2, 'https://mail.google.com/mail/u/0/#inbox', ME, 90)], [{ id: 5, windowId: 4 }])
  expect(await runCommand(CLASSWORK, api)).toEqual({ type: 'result', id: 10, ok: true, created: true })
  expect(calls.slice(2)).toEqual([
    ['tabs.create', { url: GMAIL.url, windowId: 4, active: true }],
    ['tabs.group', { groupId: 5, tabIds: [99] }],
    ['windows.update', 4, { focused: true }],
  ])
})

test('show with a group makes the group when there is none', async () => {
  const { api, calls } = groupApi([], [])
  expect(await runCommand(CLASSWORK, api)).toEqual({ type: 'result', id: 10, ok: true, created: true })
  expect(calls.slice(2)).toEqual([
    ['windows.getLastFocused', { windowTypes: ['normal'] }],
    ['tabs.create', { url: GMAIL.url, windowId: 9, active: true }],
    ['tabs.group', { tabIds: [99], createProperties: { windowId: 9 } }],
    ['tabGroups.update', 77, { title: 'classwork' }],
    ['windows.update', 9, { focused: true }],
  ])
})

test('show with a group never uses an incognito tab in it', async () => {
  const tabs = [gmailTab(3, 4, 'https://mail.google.com/mail/u/0/#inbox', ME, 10, { groupId: 5, incognito: true })]
  const { api, calls } = groupApi(tabs, [{ id: 5, windowId: 4 }])
  expect(await runCommand(CLASSWORK, api)).toEqual({ type: 'result', id: 10, ok: true, created: true })
  expect(calls).not.toContainEqual(['tabs.update', 3, expect.anything()])
})

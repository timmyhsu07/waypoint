import { expect, test } from 'vitest'
import type { View } from '../nav'
import type { PageId } from '../pages'
import type { ShellMessage } from '../shell'
import type { ThemeId } from '../themes'
import { commandsProvider } from './commands'

function make(connected = true, openApp?: () => void) {
  const google = { connected, syncs: 0, connects: 0, calendars: 0 }
  const sent: ShellMessage[] = []
  const opened: View[] = []
  const themes: ThemeId[] = []
  const pages: PageId[] = []
  const styles: string[] = []
  const p = commandsProvider({
    post: (m) => sent.push(m),
    open: (v) => opened.push(v),
    pickTheme: (id) => themes.push(id),
    pickStyle: (id) => styles.push(id),
    goPage: (id) => pages.push(id),
    sync: () => google.syncs++,
    connectGoogle: () => google.connects++,
    googleConnected: async () => google.connected,
    googleCalendar: async () => void google.calendars++,
    openApp,
  })
  return { p, sent, opened, themes, styles, pages, google }
}

test('commands say box and use the COMMAND code', () => {
  const { p } = make()
  expect(p.search('', null).map((i) => [i.code, i.title])).toEqual([
    ['COMMAND', 'New box'],
    ['COMMAND', 'Sweep all Spaces'],
  ])
})

test('theme commands appear only when typing', () => {
  const { p } = make()
  expect(p.search('', null).map((i) => i.title)).toEqual(['New box', 'Sweep all Spaces'])
  expect(p.search('ice', null).map((i) => i.title)).toContain('Theme: Ice')
  expect(p.search('theme', null).map((i) => i.title)).toEqual(['Theme: Mono', 'Theme: Ice', 'Theme: Arasaka', 'Theme: Orbital'])
  expect(p.search('theme', { node: 1 })).toEqual([])
})

test('a theme command asks the page to apply it', async () => {
  const { p, themes } = make()
  const [ice] = p.search('theme ice', null)
  const [apply] = p.actions(ice)
  expect([apply.id, apply.label, apply.key]).toEqual(['theme', 'Apply', '↵'])
  await apply.run()
  expect(themes).toEqual(['ice'])
})

test('Inbox and Calendar go to their page, when typed', async () => {
  const { p, pages } = make()
  expect(p.search('', null).map((i) => i.title)).not.toContain('Inbox')
  const [inbox] = p.search('inbox', null)
  expect([inbox.code, inbox.title]).toEqual(['COMMAND', 'Inbox'])
  const [open] = p.actions(inbox)
  expect([open.id, open.label, open.key]).toEqual(['page', 'Open', '↵'])
  await open.run()
  const [cal] = p.search('calendar', null)
  await p.actions(cal)[0].run()
  expect(pages).toEqual(['inbox', 'calendar'])
  expect(p.search('inbox', { node: 1 })).toEqual([])
})

test('Sync mail and calendar, when typed', async () => {
  const { p, google } = make()
  expect(p.search('', null).map((i) => i.title)).not.toContain('Sync mail and calendar')
  const [sync] = p.search('sync mail', null)
  expect([sync.code, sync.title]).toEqual(['COMMAND', 'Sync mail and calendar'])
  const [run] = p.actions(sync)
  expect([run.id, run.label, run.key]).toEqual(['sync', 'Run', '↵'])
  await run.run()
  expect(google.syncs).toBe(1)
})

test('Connect Google shows only while Google is not connected', async () => {
  const signedIn = make(true).p
  await signedIn.refresh()
  expect(signedIn.search('connect google', null).map((i) => i.title)).not.toContain('Connect Google')
  const { p, google } = make(false)
  await p.refresh()
  const [connect] = p.search('connect google', null)
  expect(connect.title).toBe('Connect Google')
  const [run] = p.actions(connect)
  expect([run.id, run.label, run.key]).toEqual(['connect', 'Run', '↵'])
  await run.run()
  expect(google.connects).toBe(1)
})

test('Google Calendar shows the Calendar tab, when typed', async () => {
  const { p, google } = make()
  expect(p.search('', null).map((i) => i.title)).not.toContain('Google Calendar')
  const [cal] = p.search('google calendar', null)
  expect([cal.code, cal.title]).toEqual(['COMMAND', 'Google Calendar'])
  const [run] = p.actions(cal)
  expect([run.id, run.label, run.key]).toEqual(['run', 'Open', '↵'])
  await run.run()
  expect(google.calendars).toBe(1)
  // Calendar (the page) is still there.
  expect(p.search('calendar', null).map((i) => i.title)).toContain('Calendar')
})

test('Today goes to its page, when typed', async () => {
  const { p, pages } = make()
  expect(p.search('', null).map((i) => i.title)).not.toContain('Today')
  const [today] = p.search('today', null)
  expect([today.code, today.title]).toEqual(['COMMAND', 'Today'])
  await p.actions(today)[0].run()
  expect(pages).toEqual(['today'])
})

test('Map goes to its page', async () => {
  const { p, pages } = make()
  const [map] = p.search('map', null)
  expect([map.code, map.title]).toEqual(['COMMAND', 'Map'])
  await p.actions(map)[0].run()
  expect(pages).toEqual(['map'])
})

test('Models goes to its page', async () => {
  const { p, pages } = make()
  const [models] = p.search('models', null)
  expect([models.code, models.title]).toEqual(['COMMAND', 'Models'])
  await p.actions(models)[0].run()
  expect(pages).toEqual(['models'])
})

test('M11: the popup lists Open Waypoint first at the root, and Enter opens the app', () => {
  let opened = 0
  const { p } = make(true, () => opened++)
  expect(p.search('', null).map((i) => i.title)).toEqual(['Open Waypoint', 'New box', 'Sweep all Spaces'])
  expect(p.search('waypoint', null).map((i) => i.title)).toContain('Open Waypoint')
  expect(p.search('', { node: 1 })).toEqual([])
  const row = p.search('', null)[0]
  const [enter] = p.actions(row)
  expect([enter.label, enter.key]).toEqual(['Open', '↵'])
  enter.run()
  expect(opened).toBe(1)
})

test('M11: inside Waypoint.app (no openApp) there is no Open Waypoint row', () => {
  const { p } = make()
  expect(p.search('waypoint', null).map((i) => i.title)).not.toContain('Open Waypoint')
})

test('the six styles are rows, and running one picks it', () => {
  const { p, styles } = make()
  const rows = p.search('style', null)
  expect(rows.map((i) => i.title)).toEqual([
    'Style: Code terminal',
    'Style: Wireframe terminal',
    'Style: Cyber + Mono',
    'Style: Cyber + code',
    'Style: Mono',
    'Style: Contour',
  ])
  expect(p.search('', null).map((i) => i.title)).not.toContain('Style: Contour')
  p.actions?.(rows[5])[0].run()
  expect(styles).toEqual(['contour'])
})

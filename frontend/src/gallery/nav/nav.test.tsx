// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { SCREENS } from '../demo'
import type { ControlModel } from '../control/model'
import { AUTO_DATE_KEY, readAutoDate } from '../../notes/newpage'
import { useDemo, type Demo } from '../useDemo'
import { GROUPS, nextIn, type Nav } from './model'
import { connectPrefs, resetPrefs } from '../../prefs'
import { counter, Frames } from '../control/Frames'
import { Groups } from './Nav'
import { plainModel, SettingsPage } from './SettingsPage'
import { SyncPage } from './SyncPage'

const nav = (over: Partial<Nav> = {}) => ({ over: null, settings: false, sync: false, screen: 'today', go: vi.fn(), counts: { inbox: 5, prep: 0 }, openSettings: vi.fn(), openSync: vi.fn(), openLook: vi.fn(), ...over }) as unknown as Nav
const model = (over: Partial<ControlModel> = {}): ControlModel => ({
  style: 'exchange', theme: 'amber', pick: vi.fn(), panels: [], allPanels: vi.fn(), screen: [], choices: [], moved: false, putBack: vi.fn(), isDefault: true, reset: vi.fn(), ...over,
})
async function draw(el: Parameters<ReturnType<typeof createRoot>['render']>[0]) {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.body.appendChild(document.createElement('div'))
  await act(async () => createRoot(host).render(el))
  const named = (t: string, within: Element = host) => [...within.querySelectorAll('button')].find((b) => b.textContent?.trim() === t)
  const row = (name: string) => [...host.querySelectorAll('.cx-row')].find((r) => r.querySelector('.cx-name')?.textContent === name)!
  return { host, named, row, click: (b?: Element | null) => act(async () => (b as HTMLElement).click()) }
}
async function type(field: HTMLInputElement, text: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
/** Settings on the sample day, with some of the app's calls watched. */
async function settings(over: Partial<Demo> | ((d: Demo) => Partial<Demo>) = {}, m = model(), n = nav()) {
  const Page = () => {
    const d = useDemo('today')
    return createElement(SettingsPage, { m, skin: 'grid', d: { ...d, ...(typeof over === 'function' ? over(d) : over) } as Demo, nav: n })
  }
  return draw(createElement(Page))
}
afterEach(() => {
  document.body.replaceChildren()
  window.localStorage.clear()
})

it('keeps every page: seven in groups, Models inside Settings', () => {
  expect([...GROUPS.flatMap((g) => g.pages.map((p) => p.id)), 'models'].sort()).toEqual(SCREENS.map((s) => s.id).sort())
})

it("a group's key goes to it, and again to its other page", () => {
  expect(nextIn(2, 'today')).toBe('workspaces')
  expect(nextIn(2, 'workspaces')).toBe('notes')
  expect(nextIn(2, 'notes')).toBe('workspaces')
  expect(nextIn(4, 'prep')).toBe('prep')
  expect(nextIn(9, 'prep')).toBeNull()
})

it('shows what waits, and no zero', async () => {
  const n = nav()
  const { host, click } = await draw(createElement(Groups, { nav: n, skin: 'grid' }))
  expect([...host.querySelectorAll('.nv-n')].map((x) => x.parentElement?.textContent)).toEqual(['Inbox5'])
  await click([...host.querySelectorAll('.nv-item')].find((b) => b.textContent === 'Calendar'))
  expect(n.go).toHaveBeenCalledWith('calendar')
})

it('finds a setting by its name, hint or section, and says when there is none', async () => {
  const { host } = await settings()
  const field = host.querySelector<HTMLInputElement>('[aria-label="Find a setting"]')!
  await type(field, 'obsidian')
  expect([...host.querySelectorAll('.nv-list .cx-name')].map((x) => x.textContent)).toEqual(['Obsidian notes', 'Mark done in Obsidian'])
  await type(field, 'nothing like it')
  expect(host.querySelector('.nv-list')!.textContent).toContain('No setting matches')
})

it('takes the key hidden, hands it over once and keeps no copy', async () => {
  const saveKey = vi.fn()
  const { host, named, click, row } = await settings((d) => ({ live: true, saveKey, view: { ...d.view, accounts: d.view.accounts.map((a) => ({ ...a, connected: false })) } }))
  await click(named('Paste key', row('Anthropic API key')))
  const field = host.querySelector<HTMLInputElement>('input[type=password]')!
  field.value = ' synthetic-value '
  await click(named('Save', row('Anthropic API key')))
  expect(saveKey).toHaveBeenCalledExactlyOnceWith('synthetic-value')
  expect(host.querySelector('input[type=password]')).toBeNull()
  expect(host.innerHTML).not.toContain('synthetic-value')
})

it('asks before it removes the key or lets a sync write to notes', async () => {
  const removeKey = vi.fn()
  const setWriteBack = vi.fn()
  const { named, click, row } = await settings((d) => ({ removeKey, setWriteBack, view: { ...d.view, accounts: d.view.accounts.map((a) => ({ ...a, connected: true })) } }))
  await click(named('Remove', row('Anthropic API key')))
  expect(removeKey).not.toHaveBeenCalled()
  await click(named('Remove it', row('Anthropic API key')))
  expect(removeKey).toHaveBeenCalledOnce()
  await click(named('Turn on', row('Mark done in Obsidian')))
  await click(named('Cancel', row('Mark done in Obsidian')))
  expect(setWriteBack).not.toHaveBeenCalled()
})

const SNAP = { sheet: null, vault: { vault: '~/Notes', folder: 'Prep' } }
const more = (over: object = {}) => ({ more: { subscribe: () => () => {}, get: () => SNAP, readSheet: vi.fn(), readVault: vi.fn(), connectGoogle: vi.fn(), disconnectGoogle: vi.fn(), ...over } }) as unknown as Demo['hub']
const googleIs = (d: Demo, ok: boolean, detail: string) => ({ ...d.view, status: [{ name: 'Google sync', ok, detail }] })

it('disconnects Google only after a second click, and only when it is connected', async () => {
  const disconnectGoogle = vi.fn()
  const connected = await settings((d) => ({ live: true, hub: more({ disconnectGoogle }), view: googleIs(d, true, 'Connected') }))
  const google = () => connected.row('Google')
  expect(connected.named('Sign in again', google())).toBeUndefined()
  expect(connected.named('Connect', google())).toBeUndefined()
  await connected.click(connected.named('Disconnect', google()))
  expect(google().textContent).toContain('Mail and calendar stop syncing. Disconnect?')
  await connected.click(connected.named('Cancel', google()))
  expect(disconnectGoogle).not.toHaveBeenCalled()
  await connected.click(connected.named('Disconnect', google()))
  await connected.click(connected.named('Disconnect it', google()))
  expect(disconnectGoogle).toHaveBeenCalledOnce()

  const out = await settings((d) => ({ live: true, hub: more(), view: googleIs(d, false, 'Not connected') }))
  expect(out.row('Google').textContent).toContain('Not connected')
  expect(out.named('Disconnect', out.row('Google'))).toBeUndefined()
  expect(out.named('Connect', out.row('Google'))).toBeDefined()
})

it('keeps Disconnect when Google is connected but the last sync failed', async () => {
  const { named, row } = await settings((d) => ({ live: true, hub: more(), view: googleIs(d, false, 'Connected') }))
  expect(row('Google').textContent).toContain('The last sync failed')
  expect(named('Disconnect', row('Google'))).toBeDefined()
})

it('shows where the Obsidian notes are, and keeps the field open with the server’s words when it refuses', async () => {
  const setVault = vi.fn(async (): Promise<string | null> => 'Not an Obsidian vault at the set path')
  const { host, named, click, row } = await settings({ live: true, hub: more({ setVault }) })
  const line = () => row('Obsidian notes')
  expect(line().textContent).toContain('~/Notes › Prep')
  await click(named('Change', line()))
  const field = (label: string) => host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!
  expect([field('Obsidian vault').value, field('Folder with the problem notes').value]).toEqual(['~/Notes', 'Prep'])
  field('Obsidian vault').value = '/nope'
  await click(named('Save', line()))
  expect(setVault).toHaveBeenCalledExactlyOnceWith('/nope', 'Prep')
  expect(line().querySelector('[role=alert]')!.textContent).toBe('Not an Obsidian vault at the set path')
  expect(field('Obsidian vault').value).toBe('/nope')
  setVault.mockResolvedValue(null)
  await click(named('Save', line()))
  expect(field('Obsidian vault')).toBeNull()
  expect(line().querySelector('[role=alert]')).toBeNull()
})

it('resets the look alone, and puts moved boxes back only when one moved', async () => {
  const removeKey = vi.fn()
  const m = model({ isDefault: false, moved: true })
  const { named, click } = await settings({ removeKey }, m)
  await click(named('Put back'))
  await click(named('Reset the look'))
  expect(m.putBack).toHaveBeenCalledOnce()
  expect(m.reset).toHaveBeenCalledOnce()
  expect(removeKey).not.toHaveBeenCalled()
  expect((await settings()).named('In place')!.disabled).toBe(true)
})

it('sorts Notes the way Notes itself reads it', async () => {
  const { click, row } = await settings()
  await click(row('Folders by date'))
  expect(window.localStorage.getItem('waypoint.notes.tree')).toBe('workspaces')
})

it('sets whether new pages start with the date, the one setting every Notes page reads', async () => {
  const { click, row } = await settings()
  expect(readAutoDate()).toBe(true)
  await click(row('Date new pages'))
  expect(readAutoDate()).toBe(false)
  expect(window.localStorage.getItem(AUTO_DATE_KEY)).toBe('0')
  await click(row('Date new pages'))
  expect(readAutoDate()).toBe(true)
})

it('names a model in plain words', () => {
  expect(['claude:haiku', 'anthropic:claude-haiku-5-5', 'chatgpt:default', 'Haiku 5.5'].map(plainModel)).toEqual(['Haiku (Claude Pro)', 'Haiku 5.5 (API)', 'ChatGPT', 'Haiku 5.5'])
})

it('gives every color of every design its own Settings colors, all readable', async () => {
  const { TONES } = await import('./tones')
  const { PICKS } = await import('../../styles/styles')
  const { colorsOf } = await import('../control/model')
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)
  for (const s of PICKS)
    for (const t of s.themes) {
      const tone = TONES[t.id]
      expect(tone, `${s.id} ${t.id}`).toBeTruthy()
      expect(new Set([tone.head, tone.on, tone.value]).size).toBe(3)
      for (const c of [tone.head, tone.on, tone.value]) expect(ratio(c, colorsOf(s.id, t.id)[0]), `${s.id} ${t.id} ${c}`).toBeGreaterThanOrEqual(4.5)
    }
})

/** The Sync page on the sample day, with what it calls watched. */
async function syncing(over: (d: Demo) => Partial<Demo> = () => ({}), n = nav(), skin: 'grid' | 'code' = 'grid') {
  const Page = () => {
    const d = useDemo('today')
    return createElement(SyncPage, { skin, theme: 'amber', d: { ...d, ...over(d) } as Demo, nav: n })
  }
  const got = await draw(createElement(Page))
  const src = (name: string) => [...got.host.querySelectorAll('tbody tr')].find((r) => r.querySelector('th')?.firstChild?.textContent === name)!
  return { ...got, src }
}

it('Sync has a row for each source: last, next, what it uses and one button; only the story uses a model', async () => {
  const { host, src } = await syncing()
  expect([...host.querySelectorAll('tbody tr')].map((r) => r.querySelectorAll('button').length)).toEqual([1, 1, 1, 1, 1, 1])
  expect(src('Gmail').textContent).toContain('5:18 PM, 3 threads changed')
  expect([...host.querySelectorAll('tbody tr')].filter((r) => r.textContent!.includes('One model call'))).toEqual([src('Internship story')])
})

it('Sync everything leaves out what calls a model and what flips through the Spaces', async () => {
  const syncOne = vi.fn()
  const seen: string[] = []
  const { named, click, src } = await syncing((d) => ({ syncOne, syncAll: () => (seen.push('all'), d.syncAll()) }))
  await click(named('Sync everything'))
  expect(seen).toEqual(['all'])
  expect(syncOne).not.toHaveBeenCalled()
  expect(src('Prep notes').textContent).toContain('5:20 PM, no change')
  expect(src('Internship story').textContent).toContain('3:40 PM')
  await click(named('Check', src('Internship story')))
  expect(syncOne).toHaveBeenCalledExactlyOnceWith('story')
})

it('sets the daily sync and says when it comes next', async () => {
  const { host, src, click } = await syncing()
  expect(src('Prep notes').textContent).toContain('January 1, 12:00 AM')
  const at = host.querySelector('select')!
  await act(async () => {
    at.value = '06:00'
    at.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect(src('Prep notes').textContent).toContain('January 1, 6:00 AM')
  await click(host.querySelector('[role="switch"]'))
  expect(src('Prep notes').textContent).toContain('Only when you press Sync')
  expect(src('Gmail').textContent).toContain('Every 3 minutes until January 1')
})

it('a busy row waits, a failed one says why, and what is not connected leads to Settings', async () => {
  const n = nav()
  const { src, named, click } = await syncing((d) => {
    const sync = { ...d.view.sync, connected: false, sheet: 'none' as const, rows: d.view.sync.rows.map((r) => (r.id === 'story' ? { ...r, busy: true } : r.id === 'prep' ? { ...r, ok: false, said: 'No vault at the set path' } : r)) }
    return { view: { ...d.view, sync } }
  }, n, 'code')
  expect(src('Internship story').querySelector('button')!.disabled).toBe(true)
  expect(src('Internship story').textContent).toContain('Checking')
  expect(src('Prep notes').textContent).toContain('Failed, 8:00 AM, No vault at the set path')
  await click(named('Connect', src('Gmail')))
  await click(named('Link', src('Internships sheet')))
  expect(n.openSettings).toHaveBeenCalledTimes(2)
  await click(named('▾ tokens:') ?? named('▾ Tokens:'))
  expect(named('10K')).toBeUndefined()
})

it('Calendar in Settings lists what was removed, and puts one back', async () => {
  const putBackEvent = vi.fn()
  const none = await settings()
  expect(none.row('Removed events').textContent).toContain('None.')
  const removed = [{ id: '4', title: 'Yoga', when: 'Mon Jan 4', every: true }, { id: '5', title: 'Yoga', when: 'Tue Jan 5', every: false }]
  const p = await settings((d) => ({ putBackEvent, state: { ...d.state, data: { ...d.state.data, removed } } }))
  expect(p.row('Removed events').textContent).toContain('2 hidden in Waypoint')
  const rows = [...p.host.querySelectorAll('#set-calendar .cx-row')].slice(1)
  expect(rows.map((r) => r.querySelector('.cx-hint')?.textContent)).toEqual(['Every one of a repeating event', 'Only the one on Tue Jan 5'])
  await p.click(rows[1].querySelector('button'))
  expect(putBackEvent).toHaveBeenCalledWith('5')
})

it('Dev settings turn the frame counter on, and it is saved', async () => {
  const save = vi.fn()
  connectPrefs(save)
  const p = await settings()
  const f = await draw(createElement(Frames, { skin: 'grid' }))
  expect(f.host.textContent).toBe('')
  await p.click(p.row('Frame counter'))
  expect(save).toHaveBeenCalledWith('dev_frames', true)
  expect(f.host.textContent).toBe('Counting frames')
  await p.click(p.row('Frame counter'))
  expect(f.host.textContent).toBe('')
  resetPrefs()
})

it('the frame counter says how many a second, and the longest wait', () => {
  const count = counter()
  const times = [0, ...Array.from({ length: 50 }, (_, i) => (i + 1) * 16), 900, 1000]
  expect(times.map(count).filter(Boolean)).toEqual([{ fps: 52, worst: 100 }])
})

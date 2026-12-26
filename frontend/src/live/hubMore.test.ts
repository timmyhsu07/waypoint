import { describe, expect, it, vi } from 'vitest'
import type { MailThreadFull } from '../api'
import type { ShellMessage } from '../shell'
import { createHubMore, type MoreApi } from './hubMore'

const MARK = 'MARKER'
const thread = (id: string): MailThreadFull => ({
  thread_id: id, subject: MARK,
  messages: [{ id: `${id}-1`, from_name: MARK, from_addr: MARK, to: [], date_ms: 1, unread: false, text: MARK, html: null, attachments: [] }],
})
const SHEET = { linked: true, gid: 1, connected: true, allowed: true }

function harness(over: Partial<MoreApi> = {}) {
  const said: string[] = []
  const sent: ShellMessage[] = []
  const opened: string[] = []
  const reload = vi.fn(async () => {})
  const api: MoreApi = {
    getThread: async (id) => thread(id), getPrepNote: async () => ({ title: MARK, number: 1, category: null, done: false, body: MARK }),
    getNoteHistory: async () => ({ ok: true, count: 1, last_ms: 5, recent: [5] }), getSheet: async () => SHEET, linkSheet: async () => SHEET,
    connectGoogle: async () => {}, disconnectGoogle: async () => {}, markPrepDone: async () => ({}),
    getSettings: async () => ({}), putPrepVault: async (vault, folder) => ({ vault, folder }), ...over,
  }
  const more = createHubMore({ api, shell: { post: (m) => sent.push(m) }, openUrl: (u) => opened.push(u), say: (v, w) => said.push(`${v} ${w}`), reload })
  return { more, said, sent, opened, reload }
}
const boom = async (): Promise<never> => {
  throw new Error(MARK)
}

describe('hubMore', () => {
  it('reads a thread, and keeps it on screen when a later read fails', async () => {
    let ok = true
    const h = harness({ getThread: async (id) => (ok ? thread(id) : boom()) })
    const first = h.more.openThread('a')
    expect(h.more.get().threads.a.state).toBe('loading')
    await first
    expect(h.more.get().threads.a).toMatchObject({ state: 'ready', messages: [{ id: 'a-1' }] })
    ok = false
    await h.more.openThread('a')
    expect(h.more.get().threads.a.state).toBe('ready')
    await h.more.openThread('b')
    expect(h.more.get().threads.b.state).toBe('failed')
  })
  it('drops a slow earlier answer and keeps at most 20 threads', async () => {
    const answers: ((t: MailThreadFull) => void)[] = []
    const h = harness({ getThread: () => new Promise((r) => answers.push(r)) })
    const one = h.more.openThread('a')
    const two = h.more.openThread('a')
    answers[1]({ ...thread('a'), messages: [] })
    answers[0](thread('a'))
    await Promise.all([one, two])
    expect(h.more.get().threads.a.messages).toEqual([])
    const many = harness()
    for (let i = 0; i < 25; i++) await many.more.openThread(`t${i}`)
    expect(Object.keys(many.more.get().threads)).toHaveLength(20)
    expect(many.more.get().threads.t24.state).toBe('ready')
  })
  it('links the Sheet, and says so when it could not', async () => {
    const h = harness()
    expect(await h.more.linkSheet(' https://x ')).toBe(true)
    expect(h.more.get().sheet).toEqual(SHEET)
    const bad = harness({ linkSheet: boom })
    expect(await bad.more.linkSheet('x')).toBe(false)
    expect(bad.said).toEqual(["Couldn't save the Sheet link"])
  })
  it('opens only http(s) pages, and the problem on LeetCode', () => {
    const h = harness()
    h.more.openLink('javascript:alert(1)')
    h.more.openLink(undefined)
    h.more.openLink('https://example.org/')
    h.more.openProblem('two-sum')
    expect(h.opened).toEqual(['https://example.org/', 'https://leetcode.com/problems/two-sum/'])
  })
  it('asks the shell to sweep, signs in, marks done and reloads what changed', async () => {
    const h = harness()
    h.more.sweep()
    expect(h.sent).toEqual([{ type: 'sweep' }])
    await h.more.connectGoogle()
    await h.more.markDone('two-sum')
    expect(h.reload.mock.calls).toEqual([[['status']], [['prep']]])
  })
  it('disconnects Google once and reads the status again, also when it could not', async () => {
    const disconnectGoogle = vi.fn(async () => {})
    const h = harness({ disconnectGoogle })
    await h.more.disconnectGoogle()
    expect(disconnectGoogle).toHaveBeenCalledOnce()
    expect(h.said).toEqual(['Disconnected Google'])
    const bad = harness({ disconnectGoogle: boom })
    await bad.more.disconnectGoogle()
    expect(bad.said).toEqual(["Couldn't disconnect Google"])
    for (const x of [h, bad]) expect(x.reload).toHaveBeenCalledExactlyOnceWith(['status'])
  })
  it('reads where the Obsidian notes are, with the defaults until one is set', async () => {
    const h = harness()
    await h.more.readVault()
    expect(h.more.get().vault).toEqual({ vault: '~/Documents/Obsidian Vault', folder: '30 Prep/NeetCode 150' })
    const set = harness({ getSettings: async () => ({ obsidian_vault: '~/Notes', obsidian_folder: 'Prep' }) })
    await set.more.readVault()
    expect(set.more.get().vault).toEqual({ vault: '~/Notes', folder: 'Prep' })
  })
  it('moves the Obsidian notes, or changes nothing and hands back the server’s words', async () => {
    const putPrepVault = vi.fn(async (vault: string, folder: string) => ({ vault, folder }))
    const h = harness({ putPrepVault })
    expect(await h.more.setVault('~/Notes', 'Prep')).toBeNull()
    expect(putPrepVault).toHaveBeenCalledExactlyOnceWith('~/Notes', 'Prep')
    expect(h.more.get().vault).toEqual({ vault: '~/Notes', folder: 'Prep' })
    expect(h.reload).toHaveBeenCalledExactlyOnceWith(['prep'])
    const bad = harness({ putPrepVault: async () => Promise.reject(new Error('Not an Obsidian vault at the set path')) })
    await bad.more.readVault()
    const before = bad.more.get().vault
    expect(await bad.more.setVault('/nope', 'Prep')).toBe('Not an Obsidian vault at the set path')
    expect(bad.more.get().vault).toEqual(before)
    expect(bad.reload).not.toHaveBeenCalled()
  })
  it('says verbs only', async () => {
    for (const over of [{}, { getThread: boom, getPrepNote: boom, getNoteHistory: boom, getSheet: boom, linkSheet: boom, connectGoogle: boom, disconnectGoogle: boom, markPrepDone: boom, getSettings: boom, putPrepVault: boom }]) {
      const h = harness(over)
      await h.more.openThread(MARK)
      await h.more.openProblemNote(MARK)
      await h.more.readCommit(MARK)
      await h.more.readSheet()
      await h.more.linkSheet(MARK)
      await h.more.connectGoogle()
      await h.more.disconnectGoogle()
      await h.more.markDone(MARK)
      await h.more.readVault()
      await h.more.setVault(MARK, MARK)
      h.more.openLink(`https://${MARK}`)
      h.more.openProblem(MARK)
      expect(h.said.join('\n')).not.toContain(MARK)
    }
  })
})

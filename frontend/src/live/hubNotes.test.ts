import { describe, expect, it, vi } from 'vitest'
import { NoteChanged } from '../api'
import type { LinkRow } from '../api'
import { createNotesStore } from './hubNotes'
import type { NotesApi } from './hubNotes'

const RAW =
  '---\r\ntags: [a]\r\n---\r\n# Plan\r\n<!-- keep -->\r\n| a | b |\r\n|---|---|\r\n| 1 | 2 |\r\n\r\n```py\r\nx = 1   \r\n```\r\n- one\r\n  - two\r\n    - three'
/** What a textarea hands back. */
const lf = (t: string) => t.replace(/\r\n/g, '\n')

function harness(files: Record<string, string> = { 'a.md': RAW }) {
  const disk = new Map(Object.entries(files))
  const versions = new Map<string, number>(Object.keys(files).map((p) => [p, 1]))
  const v = (p: string) => `v${versions.get(p) ?? 0}`
  const write = (p: string, text: string) => {
    disk.set(p, text)
    versions.set(p, (versions.get(p) ?? 0) + 1)
  }
  let links: LinkRow[] = [
    { id: 7, node_id: 1, title: 'Docs', url: 'https://d.example', created_ms: 0 },
    { id: 8, node_id: 1, title: 'Repo', url: 'https://r.example', created_ms: 0 },
  ]
  const api = {
    getNote: vi.fn(async (path: string) => {
      const text = disk.get(path)
      if (text === undefined) throw new Error('not found')
      return { path, text, version: v(path), backlinks: ['b.md'] }
    }),
    saveNote: vi.fn(async (path: string, text: string, base: string) => {
      if (disk.has(path) && base !== v(path)) throw new NoteChanged(v(path))
      write(path, text)
      return { version: v(path) }
    }),
    createNote: vi.fn(async (path: string, text = '') => {
      if (disk.has(path)) throw new Error('exists')
      write(path, text)
      return { path, version: v(path) }
    }),
    deleteNote: vi.fn(async (path: string) => void disk.delete(path)),
    ensureWeek: vi.fn(async () => ({ path: 'week/w.md', created: true })),
    getLinks: vi.fn(async () => links),
    addLink: vi.fn(async (node_id: number, title: string, url: string) => ({ id: 9, node_id, title, url, created_ms: 0 })),
    editLink: vi.fn(async (id: number, title: string, url: string) => ({ id, node_id: 1, title, url, created_ms: 0 })),
    deleteLink: vi.fn(async (id: number) => void (links = links.filter((l) => l.id !== id))),
  } satisfies NotesApi
  const said: string[] = []
  const reload = vi.fn(async () => {})
  const store = createNotesStore({ api, say: (verb, what = '') => said.push(`${verb} ${what}`), now: () => 0, reload })
  const index = (paths: string[]) => ({
    pages: paths.map((path) => ({ path, bytes: 1, mtime_ms: 0 })),
    week: '',
    git: { ok: true, last_commit_ms: null },
  })
  store.setIndex(index(Object.keys(files)), [])
  const page = (p = 'a.md') => store.get().pages.find((x) => x.path === p)
  const rev = (p = 'a.md') => page(p)?.rev ?? 0
  const save = (text: string, p = 'a.md') => store.save(p, text, rev(p))
  /** Holds the next save until released. */
  const hold = () => {
    let release = () => {}
    const gate = new Promise<void>((r) => (release = r))
    const real = api.saveNote.getMockImplementation() as NotesApi['saveNote']
    api.saveNote.mockImplementationOnce(async (...a) => {
      await gate
      return real(...a)
    })
    return release
  }
  /** Opens a.md, saves each text in turn, and returns what the file then holds. */
  const edit = async (...texts: string[]) => {
    await store.open('a.md')
    for (const t of texts) {
      save(t)
      await store.flush()
    }
    return disk.get('a.md')
  }
  return { api, disk, write, store, said, reload, page, rev, save, index, hold, edit }
}

it('asks for the to dos again only when a line that can hold a due date changed', async () => {
  const h = harness({ 'a.md': 'text\nA -> b -> May 1\n' })
  await h.store.open('a.md')
  h.save('more text\nA -> b -> May 1\n')
  await h.store.flush()
  expect(h.reload).not.toHaveBeenCalled()
  h.save('more text\nA -> b -> May 2\n')
  await h.store.flush()
  expect(h.reload.mock.calls).toEqual([[['todos']]])
  await h.store.remove('a.md')
  expect(h.reload).toHaveBeenLastCalledWith(['notes', 'todos'])
})

describe('the blank page', () => {
  it('is there before its file is, and the first save makes the file', async () => {
    const h = harness()
    await h.store.open('notes.md')
    expect(h.page('notes.md')).toMatchObject({ md: '', loaded: true, state: 'saved' })
    expect(h.api.getNote).not.toHaveBeenCalled()
    h.save('Lab -> plot -> May 1', 'notes.md')
    await h.store.flush()
    expect(h.api.saveNote.mock.calls).toEqual([['notes.md', 'Lab -> plot -> May 1', '']])
    expect(h.disk.get('notes.md')).toBe('Lab -> plot -> May 1')
    expect(h.page('notes.md')?.state).toBe('saved')
  })
  it('never writes over a file that came in the meantime', async () => {
    const h = harness()
    await h.store.open('notes.md')
    h.write('notes.md', 'theirs')
    h.save('mine', 'notes.md')
    await h.store.flush()
    expect(h.disk.get('notes.md')).toBe('theirs')
    expect(h.page('notes.md')).toMatchObject({ state: 'conflict', md: 'mine' })
  })
  it('loads its file when it has one', async () => {
    const h = harness({ 'notes.md': 'kept' })
    await h.store.open('notes.md')
    expect(h.page('notes.md')).toMatchObject({ md: 'kept', loaded: true })
  })
})

describe('raw text', () => {
  it('comes back byte-identical after an edit and an undo', async () => {
    const h = harness()
    expect(await h.edit(lf(RAW).replace('one', 'uno'))).toBe(RAW.replace('one', 'uno'))
    expect(await h.edit(lf(RAW))).toBe(RAW)
    expect(h.page()).toMatchObject({ state: 'saved', rev: 1 })
  })

  it('does not save text that differs only in line endings', async () => {
    const h = harness()
    expect(await h.edit(lf(RAW), RAW)).toBe(RAW)
    expect(h.api.saveNote).not.toHaveBeenCalled()
  })

  it('keeps mixed endings where the text is unchanged', async () => {
    const mixed = 'a\r\nb one\nc\r\nd\ne\n'
    const h = harness({ 'a.md': mixed })
    expect(await h.edit(lf(mixed))).toBe(mixed)
    expect(await h.edit(lf(mixed).replace('one', 'uno'))).toBe(mixed.replace('one', 'uno'))
    expect(await h.edit(lf(mixed))).toBe(mixed)
  })

  it('gives added lines the ending before them', async () => {
    const h = harness({ 'a.md': 'a\r\nb\nc' })
    expect(await h.edit('a\nb\nnew\nc\nend')).toBe('a\r\nb\nnew\nc\nend')
    const top = harness({ 'a.md': 'a\r\nb' })
    expect(await top.edit('new\na\nb\n')).toBe('new\r\na\r\nb\r\n')
  })

  it('opening alone never saves, and rereads a clean page', async () => {
    const h = harness()
    const before = h.store.get()
    expect(h.store.get()).toBe(before)
    expect(h.rev()).toBe(0)
    await h.store.open('a.md')
    await h.store.open('a.md')
    expect(h.rev()).toBe(1)
    h.write('a.md', 'outside')
    await h.store.open('a.md')
    await h.store.flush()
    expect(h.page()).toMatchObject({ md: 'outside', rev: 2 })
    expect(h.api.saveNote).not.toHaveBeenCalled()
  })

  it('a slow earlier read never replaces newer text', async () => {
    const h = harness()
    let release = () => {}
    h.api.getNote.mockImplementationOnce(async (path) => {
      await new Promise<void>((r) => (release = r))
      return { path, text: 'old', version: 'v0', backlinks: [] }
    })
    const slow = h.store.open('a.md')
    await h.store.open('a.md')
    release()
    await slow
    expect(h.page()?.md).toBe(RAW)
  })
})

describe('saving', () => {
  it('sends the first and the last of fast saves, each on the last version', async () => {
    const h = harness()
    await h.store.open('a.md')
    const release = h.hold()
    h.save('one')
    h.save('two')
    h.save('three')
    release()
    await h.store.flush()
    expect(h.api.saveNote.mock.calls.map((c) => [c[1], c[2]])).toEqual([['one', 'v1'], ['three', 'v2']])
    expect(h.page()?.state).toBe('saved')
  })

  const conflicted = async () => {
    const h = harness()
    await h.store.open('a.md')
    h.write('a.md', 'theirs')
    h.save('mine')
    await h.store.flush()
    h.save('mine 2')
    await h.store.flush()
    await h.store.open('a.md')
    expect(h.page()).toMatchObject({ state: 'conflict', md: 'mine 2' })
    expect(h.api.saveNote).toHaveBeenCalledTimes(1)
    expect(await h.store.fileText('a.md')).toBe('theirs')
    return h
  }

  it('conflict then reload takes the file', async () => {
    const h = await conflicted()
    await h.store.reload('a.md')
    expect(h.page()).toMatchObject({ state: 'saved', md: 'theirs', rev: 2 })
    expect(h.disk.get('a.md')).toBe('theirs')
  })

  it('conflict then keep mine writes mine', async () => {
    const h = await conflicted()
    h.store.keepMine('a.md')
    await h.store.flush()
    expect(h.api.saveNote.mock.calls.at(-1)).toEqual(['a.md', 'mine 2', 'v2'])
    expect(h.disk.get('a.md')).toBe('mine 2')
    expect(h.page()?.state).toBe('saved')
  })

  it('a save from an old rev is a conflict, not a write', async () => {
    const h = harness()
    await h.store.open('a.md')
    h.write('a.md', 'theirs')
    await h.store.open('a.md')
    expect(h.rev()).toBe(2)
    h.store.save('a.md', 'mine', 1)
    await h.store.flush()
    expect(h.api.saveNote).not.toHaveBeenCalled()
    expect(h.page()).toMatchObject({ state: 'conflict', md: 'mine' })
    expect(await h.store.fileText('a.md')).toBe('theirs')
    h.store.keepMine('a.md')
    await h.store.flush()
    expect(h.api.saveNote.mock.calls).toEqual([['a.md', 'mine', 'v2']])
  })

  it('keeps the text after a failure and retries on flush', async () => {
    const h = harness()
    await h.store.open('a.md')
    h.api.saveNote.mockRejectedValueOnce(new Error('secret path'))
    h.save('mine')
    await vi.waitFor(() => expect(h.page()?.state).toBe('failed'))
    expect(h.page()?.md).toBe('mine')
    expect(h.said).toEqual(["Couldn't save note"])
    await h.store.flush()
    expect(h.disk.get('a.md')).toBe('mine')
  })

  it("can't save a page that never loaded", async () => {
    const h = harness()
    h.save('')
    h.store.save('nope.md', 'x', 0)
    await h.store.flush()
    expect(h.api.saveNote).not.toHaveBeenCalled()
    expect(h.said).toEqual(["Couldn't save note", "Couldn't save note"])
  })

  it('setIndex keeps unsaved text', async () => {
    const h = harness()
    await h.store.open('a.md')
    const release = h.hold()
    h.save('mine')
    h.store.setIndex(h.index([]), [])
    expect(h.page()?.md).toBe('mine')
    release()
    await h.store.flush()
  })
})

describe('pages', () => {
  it('delete during a pending save does not bring the page back', async () => {
    const h = harness()
    await h.store.open('a.md')
    const release = h.hold()
    h.save('one')
    h.save('two')
    const removed = h.store.remove('a.md')
    release()
    await removed
    await h.store.flush()
    expect(h.disk.has('a.md')).toBe(false)
    expect(h.page()).toBeUndefined()
    expect(h.api.saveNote).toHaveBeenCalledTimes(1)
    expect(h.reload).toHaveBeenCalledWith(['notes'])
  })

  it('creates and opens the week, refreshing the index', async () => {
    const h = harness()
    expect(await h.store.create('new.md', '# Hi')).toBe(true)
    expect(h.page('new.md')).toMatchObject({ title: 'Hi', md: '# Hi', loaded: true, rev: 1 })
    expect(await h.store.week()).toBe('week/w.md')
    expect(h.reload).toHaveBeenCalledTimes(2)
  })
})

describe('links', () => {
  const docs = { label: 'Docs', url: 'https://d.example' }
  const repo = { label: 'Repo', url: 'https://r.example' }
  const extra = { label: 'New', url: 'https://n.example' }

  it('adds, edits and deletes one row', async () => {
    const h = harness()
    await h.store.applyLinks(1, [docs, repo], [docs, repo, extra])
    expect(h.api.addLink).toHaveBeenCalledWith(1, 'New', 'https://n.example')
    await h.store.applyLinks(1, [docs, repo], [docs, extra])
    expect(h.api.editLink).toHaveBeenCalledWith(8, 'New', 'https://n.example')
    await h.store.applyLinks(1, [docs, repo], [repo])
    expect(h.api.deleteLink).toHaveBeenCalledWith(7)
    expect(h.said).toEqual([])
    expect(h.reload).toHaveBeenCalledWith(['workspaces'])
  })

  it('does nothing for no change, and says so when stale or failed', async () => {
    const h = harness()
    await h.store.applyLinks(1, [docs, repo], [repo, docs])
    expect(h.reload).not.toHaveBeenCalled()
    await h.store.applyLinks(1, [extra], [])
    expect(h.said).toEqual(['That item changed; reloaded'])
    h.api.addLink.mockRejectedValueOnce(new Error('https://n.example'))
    await h.store.applyLinks(1, [], [extra])
    expect(h.said.at(-1)).toBe("Couldn't save link")
    expect(h.api.deleteLink).not.toHaveBeenCalled()
  })
})

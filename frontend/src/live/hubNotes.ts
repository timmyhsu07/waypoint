// ST-B2: the new designs' live notes and workspace links, as a plain store (no React). A note's text is the raw
// file as getNote gave it, as the user edited it; it is never rebuilt from the designs' blocks. Status lines are
// verbs only: no title, path, URL or note text is said or logged.

import { NoteChanged } from '../api'
import type { NoteDoc, NotesIndex, NodeRow } from '../api'
import { BLANK } from '../gallery/kit/blank'
import { ARROW } from '../gallery/kit/dues'
import { STALE_LINE } from './actions'
import type { ApiLike, Reload } from './actions'
import { noteBlocks, slugOf, whenText } from './toData'

export type LivePage = {
  id: string
  path: string
  title: string
  folder: string
  edited: string
  md: string
  loaded: boolean
  state: 'saved' | 'saving' | 'unsaved' | 'conflict' | 'failed'
  backlinks: string[]
  /** 0 until loaded, +1 each time md is replaced by the file's text; save() takes the one the edit started from. */
  rev: number
}
export type NotesSnapshot = { pages: LivePage[]; ready: boolean }
export type LinkValue = { label: string; url: string }

export type NotesApi = Pick<
  ApiLike,
  'getNote' | 'saveNote' | 'createNote' | 'deleteNote' | 'ensureWeek' | 'getLinks' | 'addLink' | 'editLink' | 'deleteLink'
>
type Env = { api: NotesApi; say: (verb: string, what: string) => void; now: () => number; reload: Reload }

type Entry = {
  path: string
  folder: string
  mtime: number | null
  md: string
  /** The text as getNote gave it: where line endings are restored from. */
  original: string
  /** The text the file holds as far as we know; null when it must be written whatever it says (Keep mine). */
  saved: string | null
  version: string
  /** The file's version from a refused save; '' when there was none. */
  theirs: string
  rev: number
  loaded: boolean
  state: LivePage['state']
  backlinks: string[]
  saving: Promise<void> | null
  removing: Promise<void> | null
  /** Bumped by each read and each save, so a slow earlier read is dropped. */
  seq: number
}

const titleOf = (path: string) => path.replace(/\.[^.]+$/, '').split('/').pop() ?? path
const unsaved = (e: Entry) => e.loaded && (e.md !== e.saved || e.saving !== null || e.state === 'conflict')

function folderOf(path: string, nameOfSlug: Map<string, string>): string {
  const parts = path.split('/')
  if (parts[0] === 'week') return 'This week'
  const slug = parts[0] === 'workspaces' && parts.length > 2 ? parts[1] : parts[0] === 'workspaces' ? slugOf(titleOf(path)) : ''
  return nameOfSlug.get(slug) ?? parts[0] ?? ''
}

const bare = (text: string) => text.replace(/\r\n/g, '\n')

/**
 * A textarea hands CRLF text back with bare LF: puts the endings of `original` back on `md`. Lines in the common
 * start and end keep their own ending, as do all lines when the count is unchanged; other lines take the ending
 * of the line before them, or the file's first.
 */
function withEndings(original: string, md: string): string {
  if (!original.includes('\r\n') || md.includes('\r')) return md
  const lines = original.split('\n')
  const last = lines.length - 1
  const texts = lines.map((l, i) => (i < last ? l.replace(/\r$/, '') : l))
  const ends = lines.map((l, i) => (i === last ? '' : l.endsWith('\r') ? '\r\n' : '\n'))
  const next = md.split('\n')
  const min = Math.min(texts.length, next.length)
  let head = 0
  while (head < min && texts[head] === next[head]) head++
  let tail = 0
  while (tail < min - head && texts[last - tail] === next[next.length - 1 - tail]) tail++
  let prev = ends[0]
  return next
    .map((line, i) => {
      if (i === next.length - 1) return line
      const j = next.length === lines.length || i < head ? i : i >= next.length - tail ? i + lines.length - next.length : -1
      prev = ends[j] || prev
      return line + prev
    })
    .join('')
}

/** The lines of a page that can hold a due date (`Class -> work -> December 15`). */
const arrows = (md: string | null) => (md ?? '').split('\n').filter((l) => l.includes(ARROW)).join('\n')

export function createNotesStore({ api, say, now, reload }: Env) {
  const entries = new Map<string, Entry>()
  /** Outlives a dropped or deleted page, so an old editor's rev never matches again. */
  const revs = new Map<string, number>()
  const subscribers = new Set<() => void>()
  let nameOfSlug = new Map<string, string>()
  let ready = false
  let snapshot: NotesSnapshot | null = null

  const emit = () => {
    snapshot = null
    for (const f of subscribers) f()
  }

  const entry = (path: string): Entry => {
    let e = entries.get(path)
    if (!e) {
      e = {
        path, folder: folderOf(path, nameOfSlug), mtime: null, md: '', original: '', saved: '', version: '', theirs: '',
        rev: 0, loaded: false, state: 'saved', backlinks: [], saving: null, removing: null, seq: 0,
      }
      entries.set(path, e)
    }
    return e
  }

  /** Takes the file's text; `replaced` when it takes the place of what md showed. */
  const load = (e: Entry, text: string, version: string, backlinks: string[], replaced: boolean) => {
    if (replaced) {
      e.rev = (revs.get(e.path) ?? 0) + 1
      revs.set(e.path, e.rev)
    }
    e.md = e.saved = e.original = text
    e.version = version
    e.theirs = ''
    e.backlinks = backlinks
    e.loaded = true
    e.state = 'saved'
  }

  const page = (e: Entry): LivePage => {
    const heading = noteBlocks(e.md).find((b) => b.kind === 'h')
    return {
      id: e.path,
      path: e.path,
      title: heading ? heading.text : titleOf(e.path),
      folder: e.folder,
      edited: e.mtime === null ? '' : whenText(e.mtime, now()),
      md: e.md,
      loaded: e.loaded,
      state: e.state,
      backlinks: e.backlinks,
      rev: e.rev,
    }
  }

  /** Writes a page until the file holds its latest text, one call at a time, each on the last answer's version. */
  async function pump(e: Entry) {
    while (!e.removing && e.state !== 'conflict' && e.md !== e.saved) {
      const body = e.md
      e.state = 'saving'
      e.seq++
      emit()
      try {
        const before = arrows(e.saved)
        const r = await api.saveNote(e.path, body, e.version)
        e.saved = body
        // A line that can hold a due date changed: Today and the Calendar show those.
        if (arrows(body) !== before) void reload(['todos'])
        e.version = r.version
        e.mtime = now()
      } catch (err) {
        if (err instanceof NoteChanged) {
          e.state = 'conflict'
          e.theirs = err.version
          say("Couldn't save", 'note: changed outside Waypoint')
        } else {
          // A conflict raised meanwhile stays one: a retry must not write that text.
          if (e.state === 'saving') e.state = 'failed'
          say("Couldn't save", 'note')
        }
        break
      }
    }
    if (e.state === 'saving') e.state = e.md === e.saved ? 'saved' : 'unsaved'
    e.saving = null
    emit()
  }

  const start = (e: Entry) => {
    if (!e.saving && !e.removing && e.state !== 'conflict' && e.md !== e.saved) e.saving = pump(e)
  }

  async function read(path: string): Promise<NoteDoc | null> {
    try {
      return await api.getNote(path)
    } catch {
      say("Couldn't open", 'note')
      return null
    }
  }

  async function open(path: string): Promise<void> {
    const e = entry(path)
    if (e.removing || unsaved(e)) return
    // The blank page is there before its file is: the first save makes it.
    if (path === BLANK && e.mtime === null && !e.version) {
      if (!e.loaded) load(e, '', '', [], true)
      return emit()
    }
    const seq = ++e.seq
    const doc = await read(path)
    if (!doc || entries.get(path) !== e || e.seq !== seq || e.removing || unsaved(e)) return
    load(e, doc.text, doc.version, doc.backlinks, !e.loaded || doc.text !== e.md)
    emit()
  }

  return {
    subscribe(f: () => void): () => void {
      subscribers.add(f)
      return () => void subscribers.delete(f)
    },

    get(): NotesSnapshot {
      snapshot ??= { pages: [...entries.values()].sort((a, b) => (a.path < b.path ? -1 : 1)).map(page), ready }
      return snapshot
    },

    setIndex(index: NotesIndex, nodes: NodeRow[]) {
      nameOfSlug = new Map(nodes.map((n) => [slugOf(n.name), n.name]))
      const listed = new Set(index.pages.map((p) => p.path))
      for (const [path, e] of entries) if (!listed.has(path) && path !== BLANK && !unsaved(e)) entries.delete(path)
      entry(BLANK)
      for (const p of index.pages) entry(p.path).mtime = p.mtime_ms
      for (const e of entries.values()) e.folder = folderOf(e.path, nameOfSlug)
      ready = true
      emit()
    },

    open,

    /** `rev` is the page's rev when the edit started; an older one is a conflict, not a save. */
    save(path: string, md: string, rev: number): void {
      const e = entries.get(path)
      if (!e?.loaded) return say("Couldn't save", 'note')
      const next = withEndings(e.original, md)
      e.md = e.saved !== null && bare(next) === bare(e.saved) ? e.saved : next
      if (rev !== e.rev) {
        if (e.state !== 'conflict') {
          e.state = 'conflict'
          e.theirs = ''
          say("Couldn't save", 'note: changed outside Waypoint')
        }
      } else if (e.state !== 'conflict' && !e.saving) e.state = e.md === e.saved ? 'saved' : 'unsaved'
      start(e)
      emit()
    },

    /** Resolves when nothing is being saved; a failed page is tried once more. */
    async flush(): Promise<void> {
      for (const e of entries.values()) start(e)
      const busy = () => [...entries.values()].flatMap((e) => (e.saving ? [e.saving] : []))
      for (let b = busy(); b.length; b = busy()) await Promise.all(b)
    },

    /** After a conflict: takes the file's text. */
    async reload(path: string): Promise<void> {
      const e = entries.get(path)
      if (!e || e.removing) return
      await e.saving
      const seq = ++e.seq
      const doc = await read(path)
      if (!doc || entries.get(path) !== e || e.seq !== seq || e.removing) return
      load(e, doc.text, doc.version, doc.backlinks, true)
      emit()
    },

    /** After a conflict: saves my text over the version the refusal carried, or the one last read. */
    keepMine(path: string): void {
      const e = entries.get(path)
      if (!e || e.state !== 'conflict') return
      if (e.theirs) e.version = e.theirs
      e.saved = null
      e.state = 'unsaved'
      start(e)
      emit()
    },

    async fileText(path: string): Promise<string | null> {
      return (await read(path))?.text ?? null
    },

    /** Makes the page, or opens it when it is already there. */
    async create(path: string, text = ''): Promise<boolean> {
      try {
        const r = await api.createNote(path, text)
        const e = entry(path)
        e.seq++
        load(e, text, r.version, [], true)
        e.mtime = now()
        emit()
      } catch (err) {
        if (!(err instanceof Error) || err.message !== 'exists') {
          say("Couldn't create", 'note')
          return false
        }
        await open(path)
      }
      await reload(['notes'])
      return true
    },

    remove(path: string): Promise<void> {
      const e = entries.get(path)
      if (!e) return Promise.resolve()
      e.removing ??= (async () => {
        // A save still on its way would bring the file back if it landed after the delete.
        await e.saving
        try {
          await api.deleteNote(path)
          entries.delete(path)
        } catch {
          e.removing = null
          if (e.state !== 'conflict') e.state = e.md === e.saved ? 'saved' : 'unsaved'
          say("Couldn't delete", 'note')
        }
        emit()
        await reload(arrows(e.saved) ? ['notes', 'todos'] : ['notes'])
      })()
      return e.removing
    },

    /** This week's page, made if it is not there; its path. */
    async week(): Promise<string | null> {
      let path: string | null = null
      try {
        path = (await api.ensureWeek()).path
      } catch {
        say("Couldn't open", 'note')
      }
      await reload(['notes'])
      return path
    },

    /** One row added, changed or removed between `before` and `after` becomes its route. */
    async applyLinks(nodeId: number, before: LinkValue[], after: LinkValue[]): Promise<void> {
      const gone = [...before]
      const added = after.filter((a) => {
        const i = gone.findIndex((b) => b.label === a.label && b.url === a.url)
        if (i < 0) return true
        gone.splice(i, 1)
        return false
      })
      if (!gone.length && !added.length) return
      const [old] = gone
      const [row] = added
      try {
        if (gone.length > 1 || added.length > 1) throw new Error('more than one row')
        if (!old) await api.addLink(nodeId, row.label, row.url)
        else {
          const link = (await api.getLinks(nodeId)).find((l) => l.title === old.label && l.url === old.url)
          if (!link) say(...STALE_LINE)
          else if (row) await api.editLink(link.id, row.label, row.url)
          else await api.deleteLink(link.id)
        }
      } catch {
        say("Couldn't save", 'link')
      }
      await reload(['workspaces'])
    },
  }
}

export type NotesStore = ReturnType<typeof createNotesStore>

// Build 0.12 (DEC3): what the four designs read or do on demand on real data: the whole email thread, a page's last
// commit, a problem's note, the internship Sheet link, Google sign-in, the sweep of all Spaces. A plain store (no
// React) like hubNotes.ts. Status lines are verbs only: no subject, sender, URL, problem or note text is said or
// logged. Nothing here writes to Gmail.

import type { MailMessage, PrepNoteData, PrepVault, SheetState } from '../api'
import type { ApiLike, Reload, ShellLike } from './actions'

export type ThreadView = { state: 'loading' | 'ready' | 'failed'; messages: MailMessage[] }
export type ProblemNote = { state: 'loading' | 'ready' | 'failed'; note: PrepNoteData | null }
export type MoreSnapshot = {
  threads: Record<string, ThreadView>
  problemNotes: Record<string, ProblemNote>
  /** A page's last commit as epoch ms, by path; null when it was never committed or can't be read. */
  commits: Record<string, number | null>
  /** Null until it was read. */
  sheet: SheetState | null
  /** Where the Obsidian notes are; null until it was read. */
  vault: PrepVault | null
}
export type MoreApi = Pick<ApiLike, 'getThread' | 'getPrepNote' | 'getNoteHistory' | 'getSheet' | 'linkSheet' | 'connectGoogle' | 'disconnectGoogle' | 'markPrepDone' | 'getSettings' | 'putPrepVault'>
type Env = { api: MoreApi; shell: ShellLike; openUrl: (url: string) => void; say: (verb: string, what: string) => void; reload: Reload }

/** Used until one is set (backend/waypoint/prep/vault_settings.py). */
export const DEFAULT_VAULT: PrepVault = { vault: '~/Documents/Obsidian Vault', folder: '30 Prep/NeetCode 150' }

/** Threads kept in memory; the oldest read ones go first. */
const KEEP = 20

export type HubMore = ReturnType<typeof createHubMore>

export function createHubMore({ api, shell, openUrl, say, reload }: Env) {
  let snap: MoreSnapshot = { threads: {}, problemNotes: {}, commits: {}, sheet: null, vault: null }
  const subscribers = new Set<() => void>()
  /** The latest read per key: a slow earlier answer is dropped. */
  const seq = new Map<string, number>()
  const next = (key: string) => {
    const n = (seq.get(key) ?? 0) + 1
    seq.set(key, n)
    return () => seq.get(key) === n
  }
  const set = (part: Partial<MoreSnapshot>) => {
    snap = { ...snap, ...part }
    subscribers.forEach((f) => f())
  }
  const setThread = (id: string, t: ThreadView) => {
    const rest = Object.entries(snap.threads).filter(([k]) => k !== id)
    set({ threads: Object.fromEntries([...rest.slice(-(KEEP - 1)), [id, t]]) })
  }

  return {
    subscribe(f: () => void): () => void {
      subscribers.add(f)
      return () => void subscribers.delete(f)
    },
    get: () => snap,

    /** Reads a thread; one already read stays on screen while it is read again, and when that fails. */
    async openThread(id: string): Promise<void> {
      if (!id) return
      const latest = next(`thread:${id}`)
      const had = snap.threads[id]
      if (had?.state !== 'ready') setThread(id, { state: 'loading', messages: [] })
      try {
        const t = await api.getThread(id)
        if (latest()) setThread(id, { state: 'ready', messages: t.messages })
      } catch {
        if (latest() && snap.threads[id]?.state !== 'ready') setThread(id, { state: 'failed', messages: [] })
      }
    },

    async openProblemNote(slug: string): Promise<void> {
      const latest = next(`problem:${slug}`)
      const put = (n: ProblemNote) => latest() && set({ problemNotes: { ...snap.problemNotes, [slug]: n } })
      if (snap.problemNotes[slug]?.state !== 'ready') put({ state: 'loading', note: null })
      try {
        put({ state: 'ready', note: await api.getPrepNote(slug) })
      } catch {
        if (snap.problemNotes[slug]?.state !== 'ready') put({ state: 'failed', note: null })
      }
    },

    async readCommit(path: string): Promise<void> {
      const latest = next(`commit:${path}`)
      const at = await api.getNoteHistory(path).then((h) => h.last_ms, () => snap.commits[path] ?? null)
      if (latest()) set({ commits: { ...snap.commits, [path]: at } })
    },

    async readSheet(): Promise<void> {
      const latest = next('sheet')
      const sheet = await api.getSheet().catch(() => null)
      if (latest() && sheet) set({ sheet })
    },
    /** Points Add at another Sheet. True when it was saved. The link itself is never shown again. */
    async linkSheet(url: string): Promise<boolean> {
      const latest = next('sheet')
      try {
        const sheet = await api.linkSheet(url.trim())
        if (latest()) set({ sheet })
        say('Linked', 'the internship Sheet')
        return true
      } catch {
        say("Couldn't save", 'the Sheet link')
        return false
      }
    },

    async readVault(): Promise<void> {
      const latest = next('vault')
      const s = await api.getSettings().catch(() => null)
      const text = (v: unknown, or: string) => (typeof v === 'string' && v.trim() ? v : or)
      if (latest() && s) set({ vault: { vault: text(s.obsidian_vault, DEFAULT_VAULT.vault), folder: text(s.obsidian_folder, DEFAULT_VAULT.folder) } })
    },
    /** Moves both. Null when it was saved, else why not, in the server's words, for the line beside the field. */
    async setVault(vault: string, folder: string): Promise<string | null> {
      const latest = next('vault')
      try {
        const saved = await api.putPrepVault(vault, folder)
        if (latest()) set({ vault: saved })
      } catch (e) {
        say("Couldn't save", 'the Obsidian folder')
        return e instanceof Error && !(e instanceof TypeError) ? e.message : 'Waypoint’s backend did not answer'
      }
      say('Saved', 'the Obsidian folder')
      await reload(['prep'])
      return null
    },

    async connectGoogle(): Promise<void> {
      try {
        await api.connectGoogle()
        say('Opened', 'the Google sign-in')
      } catch {
        say("Couldn't open", 'the Google sign-in')
      }
      await reload(['status'])
    },

    /** Ends the sign-in. Settings asks first. */
    async disconnectGoogle(): Promise<void> {
      try {
        await api.disconnectGoogle()
        say('Disconnected', 'Google')
      } catch {
        say("Couldn't disconnect", 'Google')
      }
      await reload(['status'])
    },

    /** Flips through every Space once to refresh the window list. Only on a click. */
    sweep(): void {
      shell.post({ type: 'sweep' })
      say('Started', 'a sweep of all Spaces')
    },
    /** Opens a web page in the browser; anything that is not http(s) is refused. */
    openLink(url: string | undefined): void {
      if (!url || !/^https?:\/\//i.test(url)) return say("Couldn't open", 'link')
      openUrl(url)
      say('Opened', '1 page')
    },
    openProblem(slug: string): void {
      openUrl(`https://leetcode.com/problems/${encodeURIComponent(slug)}/`)
      say('Opened', '1 problem')
    },
    async markDone(slug: string): Promise<void> {
      try {
        await api.markPrepDone(slug)
        say('Marked done', '1 problem')
      } catch {
        say("Couldn't save", 'problem')
      }
      await reload(['prep'])
    },
  }
}

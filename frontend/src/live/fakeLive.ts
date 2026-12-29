// Tests only: GET /api/live as the backend answers it, made from fake getters (backend/waypoint/live.py is the real one).

import type { Reader, LiveAnswer, Parts } from './read'
import type { Group } from './actions'
import { notePreviewPages } from './notePages'
import type { NoteDoc, NotesIndex, NodeRow, Workspace } from '../api'

export type LiveQuery = { groups: string[]; have: string[]; start: string; note?: string }
type Getters = { [K in keyof Reader]: (...a: never[]) => Promise<unknown> }

export async function answerOf(routes: Getters, q: LiveQuery): Promise<LiveAnswer> {
  const ask = routes as unknown as Record<keyof Reader, (...a: unknown[]) => Promise<unknown>>
  const known = Object.fromEntries(q.have.map((h) => h.split(':')))
  const groups: LiveAnswer['groups'] = {}
  for (const group of q.groups as Group[]) {
    const parts: Parts = {}
    const put = async (path: string, call: () => Promise<unknown>, wrap: (body: unknown) => unknown = (b) => b) => {
      const body = await call().catch(() => undefined)
      if (body !== undefined) parts[path] = wrap(body)
    }
    const enc = encodeURIComponent
    if (group === 'workspaces') {
      await put('/api/workspaces', ask.getWorkspaces)
      await put('/api/nodes', ask.getNodes)
      await put('/api/windows', ask.getWindows)
      for (const w of parts['/api/workspaces'] as Workspace[]) await put(`/api/workspaces/${w.id}/items`, () => ask.getWorkspaceItems(w.id))
      for (const n of parts['/api/nodes'] as NodeRow[]) await put(`/api/nodes/${n.id}/links`, () => ask.getLinks(n.id))
    } else if (group === 'todos') {
      await put('/api/tasks?status=open', ask.getTasks, (tasks) => ({ tasks }))
      await put('/api/today', ask.getToday)
      await put('/api/notes/dues', async () => ({ dues: await ask.getNoteDues() }))
    } else if (group === 'mail') await put('/api/mail?filter=all', ask.getMail, (threads) => ({ threads }))
    else if (group === 'week') {
      await put(`/api/calendar/week?start=${q.start}&days=7`, () => ask.getWeek(q.start, 7))
      await put('/api/calendar/hidden', async () => ({ hidden: await ask.getHiddenEvents() }))
    }
    else if (group === 'notes') {
      await put('/api/notes', ask.getNotes)
      await put('/api/nodes', ask.getNodes)
      const docs: NoteDoc[] = []
      for (const p of notePreviewPages(parts['/api/notes'] as NotesIndex, q.note)) {
        await put(`/api/notes/page?path=${enc(p.path)}`, () => ask.getNote(p.path), (d) => (docs.push(d as NoteDoc), d))
      }
      if (docs[0]) await put(`/api/notes/history?path=${enc(docs[0].path)}`, () => ask.getNoteHistory(docs[0].path))
    } else if (group === 'prep') {
      await put('/api/prep', ask.getPrep)
      await put('/api/practice', ask.getPractice)
      await put('/api/prep/sync/preview', ask.getPrepSyncPreview)
    } else if (group === 'models') {
      await put('/api/models', ask.getModels)
      await put('/api/models/usage?days=30', () => ask.getUsage(30))
    } else if (group === 'status') {
      await put('/api/status', ask.getStatus)
      await put('/api/sync', ask.getSync)
    } else if (group === 'internships') {
      await put('/api/applications/story-check', ask.getStoryCheck)
      await put('/api/applications/suggestions', ask.getSuggestions, (suggestions) => ({ suggestions }))
    } else if (group === 'tracks') await put('/api/spotify', ask.getSpotify)
    else if (group === 'timer') await put('/api/settings', ask.getSettings)
    const version = JSON.stringify(parts).replaceAll(':', '=')
    groups[group] = known[group] === version ? { version } : { version, parts }
  }
  return { groups }
}

// S1 (0.19): what the loaders of useLive read from. One GET /api/live brings the bodies of every route a load needs,
// keyed by path; `readerOf` hands them out under the names of api.ts, so a loader reads as if it asked each route.

import type * as api from '../api'
import type { Group } from './actions'

export type Parts = Record<string, unknown>
export type LiveGroup = { version: string; parts?: Parts }
export type LiveAnswer = { groups: Partial<Record<Group, LiveGroup>> }

type Names =
  | 'getWorkspaces' | 'getNodes' | 'getWindows' | 'getWorkspaceItems' | 'getLinks' | 'getTasks' | 'getToday' | 'getMail' | 'getWeek' | 'getHiddenEvents' | 'getNoteDues' | 'getNotes'
  | 'getNote' | 'getNoteHistory' | 'getPrep' | 'getPractice' | 'getPrepSyncPreview' | 'getModels' | 'getUsage' | 'getStatus' | 'getSync' | 'getStoryCheck'
  | 'getSuggestions' | 'getSpotify' | 'getSettings'
export type Reader = Pick<typeof api, Names>

/** A route that failed is not in `parts`: reading it fails, as asking it would have. */
export function readerOf(parts: Parts): Reader {
  const at = async <T,>(path: string): Promise<T> => {
    if (!(path in parts)) throw new Error('Not loaded')
    return parts[path] as T
  }
  const page = (path: string) => encodeURIComponent(path)
  return {
    getWorkspaces: () => at('/api/workspaces'),
    getNodes: () => at('/api/nodes'),
    getWindows: () => at('/api/windows'),
    getWorkspaceItems: (id) => at(`/api/workspaces/${id}/items`),
    getLinks: (id) => at(`/api/nodes/${id}/links`),
    getTasks: async (status = 'open') => (await at<{ tasks: api.Task[] }>(`/api/tasks?status=${status}`)).tasks,
    getToday: () => at('/api/today'),
    getMail: async (filter = 'all') => (await at<{ threads: api.MailThread[] }>(`/api/mail?filter=${filter}`)).threads,
    getHiddenEvents: async () => (await at<{ hidden: api.HiddenEvent[] }>('/api/calendar/hidden')).hidden,
    getNoteDues: async () => (await at<{ dues: api.NoteDue[] }>('/api/notes/dues')).dues,
    getWeek: (start, days) => at(`/api/calendar/week?start=${start}&days=${days}`),
    getNotes: () => at('/api/notes'),
    getNote: (path) => at(`/api/notes/page?path=${page(path)}`),
    getNoteHistory: (path) => at(`/api/notes/history?path=${page(path)}`),
    getPrep: () => at('/api/prep'),
    getPractice: () => at('/api/practice'),
    getPrepSyncPreview: () => at('/api/prep/sync/preview'),
    getModels: () => at('/api/models'),
    getUsage: (days) => at(`/api/models/usage?days=${days}`),
    getStatus: () => at('/api/status'),
    getSync: () => at('/api/sync'),
    getStoryCheck: () => at('/api/applications/story-check'),
    getSuggestions: async () => (await at<{ suggestions: api.Suggestion[] }>('/api/applications/suggestions')).suggestions,
    getSpotify: () => at('/api/spotify'),
    getSettings: () => at('/api/settings'),
  }
}

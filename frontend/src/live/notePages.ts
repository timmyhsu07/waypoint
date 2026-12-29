import type { NotesIndex } from '../api'

/** As many pages as one read brings (NOTES_READ in backend/waypoint/live.py, which picks the same ones). */
const NOTES_READ = 12

/** Include the open note even if it is older than the recent preview list. */
export function notePreviewPages(index: NotesIndex, selected?: string) {
  const rank = (path: string) => path === index.week ? 0 : path === selected ? 1 : 2
  return [...index.pages].sort((a, b) => rank(a.path) - rank(b.path) || b.mtime_ms - a.mtime_ms).slice(0, NOTES_READ)
}

export const NOTES_TABS = [
  { id: 'links', label: 'LINKS' },
  { id: 'outline', label: 'OUTLINE' },
  { id: 'both', label: 'BOTH WAYS' },
  { id: 'recent', label: 'RECENT' },
  { id: 'history', label: 'HISTORY' },
  { id: 'stats', label: 'STATS' },
] as const
export type NotesTab = (typeof NOTES_TABS)[number]['id']

export function isNotesTab(v: unknown): v is NotesTab {
  return NOTES_TABS.some((t) => t.id === v)
}


// Abstract, black on white: small pure helpers for the screens (labels, time ranges, linked to dos).

import { hourLabel12, type NoteBlock, type SampleEvent, type SampleNote, type WorkspaceId } from '../../sample'

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

/** 2 -> "two"; numbers past ten stay digits. */
export function countWord(n: number): string {
  return Number.isInteger(n) && n >= 0 && n < WORDS.length ? WORDS[n] : String(n)
}

export const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** 2.25 -> "2 h 15 min", 0.75 -> "45 min", 2 -> "2 h". */
export function durationLabel(hours: number): string {
  const total = Math.round(hours * 60)
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/** 9.5, 10.75 -> "9:30 to 10:45 AM"; 10.75, 13 -> "10:45 AM to 1:00 PM". */
export function timeRange(start: number, end: number): string {
  const a = hourLabel12(start)
  const b = hourLabel12(end)
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} to ${b}` : `${a} to ${b}`
}

/** The first of today's events that starts after `now`. */
export function nextEvent(events: SampleEvent[], now: number): SampleEvent | null {
  return events.filter((e) => e.day === 0 && e.start > now).sort((a, b) => a.start - b.start)[0] ?? null
}

export function deadlines(events: SampleEvent[]): SampleEvent[] {
  return events.filter((e) => e.kind === 'deadline').sort((a, b) => a.day - b.day || a.start - b.start)
}

/** The seven day labels of the week `offset` weeks from the sample week ("Mon 14" ... "Sun 20"). */
export function weekDayLabels(offset: number): string[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2026, 11, 14 + 7 * offset + i)
    return `${d.toLocaleString('en-US', { weekday: 'short' })} ${d.getDate()}`
  })
}

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

/** To dos linked to a note: its workspace matches the note's folder, or its first two words open a checklist line. */
export function linkedTodos<T extends { text: string; ws: WorkspaceId }>(
  note: SampleNote,
  todos: T[],
  wsName: (id: WorkspaceId) => string,
): T[] {
  const checks = note.blocks
    .filter((b): b is Extract<NoteBlock, { kind: 'check' }> => b.kind === 'check')
    .map((b) => ` ${words(b.text).join(' ')} `)
  return todos.filter((t) => {
    const key = ` ${words(t.text).slice(0, 2).join(' ')} `
    return wsName(t.ws) === note.folder || checks.some((c) => c.includes(key))
  })
}

/** Notes grouped by folder, in the order the folders first appear. */
export function groupByFolder<T extends { folder: string }>(notes: T[]): { folder: string; notes: T[] }[] {
  const out: { folder: string; notes: T[] }[] = []
  for (const n of notes) {
    const g = out.find((x) => x.folder === n.folder)
    if (g) g.notes.push(n)
    else out.push({ folder: n.folder, notes: [n] })
  }
  return out
}

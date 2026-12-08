// V7-T2: Today's deadlines read `Group Presentation → [Due Dec. 10] → notes`.

const MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.']

/** "Dec. 10" (May has no dot); the year is added when it isn't this year's. */
export function deadlineDate(due: string, today: string): string {
  const [y, m, d] = due.split('-').map(Number)
  const base = `${MONTHS[m - 1]} ${d}`
  return due.slice(0, 4) === today.slice(0, 4) ? base : `${base}, ${y}`
}

export type DeadlineParts = { title: string; when: string; late: boolean; notes: string | null }

/** The three parts of a deadline row; a due date before today reads Late. */
export function deadlineParts(t: { title: string; due: string | null; notes?: string | null }, today: string): DeadlineParts {
  const late = t.due !== null && t.due < today
  const when = t.due === null ? '' : `${late ? 'Late' : 'Due'} ${deadlineDate(t.due, today)}`
  const notes = t.notes?.trim() ? t.notes.trim() : null
  return { title: t.title, when, late, notes }
}

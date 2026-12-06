// G1: labels for the internship pipeline. Pure, so they can be tested without a page.

import type { StoryCheck } from '../api'

export type Stage = 'open' | 'applied' | 'oa' | 'interview' | 'offer' | 'rejected' | 'withdrawn'
export type StageFilter = Exclude<Stage, 'rejected' | 'withdrawn'> | 'closed'

export const STAGE_ORDER: Stage[] = ['open', 'applied', 'oa', 'interview', 'offer', 'rejected', 'withdrawn']
const MOVING: Stage[] = ['open', 'applied', 'oa', 'interview', 'offer']

export function stageLabel(stage: Stage): string {
  return stage.toUpperCase()
}

/** The same rule as the backend's advance: Open → Applied → OA → Interview → Offer; Offer and closed stay. */
export function nextStage(stage: Stage): Stage {
  const i = MOVING.indexOf(stage)
  return i < 0 || stage === 'offer' ? stage : MOVING[i + 1]
}

const COUNTERS: { id: StageFilter; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'applied', label: 'Applied' },
  { id: 'oa', label: 'OA' },
  { id: 'interview', label: 'Interview' },
  { id: 'offer', label: 'Offer' },
  { id: 'closed', label: 'Closed' },
]

/** The pipeline's stage counters; Rejected and Withdrawn count as Closed. */
export function counters(counts: Record<Stage, number>): { id: StageFilter; label: string; n: number }[] {
  return COUNTERS.map((c) => ({
    ...c,
    n: c.id === 'closed' ? counts.rejected + counts.withdrawn : counts[c.id],
  }))
}

export function inFilter(stage: Stage, filter: StageFilter | null): boolean {
  if (filter === null) return true
  if (filter === 'closed') return stage === 'rejected' || stage === 'withdrawn'
  return stage === filter
}

/** A deadline the backend takes: blank, or a real yyyy-mm-dd day. Returns the message to show, or null. */
export function checkDeadline(text: string): string | null {
  const t = text.trim()
  if (!t) return null
  const d = new Date(`${t}T00:00:00Z`)
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t
  return ok ? null : 'Deadline: use yyyy-mm-dd'
}

/** G7: the line beside Check zero2sudo: Checking…, the error, no story, or "3 new from 12 frames". */
export function storyLine(s: StoryCheck): string {
  if (s.running) return 'Checking…'
  if (s.last_error) return s.last_error
  if (s.last_ms === null) return ''
  if (s.frames === 0) return 'No story up right now'
  return `${s.new} new from ${s.frames} frame${s.frames === 1 ? '' : 's'}`
}

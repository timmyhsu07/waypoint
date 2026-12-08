import { expect, test } from 'vitest'
import { inWorkspace, workspaceDir, workspaceOf, workspacePage, workspaceSlug } from './workspace'

test('slugs are lowercase with dashes', () => {
  expect(workspaceSlug('Academic')).toBe('academic')
  expect(workspaceSlug('RealTorch')).toBe('realtorch')
  expect(workspaceSlug('a'.repeat(80))).toHaveLength(57)
  expect(workspaceSlug('Time Series!')).toBe('time-series')
  expect(workspaceSlug('***')).toBe('workspace')
})

test('page, folder and membership', () => {
  expect(workspacePage('Academic')).toBe('workspaces/academic.md')
  expect(workspaceDir('Research')).toBe('workspaces/research')
  expect(inWorkspace('workspaces/academic/weeks/2027-w1-jan1-start.md', 'Academic')).toBe(true)
  expect(inWorkspace('workspaces/academic.md', 'Academic')).toBe(true)
  expect(inWorkspace('workspaces/academics.md', 'Academic')).toBe(false)
  expect(workspaceOf('workspaces/research/glimpse/notes.md')).toBe('research')
  expect(workspaceOf('week/2026-w50.md')).toBe(null)
})

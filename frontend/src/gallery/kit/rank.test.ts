import { describe, expect, it } from 'vitest'
import { matching } from './rank'

const row = (label: string, meta: string) => ({ label, meta })
const NOTE = row('Weekly plan', 'workspaces/research · 2d')
const PAGE = row('Open Workspaces', 'page')
const WINDOW = row('Notes app', 'live · Research')

describe('search order', () => {
  it('puts a name match before a match on details', () => {
    expect(matching([NOTE, WINDOW, PAGE], 'workspaces')).toEqual([PAGE, NOTE])
    expect(matching([WINDOW, NOTE, PAGE], 'research')).toEqual([WINDOW, NOTE])
  })
  it('still matches text that runs from the name into the details, and keeps every row with nothing typed', () => {
    expect(matching([PAGE], 'workspaces page')).toEqual([PAGE])
    expect(matching([NOTE, PAGE], '')).toEqual([NOTE, PAGE])
  })
})

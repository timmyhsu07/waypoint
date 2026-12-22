import { useState, type ReactNode } from 'react'
import { TodoDraft } from './todoDraft'
import { CloseDrafts, PrepDraft, TaskDrafts } from './drafts'

export function DraftProvider({ children }: { children: ReactNode }) {
  const today = useState('')
  const prep = useState('')
  const tasks = useState<Record<number, string>>({})
  const closing = useState<Record<number, string>>({})
  return (
    <TodoDraft.Provider value={today}>
      <PrepDraft.Provider value={prep}>
        <TaskDrafts.Provider value={tasks}>
          <CloseDrafts.Provider value={closing}>{children}</CloseDrafts.Provider>
        </TaskDrafts.Provider>
      </PrepDraft.Provider>
    </TodoDraft.Provider>
  )
}

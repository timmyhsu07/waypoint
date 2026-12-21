import { useState, type ReactNode } from 'react'
import { TodoDraft } from './todoDraft'

export function DraftProvider({ children }: { children: ReactNode }) {
  const draft = useState('')
  return <TodoDraft.Provider value={draft}>{children}</TodoDraft.Provider>
}

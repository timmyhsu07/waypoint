// The app owns the unfinished Today line across style changes. Gallery
// instances have no provider and keep their own drafts.
import { createContext, useContext, useState, type Dispatch, type SetStateAction } from 'react'

export const TodoDraft = createContext<[string, Dispatch<SetStateAction<string>>] | null>(null)

export function useTodoDraft() {
  const shared = useContext(TodoDraft)
  const local = useState('')
  return shared ?? local
}

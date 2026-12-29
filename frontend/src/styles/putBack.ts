// A field that adds a line empties at once, before the line is saved. When the save fails, the words go back into
// that field, unless something else was typed there since.
import { useCallback, type Dispatch, type SetStateAction } from 'react'

const KEPT = 8
let emptied: { words: string; back: () => void }[] = []

/** A field's text and its setter, which remembers the words when it empties the field. */
export function useKept([text, set]: [string, Dispatch<SetStateAction<string>>]): [string, Dispatch<SetStateAction<string>>] {
  const put = useCallback<Dispatch<SetStateAction<string>>>(
    (next) => {
      if (next === '' && text.trim()) emptied = [...emptied, { words: text.trim(), back: () => set((now) => now || text) }].slice(-KEPT)
      set(next)
    },
    [text, set],
  )
  return [text, put]
}

/** A line that was not saved: back into the field it came from. Fields add their box or day at the end of it. */
export function putBack(line: string) {
  const at = emptied.findLastIndex((x) => line.startsWith(x.words))
  if (at < 0) return
  emptied[at].back()
  emptied = emptied.filter((_, i) => i !== at)
}

// Switcher keys (N9), kept pure so they can be tested without a page.

/** With no query, start on the second row: the first is the window I came from, as in Cmd-Tab. */
export function initialSelection(query: string, count: number): number {
  return query.trim() === '' && count >= 2 ? 1 : 0
}

export function moveSelection(selected: number, delta: 1 | -1, count: number): number {
  if (count <= 0) return 0
  return Math.min(count - 1, Math.max(0, selected + delta))
}

/** Esc clears the query; on an empty query it hides Waypoint. */
export function escape(query: string): { query: string; hide: boolean } {
  return { query: '', hide: query === '' }
}

/** Keys typed while an input method is composing (Pinyin candidates open) belong to it. */
export function isComposing(e: { isComposing?: boolean; keyCode?: number }): boolean {
  return Boolean(e.isComposing) || e.keyCode === 229
}

// Switcher keys (N9), kept pure so they can be tested without a page.

/** With no query, start on the second window: the first is the one I came from, as in Cmd-Tab.
 * windowsStart is the index of the first window row (categories come first at the root). */
export function initialSelection(query: string, windowsStart: number, windowCount: number): number {
  return query.trim() === '' && windowCount >= 2 ? windowsStart + 1 : 0
}

/** After a refresh, stay on the same item if it is still listed. */
export function keepSelection(prevKey: string | undefined, keys: string[], fallback: number): number {
  const i = prevKey === undefined ? -1 : keys.indexOf(prevKey)
  return i >= 0 ? i : fallback
}

export function moveSelection(selected: number, delta: 1 | -1, count: number): number {
  if (count <= 0) return 0
  return Math.min(count - 1, Math.max(0, selected + delta))
}

/** Keys typed while an input method is composing (Pinyin candidates open) belong to it. */
export function isComposing(e: { isComposing?: boolean; keyCode?: number }): boolean {
  return Boolean(e.isComposing) || e.keyCode === 229
}

/** Keys typed in a text field (Today's to do field) belong to the field, not to the page's keys. */
export function inField(e: KeyboardEvent): boolean {
  const t = e.target as { tagName?: string; isContentEditable?: boolean } | null
  return t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.isContentEditable === true
}

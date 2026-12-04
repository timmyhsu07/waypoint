// Switcher search (N9): every query token must match; word-start 3, substring 2, letters in order 1.

const WORD_CHAR = /[\p{L}\p{N}]/u

function inOrder(token: string, text: string): boolean {
  let j = 0
  for (let k = 0; k < text.length && j < token.length; k++) {
    if (text[k] === token[j]) j++
  }
  return j === token.length
}

function tokenScore(token: string, text: string): number {
  let i = text.indexOf(token)
  if (i === -1) return inOrder(token, text) ? 1 : 0
  while (i !== -1) {
    if (i === 0 || !WORD_CHAR.test(text[i - 1])) return 3
    i = text.indexOf(token, i + 1)
  }
  return 2
}

/** 0 means no match. A blank query matches everything with 1. */
export function score(query: string, text: string): number {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return 1
  const hay = text.toLowerCase()
  let total = 0
  for (const token of tokens) {
    const s = tokenScore(token, hay)
    if (s === 0) return 0
    total += s
  }
  return total
}

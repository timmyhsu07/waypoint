// I2: links between pages and to dos: a page's unchecked `- [ ]` lines (to offer as to dos), the link a to do
// keeps to its page, and the page a [[wiki link]] names.

import type { NotePage } from '../api'

const TODO = /^\s*[-*+]\s+\[ \]\s+(.+)$/

export function todoLines(text: string): string[] {
  const out: string[] = []
  let ours = false // I4: a box page's list between Waypoint's markers is already to dos
  for (const line of text.split('\n')) {
    if (line.trim() === '<!-- waypoint:todos -->') ours = true
    else if (line.trim() === '<!-- /waypoint:todos -->') ours = false
    if (ours) continue
    const m = TODO.exec(line)
    if (m && m[1].trim() !== '') out.push(m[1].trim())
  }
  return out
}

/** A to do's link to a page: `note:` and the path, spaces as %20 so it stays one word in a to do's line. */
export function noteLink(path: string): string {
  return `note:${encodeURI(path)}`
}

/** The page a [[name]] means: one whose name or path (without .md) is `name`, any case. */
export function wikiTarget(name: string, pages: NotePage[]): string | null {
  const want = name.trim().toLowerCase()
  const byPath = pages.find((p) => p.path.slice(0, -3).toLowerCase() === want)
  if (byPath) return byPath.path
  const byName = pages.find((p) => p.path.slice(p.path.lastIndexOf('/') + 1, -3).toLowerCase() === want)
  return byName ? byName.path : null
}

/** N1: a workspace link needs a title and an http(s) address; an error line, or null when it is fine. */
export function linkError(title: string, url: string): string | null {
  if (!title.trim()) return 'Give it a title'
  try {
    const u = new URL(url.trim())
    if (u.protocol === 'http:' || u.protocol === 'https:') return null
  } catch {
    // not a URL at all
  }
  return 'The address must start with http:// or https://'
}

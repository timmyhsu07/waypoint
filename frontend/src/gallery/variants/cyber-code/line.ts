// Cyber code: one typed line, read into its parts, and what a command answers. Pure (code.test.ts).

import type { Ctx } from './ctx'

export type Line = { head: string; args: string[]; rest: string; flags: string[] }
/** What a command answers; nothing when the kit's own status line already says it. */
export type Reply = { say: string; out?: string[]; bad?: boolean } | void
export type Command = {
  names: string[]
  use: string
  help: string
  run: (l: Line, x: Ctx) => Reply
  /** In the live app: null hides the command; else what it can do there. */
  live?: { use: string; help: string } | null
}

export const bad = (say: string): Reply => ({ say, bad: true })
export const say = (text: string, out?: string[]): Reply => ({ say: text, out })
/** A whole number of 1 or more, or null. */
export const num = (w: string | undefined) => (w && /^\d+$/.test(w) && Number(w) > 0 ? Number(w) : null)

export function read(input: string): Line {
  const words = input.trim().split(/\s+/).filter(Boolean)
  const flags = words.filter((w) => /^--\w/.test(w)).map((w) => w.slice(2).toLowerCase())
  const plain = words.filter((w) => !/^--\w/.test(w))
  return { head: (plain[0] ?? '').toLowerCase(), args: plain.slice(1), rest: plain.slice(1).join(' '), flags }
}

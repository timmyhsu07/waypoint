// Cyber code: what every page and every command gets. `run` is the one door to an action: a button, a row in Search
// and a typed line all go through it.

import type { Group } from '../../../live/actions'
import type { Hub, Ws } from '../../kit/hub'
import { loadOf } from '../../kit/hubLive'
import { HOME, type View } from '../../kit/drag'
import type { Todo as KitTodo } from '../../kit/todo'
import type { Demo } from '../../useDemo'
import type { Custom } from './settings'

export type Verdict = 'ok' | 'no' | 'hint'
export type Rating = { verdict: Verdict; confidence: number }

/** What the pages show or hide, kept here so a command can reach it. */
export type Ui = {
  mapView: View
  wsView: View
  /** Search opened inside this workspace. */
  box: string | null
  /** The email whose images were asked for. */
  images: string | null
  /** A page checked against its file. */
  file: { id: string; is: 'same' | 'differs' } | null
  /** An open account or job on Models. */
  fold: string | null
  /** The problem whose note is open, and the pattern read out, on Prep. */
  lcNote: string | null
  pattern: string | null
  /** The kit keeps two results; this keeps the hint and the confidence too. */
  rated: Record<string, Rating>
  /** Tokens: how many days, and the day picked (days ago). */
  range: number
  ago: number
  tests: { time: string; name: string }[]
}
export const UI: Ui = { mapView: HOME, wsView: HOME, box: null, images: null, file: null, fold: null, lcNote: null, pattern: null, rated: {}, range: 14, ago: 0, tests: [] }

/** A place on screen leaves what it can do here; a command picks it up. */
export type Slot<T> = { get: () => T | null; set: (v: T | null) => void }
export function slot<T>(): Slot<T> {
  let now: T | null = null
  return { get: () => now, set: (v) => void (now = v) }
}
export type Canvas = { zoom: (by: number) => void; fit: () => void }

export type Todo = KitTodo & { n: number }
export type Ctx = {
  d: Demo
  hub: Hub
  c: Custom
  ui: Ui
  setUi: (p: Partial<Ui>) => void
  run: (cmd: string) => void
  /** To dos in a fixed order, so a line keeps its number when it is marked done. */
  todos: Todo[]
  /** The short name a workspace answers to. */
  tag: (id: string) => string
  /** The open editor's save, while there is one. */
  saver: Slot<() => void>
  /** The canvas on screen. */
  board: Slot<Canvas>
}

/** The line to show while the data behind a list is not there yet, or null once every group answered. */
export function wait(ctx: Ctx, ...groups: Group[]): string | null {
  const all = groups.map((g) => loadOf(ctx.d, g))
  return all.includes('failed') ? '// could not load' : all.includes('loading') ? '// loading…' : null
}

/** Workspace id to its tag: the kit's short names, then the first letters of a new one's name. */
export function tagsOf(list: Pick<Ws, 'id' | 'name' | 'index'>[], shorts: string[]): Record<string, string> {
  const out: Record<string, string> = {}
  const used = new Set(shorts.map((s) => s.toLowerCase()))
  const given = new Set<string>()
  for (const w of list) {
    // Two live workspaces can start with the same three letters: only the first gets them.
    const short = w.index >= 0 ? shorts[w.index].toLowerCase() : ''
    if (short) {
      out[w.id] = given.has(short) || /\s/.test(short) ? w.id : short
      given.add(out[w.id])
    } else {
      const t = w.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 3)
      out[w.id] = t && !/^\d+$/.test(t) && !used.has(t) ? t : w.id
      used.add(out[w.id])
    }
  }
  return out
}

// Abstract, white on black: the small state this design keeps beside the shared demo state (window overrides,
// where boxes sit on the canvases, pages and edits). One context so every screen and the palette agree.

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { EXTERNAL_INITIAL } from './data'

export type Place = { x: number; y: number; w: number; h: number }
export type CanvasView = { x: number; y: number; z: number; manual?: boolean }
export type NotePage = { id: string; title: string; folder: string; path: string }
export type LinkItem = { label: string; url: string }

export type Local = {
  closed: Record<string, boolean>
  locked: Record<string, boolean>
  forgotten: Record<string, boolean>
  boxOf: Record<string, string>
  places: Record<string, Place>
  views: Record<string, CanvasView>
  sel: string
  todoEdit: Record<string, string>
  todoGone: Record<string, boolean>
  leftAt: Record<string, string>
  monthOffset: number
  pages: NotePage[]
  texts: Record<string, string>
  gone: Record<string, boolean>
  savedAt: Record<string, string>
  external: Record<string, string>
  links: Record<string, LinkItem[]>
  /** A box the palette should open inside, set by a click on a Map box header. */
  paletteBox: string | null
  /** A page made here (not in the sample) that Notes has open; null means the shared selection. */
  openExtra: string | null
}

const initial = (): Local => ({
  closed: {},
  locked: {},
  forgotten: {},
  boxOf: {},
  places: {},
  views: {},
  sel: 'research',
  todoEdit: {},
  todoGone: {},
  leftAt: {},
  monthOffset: 0,
  pages: [],
  texts: {},
  gone: {},
  savedAt: {},
  external: { ...EXTERNAL_INITIAL },
  links: {},
  paletteBox: null,
  openExtra: null,
})

type Ctx = { s: Local; up: (f: Partial<Local> | ((s: Local) => Partial<Local>)) => void; embed: boolean }
const Context = createContext<Ctx | null>(null)

export function LocalProvider({ embed, children }: { embed: boolean; children: ReactNode }) {
  const [s, setS] = useState<Local>(initial)
  const up = useCallback((f: Partial<Local> | ((s: Local) => Partial<Local>)) => setS((cur) => ({ ...cur, ...(typeof f === 'function' ? f(cur) : f) })), [])
  const value = useMemo(() => ({ s, up, embed }), [s, up, embed])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useLocal(): Ctx {
  const c = useContext(Context)
  if (!c) throw new Error('LocalProvider is missing')
  return c
}

/** Set one key of a record in the local state. */
export function setIn<T>(rec: Record<string, T>, key: string, value: T): Record<string, T> {
  return { ...rec, [key]: value }
}

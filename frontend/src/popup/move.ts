// 0.22: one move of a window to a box, for the drag, the number keys, Sort and Move to box. The list shows it at once;
// a save that fails puts it back. Undo knows only the last move, until the popup closes.

export type BoxRef = { id: number | null; name: string }
export const UNSORTED: BoxRef = { id: null, name: 'Unsorted' }
export type Moving = { id: number; name: string; from: BoxRef }
export type Move = Moving & { to: BoxRef }
/** The line at the bottom. */
export type MoveLine = { text: string; undo: boolean }
export type MoveEvent = { line: MoveLine | null; saved?: boolean; failed?: Move }

type Deps = {
  /** Shows the window in its new box before it is saved. */
  place: (id: number, node: number | null) => void
  /** The save came back: keep the new box, or show what the server last said. */
  settle: (id: number, saved: boolean) => void
  save: (id: number, node: number | null) => Promise<unknown>
  tell: (e: MoveEvent) => void
}

export type Mover = ReturnType<typeof createMover>

export function createMover({ place, settle, save, tell }: Deps) {
  let session = 0
  let last: Move | null = null
  // Saves of one window go out one after another, so the last one said is the last one saved.
  const queue = new Map<number, Promise<unknown>>()

  const send = async (m: Move, line: MoveLine): Promise<boolean> => {
    const opened = session
    place(m.id, m.to.id)
    tell({ line })
    const before = queue.get(m.id)
    const mine = (before ? before.catch(() => {}) : Promise.resolve()).then(() => save(m.id, m.to.id))
    queue.set(m.id, mine)
    const newest = () => queue.get(m.id) === mine
    try {
      await mine
      if (newest()) {
        settle(m.id, true)
        queue.delete(m.id)
      }
      tell({ line: null, saved: true })
      return true
    } catch (e) {
      if (last === m) last = null
      if (newest()) {
        settle(m.id, false)
        queue.delete(m.id)
        if (opened === session) tell({ line: { text: `${m.name} was not moved: ${e instanceof Error ? e.message : String(e)}`, undo: last !== null }, failed: m })
      }
      return false
    }
  }

  return {
    /** Dropped where it already is: nothing happens. */
    move(w: Moving, to: BoxRef): Promise<boolean> {
      if (w.from.id === to.id) return Promise.resolve(true)
      const m = { ...w, to }
      last = m
      return send(m, { text: `${m.name} is in ${to.name} now.`, undo: true })
    },
    /** Takes the last move back, and says which it was. */
    undo(): Move | null {
      const m = last
      if (!m) return null
      last = null
      void send({ ...m, from: m.to, to: m.from }, { text: `${m.name} is back in ${m.from.name}.`, undo: false })
      return m
    },
    forget() {
      session++
      last = null
    },
  }
}

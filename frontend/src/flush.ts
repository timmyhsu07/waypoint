// I1: saves that must not wait for their timers when the page may go away. Notes registers its save here;
// the page runs them all when its window hides or it unloads, and Waypoint.app runs them (window.waypointFlush)
// before it quits and waits for them, so a page typed a moment before Cmd-Q is saved.

type Save = () => unknown

export type Flusher = { on: (save: Save) => () => void; all: () => Promise<void> }

export function makeFlusher(): Flusher {
  const saves = new Set<Save>()
  return {
    on(save) {
      saves.add(save)
      return () => void saves.delete(save)
    },
    async all() {
      // One failing save (offline, a refused stale page) never keeps the others from running.
      await Promise.allSettled([...saves].map(async (save) => save()))
    },
  }
}

export const flusher = makeFlusher()

/** Runs every save when the window hides or the page unloads, and lets Waypoint.app run them before it quits. */
export function installFlush(win: Window & { waypointFlush?: () => Promise<void> }, doc: Document): void {
  win.waypointFlush = flusher.all
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'hidden') void flusher.all()
  })
  win.addEventListener('pagehide', () => void flusher.all())
}

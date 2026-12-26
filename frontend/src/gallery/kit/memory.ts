// Memory numbers: a window with no reading of its own gets Waypoint's guess (live/toData.ts), and a number with a
// guess in it is marked, the same way in every design.

type Guessed = { estimated?: boolean }

export const GUESS_NOTE = '≈ is an estimate: a window gave no memory reading'

/** "≈" when any of these windows is a guess, else nothing. Pass exactly the windows the number adds up. */
export const about = (windows: readonly Guessed[]): '≈' | '' => (windows.some((w) => w.estimated) ? '≈' : '')

/** The same for a number that counts open windows only. */
export const aboutOpen = (windows: readonly (Guessed & { status: string })[]) => about(windows.filter((w) => w.status === 'open'))

/** One window's memory in words, for tooltips and screen readers. */
export const memWords = (w: Guessed & { memGb: number }) => `${w.estimated ? 'about ' : ''}${Number(w.memGb.toFixed(2))} GB`

/** The hover text that explains the mark; none without one. */
export const guessTitle = (mark: string) => (mark ? GUESS_NOTE : undefined)

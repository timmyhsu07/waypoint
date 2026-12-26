// The names over a day strip: each gets a stretch of its own, so a name neither runs into the next one nor past the
// strip's end. Every number is a share of the strip, 0 to 1.

export type Room = { left: number; width: number; /** Starts before its event: it ends where its room ends. */ end: boolean }

/** `at` is where an hour lies on the strip, `need` the width a name wants. Names keep the order of their events, and one
 *  near the end or just before another event moves left to fit. */
export function nameRoom<T extends { start: number }>(events: T[], at: (hour: number) => number, need: (e: T) => number): Map<T, Room> {
  const list = [...events].sort((a, b) => a.start - b.start)
  const want = list.map((e) => Math.min(need(e), 1 / list.length))
  const left: number[] = []
  for (let i = list.length - 1, end = 1; i >= 0; i--) end = left[i] = Math.min(at(list[i].start), end - want[i])
  list.forEach((_, i) => (left[i] = Math.max(left[i], i ? left[i - 1] + want[i - 1] : 0)))
  return new Map(list.map((e, i) => [e, { left: left[i], width: (left[i + 1] ?? 1) - left[i], end: left[i] < at(e.start) - 1e-6 }]))
}

/** An event's own block. One outside the strip's hours is a sliver at its nearer end. */
export function blockOf(e: { start: number; end: number }, at: (hour: number) => number) {
  const left = Math.min(at(e.start), 0.996)
  return { left, width: Math.max(at(e.end) - left, 0.004) }
}

const pc = (n: number) => `${Math.round(n * 1e4) / 100}%`

/** Where a name goes inside the box it is drawn in: the whole strip, or its event's own block. */
export function nameStyle(r: Room, box = { left: 0, width: 1 }) {
  const { width } = box
  const maxWidth = `calc(${pc(r.width / width)} - 8px)`
  return r.end
    ? { left: 'auto', right: pc((box.left + width - r.left - r.width) / width), maxWidth, alignItems: 'flex-end' }
    : { left: pc((r.left - box.left) / width), maxWidth }
}

/** Which side of the now line a day column has free for its flag, `room` hours tall; none when an event is on both.
 *  A short event is drawn `least` hours tall. */
export function flagSide(events: { start: number; end: number }[], now: number, room = 0.65, least = 1.5): 'above' | 'below' | null {
  const free = (a: number, b: number) => !events.some((e) => e.start < b && Math.max(e.end, e.start + least) > a)
  return free(now - room, now) ? 'above' : free(now, now + room) ? 'below' : null
}

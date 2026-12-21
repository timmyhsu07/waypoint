// The calendar key of an event, as the shared state writes it (day:start:title).
export const eventKey = (e: { day: number; start: number; title: string }) => `${e.day}:${e.start}:${e.title}`

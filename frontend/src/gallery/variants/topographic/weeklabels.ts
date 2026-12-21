// Topographic: where each event's label goes on a day's profile in the Calendar, so labels never run together.

import { hourLabel12, type SampleEvent } from '../../sample'

/** Rough label widths (13 px sans title, 11.5 px mono time), enough to keep labels from running together. */
const titleW = (t: string) => t.length * 6.7
const timeW = (e: SampleEvent) => (hourLabel12(e.start).length + 1) * 7

/**
 * Places each label of a row: events start at their plateau, deadlines sit beside their peak (left of it near
 * the right edge). A label that would run into the next one is shortened, with the full text in its title.
 */
export function fitLabels(list: SampleEvent[], x: (h: number) => number, w: number) {
  const items = [...list]
    .sort((a, b) => a.start - b.start)
    .map((e) => {
      const peak = e.kind === 'deadline'
      const cx0 = peak ? x((e.start + e.end) / 2) : x(e.start)
      const left = peak && cx0 > w - 260
      return { e, cx: peak ? cx0 + (left ? -12 : 12) : cx0, anchor: (left ? 'end' : 'start') as 'end' | 'start', title: e.title }
    })
  const span = (it: (typeof items)[number], title: string) => {
    const width = titleW(title) + timeW(it.e)
    return it.anchor === 'end' ? [it.cx - width, it.cx] : [it.cx, it.cx + width]
  }
  for (let i = 0; i < items.length - 1; i++) {
    const it = items[i]
    const next = items[i + 1]
    const limit = span(next, next.title)[0] - 10
    let t = it.title
    while (t.length > 4 && span(it, t)[1] > limit) t = t.slice(0, -1)
    if (t !== it.title) it.title = `${t.trimEnd()}…`
  }
  return items
}

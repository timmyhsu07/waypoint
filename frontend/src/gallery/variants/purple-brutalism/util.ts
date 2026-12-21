// Purple brutalism: small pure helpers (tested in util.test.ts).

/** Zero padded index or count, "007". */
export function pad(n: number, width = 3): string {
  return String(Math.max(0, Math.floor(n))).padStart(width, '0')
}

/** Font size in px that sets `word` vertically in `room` px of band height, capped at `max`. */
export function bandSize(word: string, room: number, max = 150): number {
  const advance = 0.64 // Tektur 900 caps advance per em in vertical type, measured from screenshots
  return Math.max(48, Math.min(max, Math.floor(room / Math.max(1, word.length * advance))))
}

/** Filled and empty cells for a share 0 to 1. */
export function cells(share: number, n: number): boolean[] {
  const on = Math.max(0, Math.min(n, Math.round(share * n)))
  return Array.from({ length: n }, (_, i) => i < on)
}

/** "1h 40m" from minutes. */
export function span(min: number): string {
  const m = Math.max(0, Math.round(min))
  if (m < 60) return `${m}m`
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`
}

/** Splits text on [[links]] into plain parts and link names. */
export function linkParts(text: string): { text: string; link: boolean }[] {
  const out: { text: string; link: boolean }[] = []
  let last = 0
  for (const m of text.matchAll(/\[\[([^\]]+)\]\]/g)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), link: false })
    out.push({ text: m[1], link: true })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last), link: false })
  return out
}

/** 12-hour time for a decimal hour: 17.5 -> "5:30 PM". */
export function hourText(h: number): string {
  const total = Math.round(h * 60)
  const hh = Math.floor(total / 60) % 24
  const mm = total % 60
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return `${h12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`
}

/** Up and Down move focus between the rows (`[data-row]`) of the nearest `[data-arrows]` list. */
export function arrowNav(e: { key: string; currentTarget: HTMLElement; preventDefault: () => void }) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  const list = e.currentTarget.closest('[data-arrows]')
  if (!list) return
  const rows = [...list.querySelectorAll<HTMLElement>('[data-row]')]
  const i = rows.indexOf(e.currentTarget)
  const next = rows[i + (e.key === 'ArrowDown' ? 1 : -1)]
  if (next) {
    e.preventDefault()
    next.focus()
  }
}

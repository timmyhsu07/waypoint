// Cybersigil: small formatting helpers.

/** 17.5 -> "5:30 PM"; `short` drops ":00" and the space ("5 PM"). */
export function hour12(h: number, short = false): string {
  const hh = Math.floor(h)
  const mm = Math.round((h - hh) * 60)
  const ap = hh >= 12 && hh < 24 ? 'PM' : 'AM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  if (short && mm === 0) return `${h12} ${ap}`
  return `${h12}:${String(mm).padStart(2, '0')} ${ap}`
}

/** 1.25 -> "1h 15m". */
export function duration(hours: number): string {
  const m = Math.round(hours * 60)
  const h = Math.floor(m / 60)
  const r = m % 60
  return h ? `${h}h${r ? ` ${r}m` : ''}` : `${r}m`
}

// Topographic: keeps pin labels from covering each other. Labels lower on screen keep their place; a label
// that would overlap one already placed climbs on a longer stem until it is clear.

export type LabelBox = { x: number; y: number; w: number; h: number }

export function stemLengths(items: LabelBox[], base: number, step = 6, max = 220, pad = 6): number[] {
  const order = items.map((_, i) => i).sort((a, b) => items[b].y - items[a].y)
  const placed: { l: number; r: number; t: number; b: number }[] = []
  const stems = new Array<number>(items.length).fill(base)
  for (const i of order) {
    const it = items[i]
    let stem = base
    const rect = () => ({
      l: it.x - it.w / 2,
      r: it.x + it.w / 2,
      b: it.y - stem,
      t: it.y - stem - it.h,
    })
    let r = rect()
    while (stem < max && placed.some((p) => r.l < p.r + pad && r.r > p.l - pad && r.t < p.b + pad && r.b > p.t - pad)) {
      stem += step
      r = rect()
    }
    stems[i] = stem
    placed.push(r)
  }
  return stems
}

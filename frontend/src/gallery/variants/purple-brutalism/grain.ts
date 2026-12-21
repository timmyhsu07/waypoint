// Purple brutalism: the print grain, a static noise tile made once and reused (never animated).

let tile: string | null | undefined

/** A data URL of a 160 px noise tile, or null where there is no canvas (tests). */
export function grainTile(): string | null {
  if (tile !== undefined) return tile
  tile = null
  try {
    const c = document.createElement('canvas')
    c.width = c.height = 160
    const g = c.getContext('2d')
    if (!g) return tile
    const img = g.createImageData(160, 160)
    let seed = 20261221
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rnd() < 0.5 ? 0 : 255
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = Math.floor(rnd() * 26)
    }
    g.putImageData(img, 0, 0)
    tile = c.toDataURL('image/png')
  } catch {
    tile = null
  }
  return tile
}
